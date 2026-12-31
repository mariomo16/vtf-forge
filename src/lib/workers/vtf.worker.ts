/// <reference lib="webworker" />

import { analyzeVtf, decodeMip, parseVtfHeader, VtfError } from '../vtf';
import type { VtfWorkerRequest, VtfWorkerResponse } from './protocol';

const workerScope = self as DedicatedWorkerGlobalScope;

workerScope.onmessage = async (event: MessageEvent<VtfWorkerRequest>) => {
  const request = event.data;

  try {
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
    const payload =
      error instanceof VtfError
        ? { code: error.code, message: error.message }
        : error instanceof Error
          ? { code: 'internal' as const, message: error.message }
          : { code: 'internal' as const, message: 'The VTF worker could not read this file.' };

    const response: VtfWorkerResponse = {
      type: 'vtf/error',
      requestId: request.requestId,
      fileId: request.fileId,
      error: payload,
    };
    workerScope.postMessage(response);
  }
};
