import { VtfError } from '../vtf/errors';
import type { DecodedRgba } from '../vtf/types';
import { decodeGif } from './gif';
import { decodeTga } from './tga';
import type { DecodedImageSource } from './types';

const MAX_NATIVE_FRAME_BYTES = 134_217_728;

function hasMagic(bytes: Uint8Array, magic: number[]): boolean {
  return magic.every((value, index) => bytes[index] === value);
}

export function isAnimatedWebp(bytes: Uint8Array): boolean {
  if (
    bytes.length < 12 ||
    !hasMagic(bytes, [0x52, 0x49, 0x46, 0x46]) ||
    !hasMagic(bytes.subarray(8, 12), [0x57, 0x45, 0x42, 0x50])
  ) {
    return false;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;

  while (offset + 8 <= bytes.length) {
    const fourCc = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const chunkSize = view.getUint32(offset + 4, true);

    if (fourCc === 'ANIM' || fourCc === 'ANMF') return true;

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return false;
}

function isGif(bytes: Uint8Array, fileName: string): boolean {
  return (
    /\.gif$/i.test(fileName) ||
    hasMagic(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    hasMagic(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  );
}

function isTga(fileName: string, fileType: string): boolean {
  return /\.tga$/i.test(fileName) || fileType === 'image/x-tga' || fileType === 'image/tga';
}

async function decodeNativeImage(buffer: ArrayBuffer, file: File): Promise<DecodedImageSource> {
  const bytes = new Uint8Array(buffer);
  const animatedWebp =
    /\.webp$/i.test(file.name) || file.type === 'image/webp' ? isAnimatedWebp(bytes) : false;

  const bitmap = await createImageBitmap(new Blob([buffer], { type: file.type || 'image/png' }), {
    imageOrientation: 'from-image',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });

  try {
    const width = bitmap.width;
    const height = bitmap.height;
    if (width === 0 || height === 0) {
      throw new VtfError('invalid-dimensions', 'The source image has invalid dimensions.');
    }

    if (width * height * 4 > MAX_NATIVE_FRAME_BYTES) {
      throw new VtfError(
        'invalid-dimensions',
        'The source image is too large to convert safely in this browser.',
      );
    }

    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new VtfError('internal', 'The browser could not create a 2D canvas context.');
    }

    context.drawImage(bitmap, 0, 0);
    const imageData = context.getImageData(0, 0, width, height);
    const rgba = new Uint8Array(imageData.data.length);
    rgba.set(imageData.data);
    const frame: DecodedRgba = { width, height, rgba };

    return {
      width,
      height,
      frames: [frame],
      animated: animatedWebp,
      warnings: animatedWebp ? ['Animated WebP: only the first frame is converted.'] : [],
    };
  } finally {
    bitmap.close();
  }
}

export async function decodeImageSource(file: File): Promise<DecodedImageSource> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (isGif(bytes, file.name)) {
    return decodeGif(buffer);
  }

  if (isTga(file.name, file.type)) {
    const frame = decodeTga(buffer);
    return {
      width: frame.width,
      height: frame.height,
      frames: [frame],
      animated: false,
      warnings: [],
    };
  }

  return decodeNativeImage(buffer, file);
}
