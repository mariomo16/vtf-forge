import type { VtfErrorCode } from '../vtf/errors';
import type { AnalyzedVtf, DecodedRgba } from '../vtf/types';

export interface WorkerErrorPayload {
  code: VtfErrorCode | 'internal';
  message: string;
}

export type VtfWorkerRequest =
  | {
      type: 'vtf/analyze';
      requestId: string;
      fileId: string;
      file: File;
    }
  | {
      type: 'vtf/decode-mip';
      requestId: string;
      fileId: string;
      file: File;
      mip: number;
      frame: number;
    };

export type VtfWorkerResponse =
  | {
      type: 'vtf/analyze-ok';
      requestId: string;
      fileId: string;
      result: AnalyzedVtf;
    }
  | {
      type: 'vtf/decode-ok';
      requestId: string;
      fileId: string;
      image: DecodedRgba;
    }
  | {
      type: 'vtf/error';
      requestId: string;
      fileId: string;
      error: WorkerErrorPayload;
    };
