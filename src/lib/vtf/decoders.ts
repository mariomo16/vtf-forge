import { VtfError } from './errors';
import type { DecodedRgba } from './types';

export interface PixelDecodeContext {
  data: Uint8Array;
  width: number;
  height: number;
  oneBitAlpha?: boolean;
}

type Rgb = readonly [number, number, number];

function decodeRgb565(value: number): Rgb {
  const r5 = (value >> 11) & 0x1f;
  const g6 = (value >> 5) & 0x3f;
  const b5 = value & 0x1f;
  return [(r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2)];
}

function interpolateColor(a: Rgb, b: Rgb, weightA: number, weightB: number): Rgb {
  const divisor = weightA + weightB;
  return [
    Math.round((a[0] * weightA + b[0] * weightB) / divisor),
    Math.round((a[1] * weightA + b[1] * weightB) / divisor),
    Math.round((a[2] * weightA + b[2] * weightB) / divisor),
  ];
}

function createOutput(width: number, height: number): Uint8Array<ArrayBuffer> {
  const pixelCount = width * height;
  if (!Number.isSafeInteger(pixelCount) || pixelCount <= 0) {
    throw new VtfError('invalid-dimensions', 'The image dimensions are invalid.');
  }
  return new Uint8Array(pixelCount * 4);
}

function writePixel(
  output: Uint8Array,
  width: number,
  x: number,
  y: number,
  color: Rgb,
  alpha: number,
): void {
  if (x < 0 || y < 0 || x >= width) return;
  const offset = (y * width + x) * 4;
  output[offset] = color[0];
  output[offset + 1] = color[1];
  output[offset + 2] = color[2];
  output[offset + 3] = alpha;
}

export function decodeRgba8888({ data, width, height }: PixelDecodeContext): DecodedRgba {
  const rgba = createOutput(width, height);
  const expected = width * height * 4;
  if (data.length < expected) {
    throw new VtfError('truncated-data', 'RGBA8888 image data is truncated.');
  }
  rgba.set(data.subarray(0, expected));
  return { width, height, rgba };
}

export function decodeBgra8888({ data, width, height }: PixelDecodeContext): DecodedRgba {
  const rgba = createOutput(width, height);
  const expected = width * height * 4;
  if (data.length < expected) {
    throw new VtfError('truncated-data', 'BGRA8888 image data is truncated.');
  }

  for (let source = 0, target = 0; source < expected; source += 4, target += 4) {
    rgba[target] = data[source + 2];
    rgba[target + 1] = data[source + 1];
    rgba[target + 2] = data[source];
    rgba[target + 3] = data[source + 3];
  }

  return { width, height, rgba };
}

export function decodeRgb888({ data, width, height }: PixelDecodeContext): DecodedRgba {
  const rgba = createOutput(width, height);
  const expected = width * height * 3;
  if (data.length < expected) {
    throw new VtfError('truncated-data', 'RGB888 image data is truncated.');
  }

  for (let source = 0, target = 0; source < expected; source += 3, target += 4) {
    rgba[target] = data[source];
    rgba[target + 1] = data[source + 1];
    rgba[target + 2] = data[source + 2];
    rgba[target + 3] = 255;
  }

  return { width, height, rgba };
}

export function decodeBgr888({ data, width, height }: PixelDecodeContext): DecodedRgba {
  const rgba = createOutput(width, height);
  const expected = width * height * 3;
  if (data.length < expected) {
    throw new VtfError('truncated-data', 'BGR888 image data is truncated.');
  }

  for (let source = 0, target = 0; source < expected; source += 3, target += 4) {
    rgba[target] = data[source + 2];
    rgba[target + 1] = data[source + 1];
    rgba[target + 2] = data[source];
    rgba[target + 3] = 255;
  }

  return { width, height, rgba };
}

interface Dxt1Palette {
  colors: [Rgb, Rgb, Rgb, Rgb];
  transparentIndex: number | null;
}

function readDxt1Palette(data: Uint8Array, offset: number): Dxt1Palette {
  const c0 = data[offset] | (data[offset + 1] << 8);
  const c1 = data[offset + 2] | (data[offset + 3] << 8);
  const color0 = decodeRgb565(c0);
  const color1 = decodeRgb565(c1);

  if (c0 > c1) {
    return {
      colors: [
        color0,
        color1,
        interpolateColor(color0, color1, 2, 1),
        interpolateColor(color0, color1, 1, 2),
      ],
      transparentIndex: null,
    };
  }

  return {
    colors: [color0, color1, interpolateColor(color0, color1, 1, 1), [0, 0, 0]],
    transparentIndex: 3,
  };
}

function decodeDxt1(
  { data, width, height }: PixelDecodeContext,
  oneBitAlpha: boolean,
): DecodedRgba {
  const rgba = createOutput(width, height);
  const blocksX = Math.ceil(width / 4);
  const blocksY = Math.ceil(height / 4);
  let sourceOffset = 0;

  for (let blockY = 0; blockY < blocksY; blockY += 1) {
    for (let blockX = 0; blockX < blocksX; blockX += 1) {
      if (sourceOffset + 8 > data.length) {
        throw new VtfError('truncated-data', 'DXT1 image data is truncated.');
      }

      const palette = readDxt1Palette(data, sourceOffset);
      const indices =
        data[sourceOffset + 4] |
        (data[sourceOffset + 5] << 8) |
        (data[sourceOffset + 6] << 16) |
        (data[sourceOffset + 7] << 24);

      for (let pixel = 0; pixel < 16; pixel += 1) {
        const x = blockX * 4 + (pixel & 3);
        const y = blockY * 4 + (pixel >> 2);
        if (x >= width || y >= height) continue;

        const code = (indices >> (pixel * 2)) & 3;
        const color = palette.colors[code];
        const alpha = oneBitAlpha && palette.transparentIndex === code ? 0 : 255;
        writePixel(rgba, width, x, y, color, alpha);
      }

      sourceOffset += 8;
    }
  }

  return { width, height, rgba };
}

