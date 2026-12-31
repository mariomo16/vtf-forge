/// <reference lib="webworker" />

import { analyzeVtf, decodeMip, parseVtfHeader, VtfError } from '../vtf';
import { runConversionJob } from './conversion-job';
import type { VtfWorkerProgress, VtfWorkerRequest, VtfWorkerResponse } from './protocol';

const workerScope = self as DedicatedWorkerGlobalScope;
const canceledRequests = new Set<string>();

workerScope.onmessage = async (event: MessageEvent<VtfWorkerRequest>) => {
  const request = event.data;

  if (request.type === 'convert/cancel') {
    canceledRequests.add(request.requestId);
    return;
  }

  try {
    if (request.type === 'convert/image') {
      const result = await runConversionJob({
        file: request.file,
        settings: request.settings,
        isCanceled: () => canceledRequests.has(request.requestId),
        report: (stage, progress) => {
          const message: VtfWorkerProgress = {
            type: 'convert/progress',
            requestId: request.requestId,
            fileId: request.fileId,
            stage,
            progress,
          };
          workerScope.postMessage(message);
        },
      });

      const response: VtfWorkerResponse = {
        type: 'convert/ok',
        requestId: request.requestId,
        fileId: request.fileId,
        result,
      };
      workerScope.postMessage(response, [
        result.vtf,
        result.preview.rgba.buffer,
        result.sourcePreview.rgba.buffer,
      ]);
      canceledRequests.delete(request.requestId);
      return;
    }

    const buffer = await request.file.arrayBuffer();

    if (request.type === 'vtf/analyze') {
      const result = analyzeVtf(buffer);
      const response: VtfWorkerResponse = {
        type: 'vtf/analyze-ok',
        requestId: request.requestId,
        fileId: request.fileId,
        result,
      };
      workerScope.postMessage(response, [result.thumbnail.rgba.buffer]);
      return;
    }

    if (request.type !== 'vtf/decode-mip') return;

    const info = parseVtfHeader(buffer);
    const image = decodeMip(buffer, info, request.mip, request.frame);
    const response: VtfWorkerResponse = {
      type: 'vtf/decode-ok',
      requestId: request.requestId,
      fileId: request.fileId,
      image,
    };
    workerScope.postMessage(response, [image.rgba.buffer]);
  } catch (error) {
    canceledRequests.delete(request.requestId);
    const payload =
      error instanceof VtfError
        ? { code: error.code, message: error.message }
        : error instanceof Error
          ? { code: 'internal' as const, message: error.message }
          : { code: 'internal' as const, message: 'The worker could not process this file.' };

    const response: VtfWorkerResponse = {
      type: request.type === 'convert/image' ? 'convert/error' : 'vtf/error',
      requestId: request.requestId,
      fileId: request.fileId,
      error: payload,
    };
    workerScope.postMessage(response);
  }
};
