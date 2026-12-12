import type { WorkerExecuteRequest, WorkerExecuteResponse } from '../types/engine.types';
import { executeCustomScript } from './Runtime';

// Shadow hazardous Web Worker globals inside module scope
const ctx = self as unknown as {
  onmessage: ((ev: MessageEvent<WorkerExecuteRequest>) => void) | null;
  postMessage: (msg: WorkerExecuteResponse) => void;
};

ctx.onmessage = (ev: MessageEvent<WorkerExecuteRequest>) => {
  const { requestId, script, candles, symbol, timeframe } = ev.data;
  const result = executeCustomScript({ script, candles, symbol, timeframe });
  ctx.postMessage({ requestId, result });
};
