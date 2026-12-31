import type { DecodedRgba } from '../vtf/types';
import type { ConvertSettings } from './types';

export const MIN_OUTPUT_SIZE = 1;
export const MAX_OUTPUT_SIZE = 4096;

export function powerOfTwoSizes(): number[] {
  const sizes: number[] = [];
  for (let size = 1; size <= MAX_OUTPUT_SIZE; size *= 2) sizes.push(size);
  return sizes;
}

export function nearestPowerOfTwo(value: number): number {
  const clamped = Math.max(MIN_OUTPUT_SIZE, Math.min(MAX_OUTPUT_SIZE, Math.round(value)));
  let lower = 1;
  while (lower * 2 <= clamped) lower *= 2;
  const upper = Math.min(MAX_OUTPUT_SIZE, lower * 2);
  return clamped - lower <= upper - clamped ? lower : upper;
}

export function resizeRgba(
  source: DecodedRgba,
  targetWidth: number,
  targetHeight: number,
): DecodedRgba {
  if (source.width === targetWidth && source.height === targetHeight) return source;

  const output = new Uint8Array(targetWidth * targetHeight * 4);
  const xRatio = source.width / targetWidth;
  const yRatio = source.height / targetHeight;

  for (let y = 0; y < targetHeight; y += 1) {
    const sourceY = (y + 0.5) * yRatio - 0.5;
    const y0 = Math.max(0, Math.floor(sourceY));
    const y1 = Math.min(source.height - 1, y0 + 1);
    const yWeight = sourceY - y0;

    for (let x = 0; x < targetWidth; x += 1) {
      const sourceX = (x + 0.5) * xRatio - 0.5;
      const x0 = Math.max(0, Math.floor(sourceX));
      const x1 = Math.min(source.width - 1, x0 + 1);
      const xWeight = sourceX - x0;
      const target = (y * targetWidth + x) * 4;

      for (let channel = 0; channel < 4; channel += 1) {
        const topLeft = source.rgba[(y0 * source.width + x0) * 4 + channel];
        const topRight = source.rgba[(y0 * source.width + x1) * 4 + channel];
        const bottomLeft = source.rgba[(y1 * source.width + x0) * 4 + channel];
        const bottomRight = source.rgba[(y1 * source.width + x1) * 4 + channel];
        const top = topLeft * (1 - xWeight) + topRight * xWeight;
        const bottom = bottomLeft * (1 - xWeight) + bottomRight * xWeight;
        output[target + channel] = Math.round(top * (1 - yWeight) + bottom * yWeight);
      }
    }
  }

  return { width: targetWidth, height: targetHeight, rgba: output };
}

function padFrame(source: DecodedRgba, targetWidth: number, targetHeight: number): DecodedRgba {
  const scale = Math.min(targetWidth / source.width, targetHeight / source.height);
  const contentWidth = Math.max(1, Math.round(source.width * scale));
  const contentHeight = Math.max(1, Math.round(source.height * scale));
  const resized = resizeRgba(source, contentWidth, contentHeight);
  const output = new Uint8Array(targetWidth * targetHeight * 4);
  const offsetX = Math.floor((targetWidth - contentWidth) / 2);
  const offsetY = Math.floor((targetHeight - contentHeight) / 2);

  for (let y = 0; y < contentHeight; y += 1) {
    const sourceStart = y * contentWidth * 4;
    const targetStart = ((y + offsetY) * targetWidth + offsetX) * 4;
    output.set(resized.rgba.subarray(sourceStart, sourceStart + contentWidth * 4), targetStart);
  }

  return { width: targetWidth, height: targetHeight, rgba: output };
}

export function prepareFrame(
  source: DecodedRgba,
  settings: ConvertSettings,
  targetWidth: number,
  targetHeight: number,
): DecodedRgba {
  if (settings.fit === 'stretch') {
    return resizeRgba(source, targetWidth, targetHeight);
  }
  return padFrame(source, targetWidth, targetHeight);
}

export function frameHasAlpha(frame: DecodedRgba): boolean {
  for (let index = 3; index < frame.rgba.length; index += 4) {
    if (frame.rgba[index] !== 255) return true;
  }
  return false;
}
