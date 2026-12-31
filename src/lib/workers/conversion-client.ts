import type { ConversionResult, ConversionStage, ConvertSettings } from '../images/types';
import type { VtfWorkerProgress, VtfWorkerRequest, VtfWorkerResponse } from './protocol';
import { WorkerCanceledError, WorkerPool } from './worker-pool';

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `conversion-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export class ConversionWorkerClient {
  private readonly pool: WorkerPool<VtfWorkerRequest, VtfWorkerResponse>;
  private readonly requestIds = new Map<string, string>();

  constructor() {
    this.pool = new WorkerPool<VtfWorkerRequest, VtfWorkerResponse>({
      createWorker: () =>
        new Worker(new URL('./vtf.worker.ts', import.meta.url), { type: 'module' }),
      workerCount: Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 4) - 2)),
    });
  }

  async convert(
    fileId: string,
    file: File,
    settings: ConvertSettings,
    onProgress?: (stage: ConversionStage, progress: number) => void,
  ): Promise<ConversionResult> {
    const requestId = createRequestId();
    this.requestIds.set(fileId, requestId);

    try {
      const response = await this.pool.execute(
        { type: 'convert/image', requestId, fileId, file, settings },
        5,
        undefined,
        (progress) => {
          const message = progress as VtfWorkerProgress;
          if (message.type === 'convert/progress') {
            onProgress?.(message.stage, message.progress);
          }
        },
      );

      if (response.type === 'convert/error' || response.type === 'vtf/error') {
        if (response.error.code === 'canceled') throw new WorkerCanceledError();
        throw new Error(response.error.message);
      }

      if (response.type !== 'convert/ok') {
        throw new Error('The conversion worker returned an unexpected response.');
      }

      return response.result;
    } finally {
      this.requestIds.delete(fileId);
    }
  }

  cancel(fileId: string): void {
    this.pool.cancel((request) => 'fileId' in request && request.fileId === fileId);
    const requestId = this.requestIds.get(fileId);
    if (requestId) {
      this.pool.cancelActiveRequest(requestId, { type: 'convert/cancel', requestId });
    }
  }

  dispose(): void {
    this.pool.dispose();
    this.requestIds.clear();
  }
}
