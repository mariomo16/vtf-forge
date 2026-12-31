import type { AnalyzedVtf, DecodedRgba } from '../vtf/types';
import type { VtfWorkerRequest, VtfWorkerResponse } from './protocol';
import { WorkerPool } from './worker-pool';

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createWorkerCount(): number {
  if (typeof navigator === 'undefined') return 2;
  const cores = navigator.hardwareConcurrency || 4;
  return Math.max(1, Math.min(4, cores - 1));
}

export class VtfWorkerClient {
  private readonly pool: WorkerPool<VtfWorkerRequest, VtfWorkerResponse>;

  constructor() {
    this.pool = new WorkerPool<VtfWorkerRequest, VtfWorkerResponse>({
      createWorker: () =>
        new Worker(new URL('./vtf.worker.ts', import.meta.url), {
          type: 'module',
        }),
      workerCount: createWorkerCount(),
    });
  }

  async analyze(fileId: string, file: File, onStart?: () => void): Promise<AnalyzedVtf> {
    const response = await this.pool.execute(
      {
        type: 'vtf/analyze',
        requestId: createRequestId(),
        fileId,
        file,
      },
      10,
      onStart,
    );

    if (response.type === 'vtf/error') {
      throw new Error(response.error.message);
    }
    if (response.type !== 'vtf/analyze-ok') {
      throw new Error('The worker returned an unexpected analysis response.');
    }

    return response.result;
  }

  async decodeMip(fileId: string, file: File, mip: number, frame: number): Promise<DecodedRgba> {
    const response = await this.pool.execute(
      {
        type: 'vtf/decode-mip',
        requestId: createRequestId(),
        fileId,
        file,
        mip,
        frame,
      },
      0,
    );

    if (response.type === 'vtf/error') {
      throw new Error(response.error.message);
    }
    if (response.type !== 'vtf/decode-ok') {
      throw new Error('The worker returned an unexpected image response.');
    }

    return response.image;
  }

  cancelFile(fileId: string): void {
    this.pool.cancel((request) => 'fileId' in request && request.fileId === fileId);
  }

  clearQueue(): void {
    this.pool.clearQueue();
  }

  dispose(): void {
    this.pool.dispose();
  }
}
