import { VtfImageFormat } from './formats';
import type { DecodedRgba } from './types';

export interface DxtCompressor {
  compressDxt1(image: DecodedRgba): Uint8Array;
  compressDxt5(image: DecodedRgba): Uint8Array;
}

function padToBlockSize(image: DecodedRgba): DecodedRgba {
  const width = Math.ceil(image.width / 4) * 4;
  const height = Math.ceil(image.height / 4) * 4;
  if (width === image.width && height === image.height) return image;

  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(y, image.height - 1);
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(x, image.width - 1);
      const target = (y * width + x) * 4;
      const source = (sourceY * image.width + sourceX) * 4;
      rgba[target] = image.rgba[source];
      rgba[target + 1] = image.rgba[source + 1];
      rgba[target + 2] = image.rgba[source + 2];
      rgba[target + 3] = image.rgba[source + 3];
    }
  }

  return { width, height, rgba };
}

function encodeBgra8888(image: DecodedRgba): Uint8Array {
  const output = new Uint8Array(image.width * image.height * 4);
  for (let source = 0, target = 0; source < image.rgba.length; source += 4, target += 4) {
    output[target] = image.rgba[source + 2];
    output[target + 1] = image.rgba[source + 1];
    output[target + 2] = image.rgba[source];
    output[target + 3] = image.rgba[source + 3];
  }
  return output;
}

function encodeBgr888(image: DecodedRgba): Uint8Array {
  const output = new Uint8Array(image.width * image.height * 3);
  for (let source = 0, target = 0; source < image.rgba.length; source += 4, target += 3) {
    output[target] = image.rgba[source + 2];
    output[target + 1] = image.rgba[source + 1];
    output[target + 2] = image.rgba[source];
  }
  return output;
}

export function encodeRgba(
  image: DecodedRgba,
  formatId: number,
  compressor: DxtCompressor | null,
): Uint8Array {
  if (formatId === VtfImageFormat.BGRA8888) return encodeBgra8888(image);
  if (formatId === VtfImageFormat.BGR888) return encodeBgr888(image);

  if (formatId === VtfImageFormat.DXT1 || formatId === VtfImageFormat.DXT5) {
    if (!compressor) {
      throw new Error('A DXT compressor is required for the selected VTF format.');
    }
    const padded = padToBlockSize(image);
    return formatId === VtfImageFormat.DXT1
      ? compressor.compressDxt1(padded)
      : compressor.compressDxt5(padded);
  }

  throw new Error(`VTF format ${formatId} does not have an encoder.`);
}
