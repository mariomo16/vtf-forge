import { VtfError } from '../vtf/errors';
import type { DecodedRgba } from '../vtf/types';

const MAX_TGA_SIDE = 8192;
const MAX_TGA_PIXELS = 67_108_864;

interface TgaHeader {
  idLength: number;
  colorMapType: number;
  imageType: number;
  colorMapFirstEntry: number;
  colorMapLength: number;
  colorMapEntrySize: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  bitsPerPixel: number;
  descriptor: number;
}

type RgbaPixel = [number, number, number, number];

function readHeader(bytes: Uint8Array): TgaHeader {
  if (bytes.length < 18) {
    throw new VtfError('invalid-header', 'The TGA header is truncated.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    idLength: bytes[0],
    colorMapType: bytes[1],
    imageType: bytes[2],
    colorMapFirstEntry: view.getUint16(3, true),
    colorMapLength: view.getUint16(5, true),
    colorMapEntrySize: bytes[7],
    originX: view.getUint16(8, true),
    originY: view.getUint16(10, true),
    width: view.getUint16(12, true),
    height: view.getUint16(14, true),
    bitsPerPixel: bytes[16],
    descriptor: bytes[17],
  };
}

function expandFiveBits(value: number): number {
  return (value << 3) | (value >> 2);
}

function decode16Bit(value: number): RgbaPixel {
  const blue = expandFiveBits(value & 0x1f);
  const green = expandFiveBits((value >> 5) & 0x1f);
  const red = expandFiveBits((value >> 10) & 0x1f);
  const alpha = value & 0x8000 ? 255 : 0;
  return [red, green, blue, alpha];
}

function readColor(bytes: Uint8Array, offset: number, bits: number): RgbaPixel {
  if (bits === 8) {
    const value = bytes[offset];
    return [value, value, value, 255];
  }

  if (bits === 16) {
    const value = bytes[offset] | (bytes[offset + 1] << 8);
    return decode16Bit(value);
  }

  if (bits === 24) {
    return [bytes[offset + 2], bytes[offset + 1], bytes[offset], 255];
  }

  if (bits === 32) {
    return [bytes[offset + 2], bytes[offset + 1], bytes[offset], bytes[offset + 3]];
  }

  throw new VtfError('unsupported-format', `Unsupported TGA pixel depth: ${bits} bits.`);
}

export function decodeTga(buffer: ArrayBuffer): DecodedRgba {
  const bytes = new Uint8Array(buffer);
  const header = readHeader(bytes);

  if (![1, 2, 3, 9, 10, 11].includes(header.imageType)) {
    throw new VtfError(
      'unsupported-format',
      `TGA image type ${header.imageType} is not supported. Supported types are 1, 2, 3, 9, 10 and 11.`,
    );
  }

  if (header.width === 0 || header.height === 0) {
    throw new VtfError('invalid-dimensions', 'The TGA dimensions are invalid.');
  }

  if (header.width > MAX_TGA_SIDE || header.height > MAX_TGA_SIDE) {
    throw new VtfError('invalid-dimensions', 'The TGA image is too large to decode safely.');
  }

  const pixelCount = header.width * header.height;
  if (pixelCount > MAX_TGA_PIXELS) {
    throw new VtfError('invalid-dimensions', 'The TGA image contains too many pixels.');
  }

  const usesColorMap = header.imageType === 1 || header.imageType === 9;
  const isGrayscale = header.imageType === 3 || header.imageType === 11;
  const bytesPerPixel = Math.max(1, Math.ceil(header.bitsPerPixel / 8));
  const colorMapOffset = 18 + header.idLength;
  const colorMapBytesPerEntry = Math.ceil(header.colorMapEntrySize / 8);
  let imageOffset = colorMapOffset;

  if (header.colorMapType === 1 && header.colorMapLength > 0) {
    imageOffset += header.colorMapLength * colorMapBytesPerEntry;
  }

  const output = new Uint8Array(pixelCount * 4);
  const topOrigin = (header.descriptor & 0x20) !== 0;
  const rightOrigin = (header.descriptor & 0x10) !== 0;
  const rle = header.imageType >= 9;

  const readDirectColor = (offset: number): RgbaPixel => {
    if (isGrayscale) {
      if (header.bitsPerPixel === 16) {
        const gray = bytes[offset];
        return [gray, gray, gray, bytes[offset + 1] ?? 255];
      }
      const gray = bytes[offset];
      return [gray, gray, gray, 255];
    }
    return readColor(bytes, offset, header.bitsPerPixel);
  };

  const readIndexedColor = (offset: number): RgbaPixel => {
    const index =
      header.bitsPerPixel === 16 ? bytes[offset] | (bytes[offset + 1] << 8) : bytes[offset];
    const paletteIndex = header.colorMapFirstEntry + index;
    const paletteOffset = colorMapOffset + paletteIndex * colorMapBytesPerEntry;
    return readColor(bytes, paletteOffset, header.colorMapEntrySize);
  };

  const readPixel = (offset: number): RgbaPixel =>
    usesColorMap ? readIndexedColor(offset) : readDirectColor(offset);

  let streamPixel = 0;
  let cursor = imageOffset;

  const writePixel = (pixelIndex: number, color: RgbaPixel): void => {
    const streamX = pixelIndex % header.width;
    const streamY = Math.floor(pixelIndex / header.width);
    const x = rightOrigin ? header.width - 1 - streamX : streamX;
    const y = topOrigin ? streamY : header.height - 1 - streamY;
    const target = (y * header.width + x) * 4;
    output[target] = color[0];
    output[target + 1] = color[1];
    output[target + 2] = color[2];
    output[target + 3] = color[3];
  };

  while (streamPixel < pixelCount) {
    if (cursor >= bytes.length) {
      throw new VtfError('truncated-data', 'The TGA pixel data is truncated.');
    }

    if (!rle) {
      const color = readPixel(cursor);
      writePixel(streamPixel, color);
      streamPixel += 1;
      cursor += bytesPerPixel;
      continue;
    }

    const packetHeader = bytes[cursor];
    cursor += 1;
    const packetCount = (packetHeader & 0x7f) + 1;

    if (packetHeader & 0x80) {
      const color = readPixel(cursor);
      cursor += bytesPerPixel;
      for (let index = 0; index < packetCount && streamPixel < pixelCount; index += 1) {
        writePixel(streamPixel, color);
        streamPixel += 1;
      }
    } else {
      for (let index = 0; index < packetCount && streamPixel < pixelCount; index += 1) {
        const color = readPixel(cursor);
        cursor += bytesPerPixel;
        writePixel(streamPixel, color);
        streamPixel += 1;
      }
    }
  }

  return { width: header.width, height: header.height, rgba: output };
}
