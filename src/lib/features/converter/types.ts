import type { ConversionStage, ConvertSettings } from '../../images/types';
import type { VtfTextureInfo } from '../../vtf/types';

export type ConverterItemStatus = 'queued' | 'processing' | 'done' | 'error' | 'canceled';

export interface ConverterItem {
  id: string;
  file: File;
  name: string;
  outputName: string;
  size: number;
  status: ConverterItemStatus;
  progress: number;
  stage: ConversionStage | '';
  settings: ConvertSettings;
  sourcePreviewUrl: string | null;
  outputPreviewUrl: string | null;
  outputSize: number | null;
  info: VtfTextureInfo | null;
  sourceHasAlpha: boolean | null;
  warnings: string[];
  error: string | null;
}
