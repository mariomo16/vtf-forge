import type { DecodedRgba } from './types';

export function buildMipChain(frame: DecodedRgba, mipCount: number): DecodedRgba[] {
  const levels: DecodedRgba[] = [frame];

  for (let level = 1; level < mipCount; level += 1) {
    const previous = levels[level - 1];
    const width = Math.max(1, previous.width >> 1);
    const height = Math.max(1, previous.height >> 1);
    const rgba = new Uint8Array(width * height * 4);

    for (let y = 0; y < height; y += 1) {
      const sourceY0 = Math.min(y * 2, previous.height - 1);
      const sourceY1 = Math.min(y * 2 + 1, previous.height - 1);

      for (let x = 0; x < width; x += 1) {
        const sourceX0 = Math.min(x * 2, previous.width - 1);
        const sourceX1 = Math.min(x * 2 + 1, previous.width - 1);
        const target = (y * width + x) * 4;

        for (let channel = 0; channel < 4; channel += 1) {
          const a = previous.rgba[(sourceY0 * previous.width + sourceX0) * 4 + channel];
          const b = previous.rgba[(sourceY0 * previous.width + sourceX1) * 4 + channel];
          const c = previous.rgba[(sourceY1 * previous.width + sourceX0) * 4 + channel];
          const d = previous.rgba[(sourceY1 * previous.width + sourceX1) * 4 + channel];
          rgba[target + channel] = Math.round((a + b + c + d) / 4);
        }
      }
    }

    levels.push({ width, height, rgba });
  }

  return levels;
}

export function fullMipCount(width: number, height: number): number {
  return Math.floor(Math.log2(Math.max(width, height))) + 1;
}
