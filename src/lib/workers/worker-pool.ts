export class WorkerCanceledError extends Error {
  constructor() {
    super('Worker task was canceled.');
    this.name = 'WorkerCanceledError';
  }
}

interface QueuedTask<Request, Response> {
  request: Request;
  priority: number;
  sequence: number;
  onStart?: () => void;
  onProgress?: (progress: unknown) => void;
  resolve: (response: Response) => void;
  reject: (reason: unknown) => void;
}

export interface WorkerPoolOptions {
  createWorker: () => Worker;
  workerCount: number;
}

export class WorkerPool<
  Request extends { requestId: string },
  Response extends { requestId: string },
> {
  private readonly workers: Worker[] = [];
  private readonly idleWorkers: Worker[] = [];
  private readonly activeTasks = new Map<Worker, QueuedTask<Request, Response>>();
  private queue: QueuedTask<Request, Response>[] = [];
  private sequence = 0;
  private disposed = false;

  constructor(private readonly options: WorkerPoolOptions) {
    for (let index = 0; index < options.workerCount; index += 1) {
      this.createWorker();
    }
  }

  execute(
    request: Request,
    priority = 0,
    onStart?: () => void,
    onProgress?: (progress: unknown) => void,
  ): Promise<Response> {
    return new Promise<Response>((resolve, reject) => {
      this.queue.push({
        request,
        priority,
        sequence: this.sequence,
        onStart,
        onProgress,
        resolve,
        reject,
      });
      this.sequence += 1;
      this.queue.sort((a, b) => a.priority - b.priority || a.sequence - b.sequence);
      this.pump();
    });
  }

  cancel(predicate: (request: Request) => boolean): number {
    const remaining: QueuedTask<Request, Response>[] = [];
    let canceled = 0;

    for (const task of this.queue) {
      if (predicate(task.request)) {
        task.reject(new WorkerCanceledError());
        canceled += 1;
      } else {
        remaining.push(task);
      }
    }

    this.queue = remaining;
    return canceled;
  }

  clearQueue(): void {
    this.cancel(() => true);
  }

  cancelActiveRequest(requestId: string, cancelMessage: unknown): boolean {
    for (const [worker, task] of this.activeTasks) {
      if (task.request.requestId === requestId) {
        worker.postMessage(cancelMessage);
        return true;
      }
    }
    return false;
  }

  dispose(): void {
    this.disposed = true;
    this.clearQueue();

    for (const task of this.activeTasks.values()) {
      task.reject(new WorkerCanceledError());
    }
    this.activeTasks.clear();

    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers.length = 0;
    this.idleWorkers.length = 0;
  }

  private createWorker(): Worker {
    const worker = this.options.createWorker();

    worker.onmessage = (event: MessageEvent<Response>) => {
      const task = this.activeTasks.get(worker);
      const message = event.data as Response & { type?: string };
      if (!task || message.requestId !== task.request.requestId) return;

      if (message.type === 'convert/progress') {
        task.onProgress?.(message);
        return;
      }

      this.activeTasks.delete(worker);
      this.idleWorkers.push(worker);
      task.resolve(message);
      this.pump();
    };

    worker.onerror = (event: ErrorEvent) => {
      const task = this.activeTasks.get(worker);
      if (task) {
        task.reject(new Error(event.message || 'The VTF worker failed.'));
        this.activeTasks.delete(worker);
      }

      worker.terminate();
      this.removeWorker(worker);

      if (!this.disposed) {
        this.createWorker();
        this.pump();
      }
    };

    worker.onmessageerror = () => {
      const task = this.activeTasks.get(worker);
      if (task) {
        task.reject(new Error('The VTF worker returned an invalid message.'));
        this.activeTasks.delete(worker);
      }

      worker.terminate();
      this.removeWorker(worker);

      if (!this.disposed) {
        this.createWorker();
        this.pump();
      }
    };

    this.workers.push(worker);
    this.idleWorkers.push(worker);
    return worker;
  }

  private removeWorker(worker: Worker): void {
    const workerIndex = this.workers.indexOf(worker);
    if (workerIndex !== -1) this.workers.splice(workerIndex, 1);

    const idleIndex = this.idleWorkers.indexOf(worker);
    if (idleIndex !== -1) this.idleWorkers.splice(idleIndex, 1);
  }

  private pump(): void {
    while (this.idleWorkers.length > 0 && this.queue.length > 0) {
      const worker = this.idleWorkers.shift();
      const task = this.queue.shift();
      if (!worker || !task) {
        if (worker) this.idleWorkers.unshift(worker);
        break;
      }

      this.activeTasks.set(worker, task);
      task.onStart?.();
      worker.postMessage(task.request);
    }
  }
}
