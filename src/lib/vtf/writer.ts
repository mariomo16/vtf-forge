import { VtfImageFormat } from './formats';
import type { DecodedRgba } from './types';

export interface WritableMip {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface WritableFrame {
  mips: WritableMip[];
}

export interface WritableThumbnail {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface VtfWriteOptions {
  width: number;
  height: number;
  formatId: number;
  flags: number;
  frameCount: number;
  mipCount: number;
  frames: WritableFrame[];
  thumbnail: WritableThumbnail;
  reflectivity: readonly [number, number, number];
}

export function computeReflectivity(image: DecodedRgba): [number, number, number] {
  let red = 0;
  let green = 0;
  let blue = 0;
  const pixelCount = image.width * image.height;
  const toLinear = (value: number): number => (value / 255) ** 2.2;

  for (let index = 0; index < image.rgba.length; index += 4) {
    red += toLinear(image.rgba[index]);
    green += toLinear(image.rgba[index + 1]);
    blue += toLinear(image.rgba[index + 2]);
  }

  return [red / pixelCount, green / pixelCount, blue / pixelCount];
}

export function writeVtf72(options: VtfWriteOptions): ArrayBuffer {
  const { width, height, formatId, flags, frameCount, mipCount, frames, thumbnail } = options;

  if (frames.length !== frameCount) {
    throw new Error('The VTF writer received the wrong number of frames.');
  }
  if (frames.some((frame) => frame.mips.length !== mipCount)) {
    throw new Error('Every VTF frame must contain the same number of mipmaps.');
  }

  let dataLength = thumbnail.data.length;
  for (let level = mipCount - 1; level >= 0; level -= 1) {
    for (let frame = 0; frame < frameCount; frame += 1) {
      dataLength += frames[frame].mips[level].data.length;
    }
  }

  const totalLength = 80 + dataLength;
  const buffer = new ArrayBuffer(totalLength);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  bytes.set([0x56, 0x54, 0x46, 0x00], 0);
  view.setUint32(4, 7, true);
  view.setUint32(8, 2, true);
  view.setUint32(12, 80, true);
  view.setUint16(16, width, true);
  view.setUint16(18, height, true);
  view.setUint32(20, flags, true);
  view.setUint16(24, frameCount, true);
  view.setUint16(26, 0, true);
  view.setFloat32(32, options.reflectivity[0], true);
  view.setFloat32(36, options.reflectivity[1], true);
  view.setFloat32(40, options.reflectivity[2], true);
  view.setFloat32(48, 1, true);
  view.setUint32(52, formatId, true);
  view.setUint8(56, mipCount);
  view.setUint32(57, VtfImageFormat.DXT1, true);
  view.setUint8(61, thumbnail.width);
  view.setUint8(62, thumbnail.height);
  view.setUint16(63, 1, true);

  let offset = 80;
  bytes.set(thumbnail.data, offset);
  offset += thumbnail.data.length;

  for (let level = mipCount - 1; level >= 0; level -= 1) {
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      const mip = frames[frameIndex].mips[level];
      bytes.set(mip.data, offset);
      offset += mip.data.length;
    }
  }

  return buffer;
}
