import { decompressFrames, type ParsedFrameWithoutPatch, parseGIF } from 'gifuct-js';
import { VtfError } from '../vtf/errors';
import type { DecodedRgba } from '../vtf/types';
import type { DecodedImageSource } from './types';

const MAX_GIF_DECODED_BYTES = 268_435_456;

function isFrame(frame: ParsedFrameWithoutPatch | unknown): frame is ParsedFrameWithoutPatch {
  return typeof frame === 'object' && frame !== null && 'pixels' in frame && 'dims' in frame;
}

function clearRect(
  canvas: Uint8Array,
  canvasWidth: number,
  rect: { left: number; top: number; width: number; height: number },
): void {
  for (let y = rect.top; y < rect.top + rect.height; y += 1) {
    for (let x = rect.left; x < rect.left + rect.width; x += 1) {
      if (x < 0 || y < 0 || x >= canvasWidth) continue;
      const offset = (y * canvasWidth + x) * 4;
      canvas[offset] = 0;
      canvas[offset + 1] = 0;
      canvas[offset + 2] = 0;
      canvas[offset + 3] = 0;
    }
  }
}

export function decodeGif(buffer: ArrayBuffer): DecodedImageSource {
  const gif = parseGIF(buffer);
  const width = gif.lsd.width;
  const height = gif.lsd.height;

  if (width === 0 || height === 0) {
    throw new VtfError('invalid-dimensions', 'The GIF dimensions are invalid.');
  }

  const estimatedFrames = gif.frames.filter((frame) => 'image' in frame).length;
  const estimatedBytes = width * height * 4 * Math.max(1, estimatedFrames);
  if (estimatedBytes > MAX_GIF_DECODED_BYTES) {
    throw new VtfError(
      'invalid-dimensions',
      'This GIF has too many frames for safe in-browser conversion.',
    );
  }

  const frames = decompressFrames(gif, false).filter(isFrame);
  if (frames.length === 0) {
    throw new VtfError('invalid-header', 'The GIF does not contain image frames.');
  }

  const canvas = new Uint8Array(width * height * 4);
  const decodedFrames: DecodedRgba[] = [];
  let previousRect: ParsedFrameWithoutPatch['dims'] | null = null;
  let previousDisposal = 0;
  let savedCanvas: Uint8Array | null = null;

  for (const frame of frames) {
    if (previousRect && previousDisposal === 2) {
      clearRect(canvas, width, previousRect);
    } else if (previousRect && previousDisposal === 3 && savedCanvas) {
      canvas.set(savedCanvas);
    }

    if (frame.disposalType === 3) {
      savedCanvas = canvas.slice();
    } else {
      savedCanvas = null;
    }

    const { left, top, width: frameWidth } = frame.dims;
    for (let pixel = 0; pixel < frame.pixels.length; pixel += 1) {
      const paletteIndex = frame.pixels[pixel];
      if (
        frame.transparentIndex !== undefined &&
        frame.transparentIndex !== null &&
        paletteIndex === frame.transparentIndex
      ) {
        continue;
      }

      const color = frame.colorTable[paletteIndex];
      if (!color) continue;

      const x = left + (pixel % frameWidth);
      const y = top + Math.floor(pixel / frameWidth);
      if (x < 0 || y < 0 || x >= width || y >= height) continue;

      const target = (y * width + x) * 4;
      canvas[target] = color[0];
      canvas[target + 1] = color[1];
      canvas[target + 2] = color[2];
      canvas[target + 3] = 255;
    }

    decodedFrames.push({ width, height, rgba: canvas.slice() });
    previousRect = frame.dims;
    previousDisposal = frame.disposalType;
  }

  return {
    width,
    height,
    frames: decodedFrames,
    animated: decodedFrames.length > 1,
    warnings: [
      'GIF frame timing is not stored in VTF. Playback uses the viewer’s fixed frame rate.',
    ],
  };
}
