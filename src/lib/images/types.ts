import type { DecodedRgba, VtfTextureInfo } from '../vtf/types';

export type SourceFrame = DecodedRgba;

export interface DecodedImageSource {
  width: number;
  height: number;
  frames: SourceFrame[];
  animated: boolean;
  warnings: string[];
}

export type OutputFormatChoice = 'auto' | 'DXT1' | 'DXT5' | 'RGBA8888' | 'RGB888';
export type FitMode = 'stretch' | 'pad';
export type SizeMode = 'nearest' | 'custom';

export interface ConvertSettings {
  format: OutputFormatChoice;
  sizeMode: SizeMode;
  width: number;
  height: number;
  fit: FitMode;
  generateMipmaps: boolean;
}

export type ConversionStage = 'decode' | 'prepare' | 'mipmaps' | 'compress' | 'write' | 'preview';

export interface ConversionResult {
  vtf: ArrayBuffer;
  info: VtfTextureInfo;
  preview: DecodedRgba;
  sourcePreview: DecodedRgba;
  sourceHasAlpha: boolean;
  warnings: string[];
}
