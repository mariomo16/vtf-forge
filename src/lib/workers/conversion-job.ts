import { CompressImage, DxtFlags } from 'libsquish-js';
import { decodeImageSource } from '../images/sources';
import { frameHasAlpha, nearestPowerOfTwo, prepareFrame } from '../images/transform';
import type { ConversionResult, ConversionStage, ConvertSettings } from '../images/types';
import { decodeMip } from '../vtf/decode';
import { type DxtCompressor, encodeRgba } from '../vtf/encode';
import { VtfError } from '../vtf/errors';
import { VtfImageFormat } from '../vtf/formats';
import { parseVtfHeader } from '../vtf/header';
import { buildMipChain, fullMipCount } from '../vtf/mip-chain';
import { downscaleRgba } from '../vtf/resize';
import { computeReflectivity, type WritableFrame, writeVtf72 } from '../vtf/writer';

const MAX_OUTPUT_BYTES = 536_870_912;
const PREVIEW_MAX_DIMENSION = 512;
const TRILINEAR_FLAG = 0x00000002;
const NO_MIP_FLAG = 0x00000100;
const EIGHT_BIT_ALPHA_FLAG = 0x00002000;

export interface ConversionJobParams {
  file: File;
  settings: ConvertSettings;
  isCanceled: () => boolean;
  report: (stage: ConversionStage, progress: number) => void;
}

function resolveFormat(settings: ConvertSettings, hasAlpha: boolean): number {
  if (settings.format === 'DXT1') return VtfImageFormat.DXT1;
  if (settings.format === 'DXT5') return VtfImageFormat.DXT5;
  if (settings.format === 'RGBA8888') return VtfImageFormat.RGBA8888;
  if (settings.format === 'RGB888') return VtfImageFormat.RGB888;
  return hasAlpha ? VtfImageFormat.DXT5 : VtfImageFormat.DXT1;
}

function formatBytesPerPixel(formatId: number): number {
  if (formatId === VtfImageFormat.DXT1) return 0.5;
  if (formatId === VtfImageFormat.DXT5) return 1;
  if (formatId === VtfImageFormat.RGBA8888) return 4;
  return 3; // RGB888
}

export async function runConversionJob({
  file,
  settings,
  isCanceled,
  report,
}: ConversionJobParams): Promise<ConversionResult> {
  report('decode', 0.04);
  const source = await decodeImageSource(file);
  if (isCanceled()) throw new VtfError('canceled', 'Conversion canceled.');

  const targetWidth =
    settings.sizeMode === 'nearest' ? nearestPowerOfTwo(source.width) : settings.width;
  const targetHeight =
    settings.sizeMode === 'nearest' ? nearestPowerOfTwo(source.height) : settings.height;

  if (
    targetWidth < 1 ||
    targetHeight < 1 ||
    targetWidth > 4096 ||
    targetHeight > 4096 ||
    (targetWidth & (targetWidth - 1)) !== 0 ||
    (targetHeight & (targetHeight - 1)) !== 0
  ) {
    throw new VtfError(
      'invalid-dimensions',
      'Output dimensions must be powers of two from 1 to 4096.',
    );
  }

  const sourceHasAlpha = source.frames.some(frameHasAlpha);
  const formatId = resolveFormat(settings, sourceHasAlpha);
  const frameCount = source.frames.length;
  const mipCount = settings.generateMipmaps ? fullMipCount(targetWidth, targetHeight) : 1;
  const warnings = [...source.warnings];

  if (sourceHasAlpha && formatId === VtfImageFormat.DXT1) {
    warnings.push('DXT1 discards alpha. Use Auto or DXT5 to preserve transparency.');
  }
  if (sourceHasAlpha && formatId === VtfImageFormat.RGB888) {
    warnings.push('RGB888 has no alpha channel; transparency will be discarded.');
  }

  const estimatedOutputBytes =
    targetWidth *
    targetHeight *
    formatBytesPerPixel(formatId) *
    (mipCount > 1 ? 4 / 3 : 1) *
    frameCount;
  if (estimatedOutputBytes > MAX_OUTPUT_BYTES) {
    throw new VtfError(
      'invalid-dimensions',
      'The converted texture would exceed the safe in-browser output size. Choose a smaller size or fewer frames.',
    );
  }

  const compressor: DxtCompressor = {
    compressDxt1: (image) =>
      CompressImage(
        { width: image.width, height: image.height, data: image.rgba },
        DxtFlags.kDxt1 | DxtFlags.kColourClusterFit,
      ),
    compressDxt5: (image) =>
      CompressImage(
        { width: image.width, height: image.height, data: image.rgba },
        DxtFlags.kDxt5 | DxtFlags.kColourClusterFit,
      ),
  };

  report('prepare', 0.12);
  const encodedFrames: WritableFrame[] = [];
  let thumbnailRgba = null as ReturnType<typeof downscaleRgba> | null;
  let reflectivity: [number, number, number] = [0, 0, 0];

  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    if (isCanceled()) throw new VtfError('canceled', 'Conversion canceled.');

    const prepared = prepareFrame(source.frames[frameIndex], settings, targetWidth, targetHeight);

    if (frameIndex === 0) {
      thumbnailRgba = downscaleRgba(prepared, 16);
      reflectivity = computeReflectivity(prepared);
    }

    report('mipmaps', 0.18 + (frameIndex / frameCount) * 0.28);
    const mipChain = buildMipChain(prepared, mipCount);
    const encodedMips = [];

    for (let level = 0; level < mipChain.length; level += 1) {
      if (isCanceled()) throw new VtfError('canceled', 'Conversion canceled.');
      report(
        'compress',
        0.46 + ((frameIndex * mipChain.length + level) / (frameCount * mipChain.length)) * 0.38,
      );
      const mip = mipChain[level];
      encodedMips.push({
        width: mip.width,
        height: mip.height,
        data: encodeRgba(mip, formatId, compressor),
      });
    }

    encodedFrames.push({ mips: encodedMips });
  }

  if (!thumbnailRgba) {
    throw new VtfError('internal', 'The conversion did not produce a thumbnail.');
  }

  report('write', 0.88);
  const thumbnailData = encodeRgba(thumbnailRgba, VtfImageFormat.DXT1, compressor);
  const flags =
    (mipCount > 1 ? TRILINEAR_FLAG : NO_MIP_FLAG) |
    (sourceHasAlpha && (formatId === VtfImageFormat.DXT5 || formatId === VtfImageFormat.RGBA8888)
      ? EIGHT_BIT_ALPHA_FLAG
      : 0);

  const vtf = writeVtf72({
    width: targetWidth,
    height: targetHeight,
    formatId,
    flags,
    frameCount,
    mipCount,
    frames: encodedFrames,
    thumbnail: {
      width: thumbnailRgba.width,
      height: thumbnailRgba.height,
      data: thumbnailData,
    },
    reflectivity,
  });

  if (isCanceled()) throw new VtfError('canceled', 'Conversion canceled.');

  report('preview', 0.94);
  const info = parseVtfHeader(vtf);
  const exactPreview = decodeMip(vtf, info, 0, 0);
  const preview =
    Math.max(exactPreview.width, exactPreview.height) > PREVIEW_MAX_DIMENSION
      ? downscaleRgba(exactPreview, PREVIEW_MAX_DIMENSION)
      : exactPreview;
  const sourcePreview = downscaleRgba(source.frames[0], PREVIEW_MAX_DIMENSION);

  report('preview', 1);
  return {
    vtf,
    info,
    preview,
    sourcePreview,
    sourceHasAlpha,
    warnings,
  };
}
