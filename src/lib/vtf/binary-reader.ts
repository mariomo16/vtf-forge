import { VtfError } from './errors';

export class BinaryReader {
  readonly bytes: Uint8Array;
  readonly view: DataView;

  constructor(readonly buffer: ArrayBufferLike) {
    this.bytes = new Uint8Array(buffer);
    this.view = new DataView(buffer);
  }

  get length(): number {
    return this.bytes.byteLength;
  }

  private checkRange(offset: number, size: number): void {
    if (!Number.isSafeInteger(offset) || offset < 0 || size < 0 || size > this.length) {
      throw new VtfError('truncated-data', 'VTF data is outside the file bounds.');
    }

    if (offset > this.length - size) {
      throw new VtfError('truncated-data', 'VTF data is truncated.');
    }
  }

  uint8(offset: number): number {
    this.checkRange(offset, 1);
    return this.view.getUint8(offset);
  }

  uint16(offset: number): number {
    this.checkRange(offset, 2);
    return this.view.getUint16(offset, true);
  }

  uint32(offset: number): number {
    this.checkRange(offset, 4);
    return this.view.getUint32(offset, true);
  }

  bytesAt(offset: number, length: number): Uint8Array {
    this.checkRange(offset, length);
    return this.bytes.subarray(offset, offset + length);
  }
}
