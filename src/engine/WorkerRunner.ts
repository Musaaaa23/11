import type {
  EngineCompileResult,
  WorkerExecuteRequest,
  WorkerExecuteResponse,
} from '../types/engine.types';
import type { Candle } from '../types/market';
import { executeCustomScript } from './Runtime';

const EXECUTION_TIMEOUT_MS = 2800;

class SandboxedWorkerRunner {
  private worker: Worker | null = null;
  private reqSeq = 0;
  private latestJobReqByKey = new Map<string, number>();
  private pending = new Map<
    number,
    {
      resolve: (res: EngineCompileResult) => void;
      timer: ReturnType<typeof setTimeout>;
      jobKey?: string;
      scriptMeta: { id: string; name: string; overlay: boolean };
    }
  >();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (this.worker) return this.worker;
    try {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (ev: MessageEvent<WorkerExecuteResponse>) => {
        const entry = this.pending.get(ev.data.requestId);
        if (!entry) return;
        clearTimeout(entry.timer);
        this.pending.delete(ev.data.requestId);
        if (entry.jobKey && this.latestJobReqByKey.get(entry.jobKey) === ev.data.requestId) {
          this.latestJobReqByKey.delete(entry.jobKey);
        }
        entry.resolve(ev.data.result);
      };
      this.worker.onerror = (err) => {
        this.rejectAll(err.message || 'Worker execution failed');
        this.resetWorker();
      };
      return this.worker;
    } catch {
      return null;
    }
  }

  private resetWorker(): void {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore terminate error
      }
      this.worker = null;
    }
  }

  private emptyResult(
    meta: { id: string; name: string; overlay: boolean },
    reason: string,
    ms = 0
  ): EngineCompileResult {
    return {
      ok: false,
      evaluated: {
        id: meta.id,
        name: meta.name,
        overlay: meta.overlay,
        isStrategy: false,
        plots: [],
        fills: [],
        signals: [],
        bgcolors: [],
        barcolors: [],
        boxes: [],
        lines: [],
        labels: [],
        inputs: [],
      },
      errorLine: 1,
      errorMessage: reason,
      logs: [reason],
      executionMs: ms,
      sandboxed: true,
    };
  }

  private rejectAll(reason: string): void {
    for (const [reqId, entry] of this.pending.entries()) {
      clearTimeout(entry.timer);
      entry.resolve(this.emptyResult(entry.scriptMeta, reason, EXECUTION_TIMEOUT_MS));
      this.pending.delete(reqId);
    }
    this.latestJobReqByKey.clear();
  }

  public executeAsync(params: {
    script: {
      id: string;
      name: string;
      code: string;
      protectedOps?: string[];
      overlay: boolean;
      inputValues?: Record<string, number | boolean | string>;
    };
    candles: Candle[];
    symbol?: string;
    timeframe?: string;
    jobKey?: string;
  }): Promise<EngineCompileResult> {
    const w = this.ensureWorker();
    if (!w) {
      return Promise.resolve(executeCustomScript(params));
    }

    const requestId = ++this.reqSeq;
    const { jobKey } = params;

    if (jobKey) {
      const prevReqId = this.latestJobReqByKey.get(jobKey);
      if (prevReqId !== undefined) {
        const prevEntry = this.pending.get(prevReqId);
        if (prevEntry) {
          clearTimeout(prevEntry.timer);
          this.pending.delete(prevReqId);
          prevEntry.resolve(this.emptyResult(prevEntry.scriptMeta, 'Superseded by newer tick', 0));
        }
      }
      this.latestJobReqByKey.set(jobKey, requestId);
    }

    return new Promise<EngineCompileResult>((resolve) => {
      const timer = setTimeout(() => {
        if (!this.pending.has(requestId)) return;
        this.pending.delete(requestId);
        if (jobKey && this.latestJobReqByKey.get(jobKey) === requestId) {
          this.latestJobReqByKey.delete(jobKey);
        }
        this.resetWorker();
        resolve(
          this.emptyResult(
            {
              id: params.script.id,
              name: params.script.name,
              overlay: params.script.overlay,
            },
            `Execution timed out (${EXECUTION_TIMEOUT_MS}ms) — terminated infinite loop`,
            EXECUTION_TIMEOUT_MS
          )
        );
      }, EXECUTION_TIMEOUT_MS);

      this.pending.set(requestId, {
        resolve,
        timer,
        jobKey,
        scriptMeta: {
          id: params.script.id,
          name: params.script.name,
          overlay: params.script.overlay,
        },
      });

      const payload: WorkerExecuteRequest = {
        requestId,
        script: params.script,
        candles: params.candles,
        symbol: params.symbol,
        timeframe: params.timeframe,
      };
      w.postMessage(payload);
    });
  }
}

export const scriptWorkerRunner = new SandboxedWorkerRunner();
