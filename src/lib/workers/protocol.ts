import type { ConversionResult, ConversionStage, ConvertSettings } from '../images/types';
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
    }
  | {
      type: 'convert/image';
      requestId: string;
      fileId: string;
      file: File;
      settings: ConvertSettings;
    }
  | {
      type: 'convert/cancel';
      requestId: string;
    };

export type VtfWorkerProgress = {
  type: 'convert/progress';
  requestId: string;
  fileId: string;
  stage: ConversionStage;
  progress: number;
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
      type: 'convert/ok';
      requestId: string;
      fileId: string;
      result: ConversionResult;
    }
  | {
      type: 'vtf/error' | 'convert/error';
      requestId: string;
      fileId: string;
      error: WorkerErrorPayload;
    };

export type VtfWorkerMessage = VtfWorkerResponse | VtfWorkerProgress;