export function decodeDxt1Opaque(context: PixelDecodeContext): DecodedRgba {
  return decodeDxt1(context, context.oneBitAlpha === true);
}

export function decodeDxt1OneBitAlpha(context: PixelDecodeContext): DecodedRgba {
  return decodeDxt1(context, true);
}

function readDxt3Alpha(data: Uint8Array, blockOffset: number, alpha: Uint8Array): void {
  for (let pixel = 0; pixel < 16; pixel += 1) {
    const byte = data[blockOffset + (pixel >> 1)];
    const nibble = pixel % 2 === 0 ? byte & 0x0f : byte >> 4;
    alpha[pixel] = nibble * 17;
  }
}

export function decodeDxt3({ data, width, height }: PixelDecodeContext): DecodedRgba {
  const rgba = createOutput(width, height);
  const blocksX = Math.ceil(width / 4);
  const blocksY = Math.ceil(height / 4);
  const alphaValues = new Uint8Array(16);
  let sourceOffset = 0;

  for (let blockY = 0; blockY < blocksY; blockY += 1) {
    for (let blockX = 0; blockX < blocksX; blockX += 1) {
      if (sourceOffset + 16 > data.length) {
        throw new VtfError('truncated-data', 'DXT3 image data is truncated.');
      }

      readDxt3Alpha(data, sourceOffset, alphaValues);
      const colorOffset = sourceOffset + 8;
      const c0 = data[colorOffset] | (data[colorOffset + 1] << 8);
      const c1 = data[colorOffset + 2] | (data[colorOffset + 3] << 8);
      const color0 = decodeRgb565(c0);
      const color1 = decodeRgb565(c1);
      const colors: [Rgb, Rgb, Rgb, Rgb] = [
        color0,
        color1,
        interpolateColor(color0, color1, 2, 1),
        interpolateColor(color0, color1, 1, 2),
      ];
      const indices =
        data[colorOffset + 4] |
        (data[colorOffset + 5] << 8) |
        (data[colorOffset + 6] << 16) |
        (data[colorOffset + 7] << 24);

      for (let pixel = 0; pixel < 16; pixel += 1) {
        const x = blockX * 4 + (pixel & 3);
        const y = blockY * 4 + (pixel >> 2);
        if (x >= width || y >= height) continue;

        const code = (indices >> (pixel * 2)) & 3;
        writePixel(rgba, width, x, y, colors[code], alphaValues[pixel]);
      }

      sourceOffset += 16;
    }
  }

  return { width, height, rgba };
}

function readDxt5AlphaPalette(data: Uint8Array, offset: number): Uint8Array {
  const alpha = new Uint8Array(8);
  const a0 = data[offset];
  const a1 = data[offset + 1];
  alpha[0] = a0;
  alpha[1] = a1;

  if (a0 > a1) {
    for (let i = 1; i <= 6; i += 1) {
      alpha[i + 1] = Math.round(((7 - i) * a0 + i * a1) / 7);
    }
  } else {
    for (let i = 1; i <= 4; i += 1) {
      alpha[i + 1] = Math.round(((5 - i) * a0 + i * a1) / 5);
    }
    alpha[6] = 0;
    alpha[7] = 255;
  }

  return alpha;
}

function readDxt5AlphaIndex(data: Uint8Array, offset: number, pixel: number): number {
  const bitOffset = pixel * 3;
  const byteOffset = offset + 2 + (bitOffset >> 3);
  const bitInByte = bitOffset & 7;
  let index = (data[byteOffset] >> bitInByte) & 7;

  if (bitInByte > 5) {
    index |= (data[byteOffset + 1] << (8 - bitInByte)) & 7;
  }

  return index;
}

export function decodeDxt5({ data, width, height }: PixelDecodeContext): DecodedRgba {
  const rgba = createOutput(width, height);
  const blocksX = Math.ceil(width / 4);
  const blocksY = Math.ceil(height / 4);
  let sourceOffset = 0;

  for (let blockY = 0; blockY < blocksY; blockY += 1) {
    for (let blockX = 0; blockX < blocksX; blockX += 1) {
      if (sourceOffset + 16 > data.length) {
        throw new VtfError('truncated-data', 'DXT5 image data is truncated.');
      }

      const alphaPalette = readDxt5AlphaPalette(data, sourceOffset);
      const colorOffset = sourceOffset + 8;
      const c0 = data[colorOffset] | (data[colorOffset + 1] << 8);
      const c1 = data[colorOffset + 2] | (data[colorOffset + 3] << 8);
      const color0 = decodeRgb565(c0);
      const color1 = decodeRgb565(c1);
      const colors: [Rgb, Rgb, Rgb, Rgb] = [
        color0,
        color1,
        interpolateColor(color0, color1, 2, 1),
        interpolateColor(color0, color1, 1, 2),
      ];
      const indices =
        data[colorOffset + 4] |
        (data[colorOffset + 5] << 8) |
        (data[colorOffset + 6] << 16) |
        (data[colorOffset + 7] << 24);

      for (let pixel = 0; pixel < 16; pixel += 1) {
        const x = blockX * 4 + (pixel & 3);
        const y = blockY * 4 + (pixel >> 2);
        if (x >= width || y >= height) continue;

        const code = (indices >> (pixel * 2)) & 3;
        const alphaIndex = readDxt5AlphaIndex(data, sourceOffset, pixel);
        writePixel(rgba, width, x, y, colors[code], alphaPalette[alphaIndex]);
      }

      sourceOffset += 16;
    }
  }

  return { width, height, rgba };
}
