import type { DecodedRgba } from './types';

export function downscaleRgba(image: DecodedRgba, maxDimension: number): DecodedRgba {
  const longest = Math.max(image.width, image.height);
  if (longest <= maxDimension) return image;

  const scale = maxDimension / longest;
  const targetWidth = Math.max(1, Math.round(image.width * scale));
  const targetHeight = Math.max(1, Math.round(image.height * scale));
  const output = new Uint8Array(targetWidth * targetHeight * 4);

  for (let targetY = 0; targetY < targetHeight; targetY += 1) {
    const sourceY0 = Math.floor((targetY * image.height) / targetHeight);
    const sourceY1 = Math.max(
      sourceY0 + 1,
      Math.floor(((targetY + 1) * image.height) / targetHeight),
    );

    for (let targetX = 0; targetX < targetWidth; targetX += 1) {
      const sourceX0 = Math.floor((targetX * image.width) / targetWidth);
      const sourceX1 = Math.max(
        sourceX0 + 1,
        Math.floor(((targetX + 1) * image.width) / targetWidth),
      );

      let alphaWeight = 0;
      let redWeight = 0;
      let greenWeight = 0;
      let blueWeight = 0;
      let alphaSum = 0;
      let pixelCount = 0;

      for (let sourceY = sourceY0; sourceY < Math.min(sourceY1, image.height); sourceY += 1) {
        for (let sourceX = sourceX0; sourceX < Math.min(sourceX1, image.width); sourceX += 1) {
          const sourceOffset = (sourceY * image.width + sourceX) * 4;
          const alpha = image.rgba[sourceOffset + 3];
          alphaSum += alpha;
          alphaWeight += alpha;
          redWeight += image.rgba[sourceOffset] * alpha;
          greenWeight += image.rgba[sourceOffset + 1] * alpha;
          blueWeight += image.rgba[sourceOffset + 2] * alpha;
          pixelCount += 1;
        }
      }

      const targetOffset = (targetY * targetWidth + targetX) * 4;
      output[targetOffset + 3] = Math.round(alphaSum / Math.max(1, pixelCount));

      if (alphaWeight > 0) {
        output[targetOffset] = Math.round(redWeight / alphaWeight);
        output[targetOffset + 1] = Math.round(greenWeight / alphaWeight);
        output[targetOffset + 2] = Math.round(blueWeight / alphaWeight);
      }
    }
  }

  return { width: targetWidth, height: targetHeight, rgba: output };
}
