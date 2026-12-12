import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Candle,
  ChartPaneState,
  EvaluatedPineScript,
  PineScriptItem,
} from '../types/market';
import { compileAndRunPineScriptAsync } from '../utils/pineEngine';

export const EMPTY_EVALUATED_SCRIPTS: EvaluatedPineScript[] = [];

const RESULT_CACHE_LIMIT = 48;
const LIVE_TICK_THROTTLE_MS = 750;

function fastStringHash(str: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${str.length}:${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
}

function stableInputsKey(inputValues?: Record<string, number | boolean | string>): string {
  if (!inputValues) return '';
  const keys = Object.keys(inputValues);
  if (keys.length === 0) return '';
  keys.sort();
  return keys.map((k) => `${k}=${String(inputValues[k])}`).join('&');
}

function buildScriptSig(script: PineScriptItem): string {
  const codeHash = fastStringHash(script.code || '');
  const opsSig = script.protectedOps?.length ? fastStringHash(script.protectedOps.join('\n')) : '';
  const inSig = stableInputsKey(script.inputValues);
  return `${script.id}|${script.overlay ? '1' : '0'}|${codeHash}|${opsSig}|${inSig}`;
}

function buildCandlesSig(candles: Candle[]): string {
  const len = candles.length;
  if (len === 0) return '0';
  const first = candles[0];
  const last = candles[len - 1];
  return `${len}|${first.time}|${last.time}|${last.open}|${last.high}|${last.low}|${last.close}|${last.volume}`;
}

interface UseEvaluatedPaneScriptsParams {
  visiblePanes: ChartPaneState[];
  candlesByPane: Record<string, Candle[]>;
  activeScripts: PineScriptItem[];
  hiddenIndicatorIds: string[];
  activePaneId: string;
  replayIndex: number | null;
  replaySelectingBar: boolean;
}

interface SlotState {
  fullKey: string;
  contextKey: string; // paneId::symbol::timeframe::scriptId
  scriptSig: string;
  barCount: number;
  lastBarTime: number;
  evaluated: EvaluatedPineScript;
  lastCompletedAt: number;
}

export function useEvaluatedPaneScripts({
  visiblePanes,
  candlesByPane,
  activeScripts,
  hiddenIndicatorIds,
  activePaneId,
  replayIndex,
  replaySelectingBar,
}: UseEvaluatedPaneScriptsParams): Record<string, EvaluatedPineScript[]> {
  const hiddenSet = useMemo(() => new Set(hiddenIndicatorIds), [hiddenIndicatorIds]);
  const visibleScripts = useMemo(
    () => activeScripts.filter((sc) => !hiddenSet.has(`script:${sc.id}`)),
    [activeScripts, hiddenSet]
  );

  // Per-fullKey LRU cache shared across panes
  const resultCacheRef = useRef<Map<string, EvaluatedPineScript>>(new Map());
  // Latest evaluated result per (paneId::scriptId) for stale-while-revalidate
  const slotByJobRef = useRef<Map<string, SlotState>>(new Map());
  // Coalesced trailing timers per jobKey
  const throttleTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const inFlightKeyRef = useRef<Map<string, string>>(new Map());
  const lastRunStartRef = useRef<Map<string, number>>(new Map());
  // Track latest desired payload per jobKey so trailing timers run latest candles
  const latestTaskRef = useRef<
    Map<
      string,
      {
        paneId: string;
        symbol: string;
        timeframe: string;
        script: PineScriptItem;
        candles: Candle[];
        fullKey: string;
        contextKey: string;
        scriptSig: string;
      }
    >
  >(new Map());
  const [evalTick, setEvalTick] = useState(0);
  const prevOutputRef = useRef<Record<string, EvaluatedPineScript[]>>({});

  useEffect(() => {
    return () => {
      for (const timer of throttleTimersRef.current.values()) {
        clearTimeout(timer);
      }
      throttleTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const activeJobKeys = new Set<string>();

    const dispatchWorkerJob = (jobKey: string) => {
      const task = latestTaskRef.current.get(jobKey);
      if (!task) return;
      if (inFlightKeyRef.current.get(jobKey) === task.fullKey) return;

      inFlightKeyRef.current.set(jobKey, task.fullKey);
      lastRunStartRef.current.set(jobKey, performance.now());

      const { script, candles, symbol, timeframe, fullKey, contextKey, scriptSig } = task;
      const barCount = candles.length;
      const lastBarTime = candles[barCount - 1]?.time ?? 0;

      void compileAndRunPineScriptAsync(script, candles, symbol, timeframe, jobKey).then(
        (res) => {
          if (inFlightKeyRef.current.get(jobKey) === fullKey) {
            inFlightKeyRef.current.delete(jobKey);
          }

          // Ignore superseded placeholder results
          if (!res.ok && res.errorMessage === 'Superseded by newer tick') {
            return;
          }

          const latestTask = latestTaskRef.current.get(jobKey);
          if (res.ok) {
            const cache = resultCacheRef.current;
            if (cache.size >= RESULT_CACHE_LIMIT) {
              const oldest = cache.keys().next().value;
              if (oldest !== undefined) cache.delete(oldest);
            }
            cache.set(fullKey, res.evaluated);

            slotByJobRef.current.set(jobKey, {
              fullKey,
              contextKey,
              scriptSig,
              barCount,
              lastBarTime,
              evaluated: res.evaluated,
              lastCompletedAt: performance.now(),
            });
            setEvalTick((t) => (t + 1) % 1000000);
          }

          // If newer ticks arrived while worker was busy, schedule a trailing run
          if (latestTask && latestTask.fullKey !== fullKey && !throttleTimersRef.current.has(jobKey)) {
            const elapsed = performance.now() - (lastRunStartRef.current.get(jobKey) ?? 0);
            const delay = Math.max(80, LIVE_TICK_THROTTLE_MS - elapsed);
            const timer = setTimeout(() => {
              throttleTimersRef.current.delete(jobKey);
              dispatchWorkerJob(jobKey);
            }, delay);
            throttleTimersRef.current.set(jobKey, timer);
          }
        }
      );
    };

    for (const pane of visiblePanes) {
      if (visibleScripts.length === 0) continue;
      const isFocused = pane.id === activePaneId;
      const rawCandles = candlesByPane[pane.id] ?? [];
      const paneCandles =
        isFocused && replayIndex !== null
          ? replaySelectingBar
            ? rawCandles
            : rawCandles.slice(0, Math.max(2, replayIndex))
          : rawCandles;

      if (paneCandles.length === 0) continue;
      const candlesSig = buildCandlesSig(paneCandles);

      for (const sc of visibleScripts) {
        const jobKey = `${pane.id}::${sc.id}`;
        activeJobKeys.add(jobKey);

        const scriptSig = buildScriptSig(sc);
        const fullKey = `${pane.symbol}::${pane.timeframe}::${scriptSig}::${candlesSig}`;
        const contextKey = `${pane.id}::${pane.symbol}::${pane.timeframe}::${sc.id}`;

        const cached = resultCacheRef.current.get(fullKey);
        if (cached) {
          const existingSlot = slotByJobRef.current.get(jobKey);
          if (!existingSlot || existingSlot.evaluated !== cached || existingSlot.fullKey !== fullKey) {
            slotByJobRef.current.set(jobKey, {
              fullKey,
              contextKey,
              scriptSig,
              barCount: paneCandles.length,
              lastBarTime: paneCandles[paneCandles.length - 1]?.time ?? 0,
              evaluated: cached,
              lastCompletedAt: performance.now(),
            });
            setEvalTick((t) => (t + 1) % 1000000);
          }
          continue;
        }

        const existingSlot = slotByJobRef.current.get(jobKey);
        if (existingSlot && existingSlot.fullKey === fullKey) {
          continue;
        }

        latestTaskRef.current.set(jobKey, {
          paneId: pane.id,
          symbol: pane.symbol,
          timeframe: pane.timeframe,
          script: sc,
          candles: paneCandles,
          fullKey,
          contextKey,
          scriptSig,
        });

        const isSameContextLiveTick =
          existingSlot !== undefined &&
          existingSlot.contextKey === contextKey &&
          existingSlot.scriptSig === scriptSig &&
          existingSlot.barCount === paneCandles.length;

        const now = performance.now();
        const elapsedSinceStart = now - (lastRunStartRef.current.get(jobKey) ?? 0);

        if (!isSameContextLiveTick || elapsedSinceStart >= LIVE_TICK_THROTTLE_MS) {
          const pendingTimer = throttleTimersRef.current.get(jobKey);
          if (pendingTimer) {
            clearTimeout(pendingTimer);
            throttleTimersRef.current.delete(jobKey);
          }
          dispatchWorkerJob(jobKey);
        } else if (!throttleTimersRef.current.has(jobKey)) {
          const remaining = Math.max(80, LIVE_TICK_THROTTLE_MS - elapsedSinceStart);
          const timer = setTimeout(() => {
            throttleTimersRef.current.delete(jobKey);
            dispatchWorkerJob(jobKey);
          }, remaining);
          throttleTimersRef.current.set(jobKey, timer);
        }
      }
    }

    // Clean up removed scripts / panes
    for (const [jobKey, timer] of throttleTimersRef.current.entries()) {
      if (!activeJobKeys.has(jobKey)) {
        clearTimeout(timer);
        throttleTimersRef.current.delete(jobKey);
        latestTaskRef.current.delete(jobKey);
        slotByJobRef.current.delete(jobKey);
      }
    }
  }, [
    visiblePanes,
    candlesByPane,
    visibleScripts,
    activePaneId,
    replayIndex,
    replaySelectingBar,
  ]);

  return useMemo(() => {
    const nextMap: Record<string, EvaluatedPineScript[]> = {};
    const prevMap = prevOutputRef.current;

    for (const pane of visiblePanes) {
      if (visibleScripts.length === 0) {
        nextMap[pane.id] = EMPTY_EVALUATED_SCRIPTS;
        continue;
      }

      const isFocused = pane.id === activePaneId;
      const rawCandles = candlesByPane[pane.id] ?? [];
      const paneCandles =
        isFocused && replayIndex !== null
          ? replaySelectingBar
            ? rawCandles
            : rawCandles.slice(0, Math.max(2, replayIndex))
          : rawCandles;
      const candlesSig = buildCandlesSig(paneCandles);

      const list: EvaluatedPineScript[] = [];
      for (const sc of visibleScripts) {
        const scriptSig = buildScriptSig(sc);
        const fullKey = `${pane.symbol}::${pane.timeframe}::${scriptSig}::${candlesSig}`;
        const cached = resultCacheRef.current.get(fullKey);
        if (cached) {
          list.push(cached);
          continue;
        }
        const jobKey = `${pane.id}::${sc.id}`;
        const contextKey = `${pane.id}::${pane.symbol}::${pane.timeframe}::${sc.id}`;
        const slot = slotByJobRef.current.get(jobKey);
        if (slot && slot.contextKey === contextKey) {
          // Stale-while-revalidate only within same pane/symbol/timeframe/script!
          list.push(slot.evaluated);
        }
      }

      if (list.length === 0) {
        nextMap[pane.id] = EMPTY_EVALUATED_SCRIPTS;
      } else {
        const prevList = prevMap[pane.id];
        const unchanged =
          prevList !== undefined &&
          prevList.length === list.length &&
          list.every((item, idx) => item === prevList[idx]);
        nextMap[pane.id] = unchanged ? prevList : list;
      }
    }

    prevOutputRef.current = nextMap;
    return nextMap;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    visiblePanes,
    candlesByPane,
    visibleScripts,
    activePaneId,
    replayIndex,
    replaySelectingBar,
    evalTick,
  ]);
}
