import type { DecodedRgba } from '../vtf/types';

export function rgbaToPngBlob(image: DecodedRgba): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');

    if (!context) {
      reject(new Error('Canvas 2D is not available in this browser.'));
      return;
    }

    const pixels = new Uint8ClampedArray(
      image.rgba.buffer,
      image.rgba.byteOffset,
      image.rgba.length,
    );
    const imageData = new ImageData(pixels, image.width, image.height);
    context.putImageData(imageData, 0, 0);

    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The PNG encoder could not create an image.'));
    }, 'image/png');
  });
}
