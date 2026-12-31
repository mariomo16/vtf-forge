import { VtfError } from './errors';
import type { VtfMipLevel } from './types';

export const MAX_TEXTURE_DIMENSION = 16384;

export interface MipDimensions {
  width: number;
  height: number;
  depth: number;
}

export function mipDimensions(
  baseWidth: number,
  baseHeight: number,
  baseDepth: number,
  level: number,
): MipDimensions {
  return {
    width: Math.max(1, baseWidth >> level),
    height: Math.max(1, baseHeight >> level),
    depth: Math.max(1, baseDepth >> level),
  };
}

export function expectedMipCount(width: number, height: number): number {
  return Math.floor(Math.log2(Math.max(width, height))) + 1;
}

interface ImageSizeInput {
  width: number;
  height: number;
  depth: number;
  mipmapCount: number;
  frameCount: number;
  storageFaceCount: number;
  imageByteSize(width: number, height: number): number;
}

export function calculateImageByteSize(input: ImageSizeInput): number {
  let total = 0;

  for (let level = 0; level < input.mipmapCount; level += 1) {
    const dimensions = mipDimensions(input.width, input.height, input.depth, level);
    const sliceSize = input.imageByteSize(dimensions.width, dimensions.height);
    total += sliceSize * dimensions.depth * input.frameCount * input.storageFaceCount;
  }

  return total;
}

interface MipLevelInput extends ImageSizeInput {
  imageOffset: number;
}

export function buildMipLevels(input: MipLevelInput): VtfMipLevel[] {
  const levels: VtfMipLevel[] = [];

  for (let level = 0; level < input.mipmapCount; level += 1) {
    const dimensions = mipDimensions(input.width, input.height, input.depth, level);
    let offset = input.imageOffset;

    for (let smallerLevel = level + 1; smallerLevel < input.mipmapCount; smallerLevel += 1) {
      const smaller = mipDimensions(input.width, input.height, input.depth, smallerLevel);
      const smallerSliceSize = input.imageByteSize(smaller.width, smaller.height);
      offset += smallerSliceSize * smaller.depth * input.frameCount * input.storageFaceCount;
    }

    levels.push({
      level,
      diskIndex: input.mipmapCount - 1 - level,
      width: dimensions.width,
      height: dimensions.height,
      depth: dimensions.depth,
      sliceByteSize: input.imageByteSize(dimensions.width, dimensions.height),
      offset,
    });
  }

  return levels;
}

interface FaceCountInput extends Omit<ImageSizeInput, 'storageFaceCount'> {
  isCubemap: boolean;
  imageOffset: number;
  imageEnd: number;
}

export function resolveStorageFaceCount(input: FaceCountInput): {
  storageFaceCount: number;
  imageByteSize: number;
} {
  if (!input.isCubemap) {
    const imageByteSize = calculateImageByteSize({ ...input, storageFaceCount: 1 });
    if (input.imageOffset + imageByteSize > input.imageEnd) {
      throw new VtfError('truncated-data', 'The image data is shorter than the header describes.');
    }
    return { storageFaceCount: 1, imageByteSize };
  }

  let best: { storageFaceCount: number; imageByteSize: number } | null = null;

  for (const storageFaceCount of [6, 7]) {
    const imageByteSize = calculateImageByteSize({ ...input, storageFaceCount });
    if (input.imageOffset + imageByteSize <= input.imageEnd) {
      if (!best || imageByteSize > best.imageByteSize) {
        best = { storageFaceCount, imageByteSize };
      }
    }
  }

  if (!best) {
    throw new VtfError(
      'truncated-data',
      'The cubemap image data is shorter than the header describes.',
    );
  }

  return best;
}
