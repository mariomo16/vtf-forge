import { getFormatDefinition, VtfImageFormat } from './formats';
import { parseVtfHeader } from './header';
import { downscaleRgba } from './resize';
import type { AnalyzedVtf, DecodedRgba, VtfTextureInfo } from './types';

const THUMBNAIL_TARGET = 256;
const ONE_BIT_ALPHA_FLAG = 0x00001000;

export function decodeMip(
  buffer: ArrayBufferLike,
  info: VtfTextureInfo,
  mipLevel: number,
  frame = 0,
): DecodedRgba {
  if (!Number.isInteger(mipLevel) || mipLevel < 0 || mipLevel >= info.mipLevels.length) {
    throw new RangeError(`Mip level ${mipLevel} is out of range.`);
  }
  if (!Number.isInteger(frame) || frame < 0 || frame >= info.frameCount) {
    throw new RangeError(`Frame ${frame} is out of range.`);
  }

  const mip = info.mipLevels[mipLevel];
  const frameStride = mip.sliceByteSize * info.depth * info.storageFaceCount;
  const frameOffset = mip.offset + frame * frameStride;

  if (frameOffset < 0 || frameOffset + mip.sliceByteSize > buffer.byteLength) {
    throw new RangeError('The selected mipmap frame is outside the VTF data.');
  }

  const format = getFormatDefinition(info.formatId);
  const data = new Uint8Array(buffer, frameOffset, mip.sliceByteSize);
  const oneBitAlpha =
    info.formatId === VtfImageFormat.DXT1 ||
    info.formatId === VtfImageFormat.DXT1_ONE_BIT_ALPHA ||
    (info.flags & ONE_BIT_ALPHA_FLAG) !== 0;

  return format.decode({ data, width: mip.width, height: mip.height, oneBitAlpha });
}

export function decodeLowResThumbnail(buffer: ArrayBufferLike, info: VtfTextureInfo): DecodedRgba {
  if (!info.lowRes) {
    throw new RangeError('The VTF has no low-resolution thumbnail.');
  }

  const { lowRes } = info;
  if (lowRes.offset + lowRes.byteSize > buffer.byteLength) {
    throw new RangeError('The low-resolution thumbnail is outside the VTF data.');
  }

  const data = new Uint8Array(buffer, lowRes.offset, lowRes.byteSize);
  return getFormatDefinition(lowRes.formatId).decode({
    data,
    width: lowRes.width,
    height: lowRes.height,
    oneBitAlpha: true,
  });
}

export function analyzeVtf(buffer: ArrayBufferLike): AnalyzedVtf {
  const info = parseVtfHeader(buffer);
  const fittingMip = info.mipLevels.find(
    (mip) => Math.max(mip.width, mip.height) <= THUMBNAIL_TARGET,
  );

  if (fittingMip) {
    return {
      info,
      thumbnail: decodeMip(buffer, info, fittingMip.level),
      thumbnailSource: 'high-res-mip',
    };
  }

  const smallestMip = info.mipLevels[info.mipLevels.length - 1];
  try {
    const decoded = decodeMip(buffer, info, smallestMip.level);
    return {
      info,
      thumbnail: downscaleRgba(decoded, THUMBNAIL_TARGET),
      thumbnailSource: 'downscaled-mip',
    };
  } catch (error) {
    if (info.lowRes) {
      return {
        info,
        thumbnail: decodeLowResThumbnail(buffer, info),
        thumbnailSource: 'low-res',
      };
    }
    throw error;
  }
}
