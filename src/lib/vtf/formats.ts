import {
  decodeBgr888,
  decodeBgra8888,
  decodeDxt1OneBitAlpha,
  decodeDxt1Opaque,
  decodeDxt3,
  decodeDxt5,
  decodeRgb888,
  decodeRgba8888,
  type PixelDecodeContext,
} from './decoders';
import { VtfError } from './errors';
import type { DecodedRgba } from './types';

export const VtfImageFormat = {
  RGBA8888: 0,
  RGB888: 2,
  BGR888: 3,
  BGRA8888: 12,
  DXT1: 13,
  DXT3: 14,
  DXT5: 15,
  DXT1_ONE_BIT_ALPHA: 20,
} as const;

export interface VtfFormatDefinition {
  id: number;
  name: string;
  compressed: boolean;
  imageByteSize(width: number, height: number): number;
  decode(context: PixelDecodeContext): DecodedRgba;
}

function uncompressedSize(bytesPerPixel: number): (width: number, height: number) => number {
  return (width, height) => width * height * bytesPerPixel;
}

function blockCompressedSize(bytesPerBlock: number): (width: number, height: number) => number {
  return (width, height) => Math.ceil(width / 4) * Math.ceil(height / 4) * bytesPerBlock;
}

export const VTF_FORMATS: Record<number, VtfFormatDefinition> = {
  [VtfImageFormat.RGBA8888]: {
    id: VtfImageFormat.RGBA8888,
    name: 'RGBA8888',
    compressed: false,
    imageByteSize: uncompressedSize(4),
    decode: decodeRgba8888,
  },
  [VtfImageFormat.RGB888]: {
    id: VtfImageFormat.RGB888,
    name: 'RGB888',
    compressed: false,
    imageByteSize: uncompressedSize(3),
    decode: decodeRgb888,
  },
  [VtfImageFormat.BGR888]: {
    id: VtfImageFormat.BGR888,
    name: 'BGR888',
    compressed: false,
    imageByteSize: uncompressedSize(3),
    decode: decodeBgr888,
  },
  [VtfImageFormat.BGRA8888]: {
    id: VtfImageFormat.BGRA8888,
    name: 'BGRA8888',
    compressed: false,
    imageByteSize: uncompressedSize(4),
    decode: decodeBgra8888,
  },
  [VtfImageFormat.DXT1]: {
    id: VtfImageFormat.DXT1,
    name: 'DXT1',
    compressed: true,
    imageByteSize: blockCompressedSize(8),
    decode: decodeDxt1Opaque,
  },
  [VtfImageFormat.DXT3]: {
    id: VtfImageFormat.DXT3,
    name: 'DXT3',
    compressed: true,
    imageByteSize: blockCompressedSize(16),
    decode: decodeDxt3,
  },
  [VtfImageFormat.DXT5]: {
    id: VtfImageFormat.DXT5,
    name: 'DXT5',
    compressed: true,
    imageByteSize: blockCompressedSize(16),
    decode: decodeDxt5,
  },
  [VtfImageFormat.DXT1_ONE_BIT_ALPHA]: {
    id: VtfImageFormat.DXT1_ONE_BIT_ALPHA,
    name: 'DXT1 One-bit Alpha',
    compressed: true,
    imageByteSize: blockCompressedSize(8),
    decode: decodeDxt1OneBitAlpha,
  },
};

export function findFormatDefinition(formatId: number): VtfFormatDefinition | null {
  return VTF_FORMATS[formatId] ?? null;
}

export function getFormatDefinition(formatId: number): VtfFormatDefinition {
  const format = findFormatDefinition(formatId);
  if (!format) {
    throw new VtfError(
      'unsupported-format',
      `VTF format ${formatId} is not supported. Supported formats are DXT1, DXT1 with one-bit alpha, DXT3, DXT5, RGBA8888, BGRA8888, RGB888 and BGR888.`,
    );
  }
  return format;
}
