import { BinaryReader } from './binary-reader';
import { VtfError } from './errors';
import { getFormatDefinition } from './formats';
import {
  buildMipLevels,
  expectedMipCount,
  MAX_TEXTURE_DIMENSION,
  resolveStorageFaceCount,
} from './mip-layout';
import type { VtfResourceEntry, VtfTextureInfo } from './types';

const IMAGE_RESOURCE_TAG = 0x30;
const LOW_RES_RESOURCE_TAG = 0x01;
const RESOURCE_FLAG_NO_DATA = 0x02;
const RESOURCE_TABLE_OFFSET = 80;
const MAX_RESOURCE_COUNT = 32;
const LOW_RES_FORMAT_DXT1 = 13;
const ENVMAP_FLAG = 0x00004000;

function parseResources(reader: BinaryReader, count: number): VtfResourceEntry[] {
  if (count > MAX_RESOURCE_COUNT) {
    throw new VtfError('invalid-resource-table', 'The VTF resource table has too many entries.');
  }

  const tableEnd = RESOURCE_TABLE_OFFSET + count * 8;
  if (tableEnd > reader.length) {
    throw new VtfError('invalid-resource-table', 'The VTF resource table is truncated.');
  }

  const resources: VtfResourceEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    const entryOffset = RESOURCE_TABLE_OFFSET + index * 8;
    const tagBytes = [
      reader.uint8(entryOffset),
      reader.uint8(entryOffset + 1),
      reader.uint8(entryOffset + 2),
    ] as const;
    const flags = reader.uint8(entryOffset + 3);
    const value = reader.uint32(entryOffset + 4);
    const inline = (flags & RESOURCE_FLAG_NO_DATA) !== 0;

    if (!inline && value > reader.length) {
      throw new VtfError('invalid-resource-table', 'A VTF resource offset is outside the file.');
    }

    resources.push({
      tagId: tagBytes[0] | (tagBytes[1] << 8) | (tagBytes[2] << 16),
      tag: String.fromCharCode(tagBytes[0], tagBytes[1], tagBytes[2]),
      flags,
      inline,
      value,
      offset: inline ? null : value,
    });
  }

  return resources;
}

export function parseVtfHeader(buffer: ArrayBufferLike): VtfTextureInfo {
  const reader = new BinaryReader(buffer);

  if (reader.length < 16) {
    throw new VtfError('invalid-header', 'The file is too small to contain a VTF header.');
  }

  const signature = reader.bytesAt(0, 4);
  if (
    signature[0] !== 0x56 ||
    signature[1] !== 0x54 ||
    signature[2] !== 0x46 ||
    signature[3] !== 0
  ) {
    throw new VtfError('invalid-signature', 'This file does not start with the VTF signature.');
  }

  const major = reader.uint32(4);
  const minor = reader.uint32(8);
  if (major !== 7 || minor > 5) {
    throw new VtfError(
      'unsupported-version',
      `VTF version ${major}.${minor} is not supported. Only versions 7.0 to 7.5 are supported.`,
    );
  }

  const headerSize = reader.uint32(12);
  if (headerSize > reader.length) {
    throw new VtfError('invalid-header', 'The VTF header size exceeds the file size.');
  }

  const width = reader.uint16(16);
  const height = reader.uint16(18);
  if (
    width === 0 ||
    height === 0 ||
    width > MAX_TEXTURE_DIMENSION ||
    height > MAX_TEXTURE_DIMENSION
  ) {
    throw new VtfError('invalid-dimensions', `Invalid VTF dimensions: ${width}×${height}.`);
  }

  const flags = reader.uint32(20);
  const frameCount = reader.uint16(24);
  const firstFrame = reader.uint16(26);
  if (frameCount === 0) {
    throw new VtfError('invalid-dimensions', 'The VTF frame count is invalid.');
  }

  const formatId = reader.uint32(52);
  const format = getFormatDefinition(formatId);
  const mipmapCount = reader.uint8(56);
  const maximumMipCount = expectedMipCount(width, height);
  if (mipmapCount === 0 || mipmapCount > maximumMipCount) {
    throw new VtfError(
      'invalid-mipmap-count',
      `The VTF mipmap count ${mipmapCount} is invalid for a ${width}×${height} texture.`,
    );
  }

  const lowResFormatId = reader.uint32(57);
  const lowResWidth = reader.uint8(61);
  const lowResHeight = reader.uint8(62);

  let depth = 1;
  if (minor >= 2) {
    depth = reader.uint16(63);
    if (depth === 0) depth = 1;
    if (depth > MAX_TEXTURE_DIMENSION) {
      throw new VtfError('invalid-dimensions', `Invalid VTF depth: ${depth}.`);
    }
  }

  let resources: VtfResourceEntry[] = [];
  let resourceCount = 0;
  if (minor >= 3) {
    resourceCount = reader.uint32(68);
    resources = parseResources(reader, resourceCount);
  }

  const minimumHeaderSize =
    minor >= 3 ? RESOURCE_TABLE_OFFSET + resourceCount * 8 : minor === 2 ? 65 : 63;
  if (headerSize < minimumHeaderSize) {
    throw new VtfError(
      'invalid-header',
      'The VTF header is shorter than required for this version.',
    );
  }

  const isCubemap = (flags & ENVMAP_FLAG) !== 0;
  const isVolume = depth > 1;

  let imageOffset: number;
  let imageEnd = reader.length;
  let lowRes = null as VtfTextureInfo['lowRes'];

  if (minor >= 3) {
    const imageResource = resources.find((resource) => resource.tagId === IMAGE_RESOURCE_TAG);
    if (!imageResource) {
      throw new VtfError('missing-image-resource', 'The VTF resource table has no image resource.');
    }
    if (imageResource.inline || imageResource.offset === null) {
      throw new VtfError('invalid-resource-table', 'The VTF image resource has no data offset.');
    }

    imageOffset = imageResource.offset;
    if (imageOffset < headerSize || imageOffset >= reader.length) {
      throw new VtfError('invalid-resource-table', 'The VTF image offset is invalid.');
    }

    const lowResource = resources.find((resource) => resource.tagId === LOW_RES_RESOURCE_TAG);
    if (
      lowResWidth > 0 &&
      lowResHeight > 0 &&
      lowResFormatId === LOW_RES_FORMAT_DXT1 &&
      lowResource &&
      !lowResource.inline &&
      lowResource.offset !== null
    ) {
      const byteSize = getFormatDefinition(LOW_RES_FORMAT_DXT1).imageByteSize(
        lowResWidth,
        lowResHeight,
      );
      const lowOffset = lowResource.offset;
      if (lowOffset >= headerSize && lowOffset + byteSize <= reader.length) {
        lowRes = {
          formatId: LOW_RES_FORMAT_DXT1,
          width: lowResWidth,
          height: lowResHeight,
          offset: lowOffset,
          byteSize,
        };
      }
    }

    for (const resource of resources) {
      if (
        !resource.inline &&
        resource.offset !== null &&
        resource.offset > imageOffset &&
        resource.tagId !== IMAGE_RESOURCE_TAG
      ) {
        imageEnd = Math.min(imageEnd, resource.offset);
      }
    }

    if (imageEnd <= imageOffset) {
      throw new VtfError('truncated-data', 'The VTF image resource has no readable data.');
    }
  } else {
    let lowResByteSize = 0;

    if (lowResWidth > 0 && lowResHeight > 0) {
      if (lowResFormatId !== LOW_RES_FORMAT_DXT1) {
        throw new VtfError(
          'unsupported-format',
          `The low-resolution VTF thumbnail uses format ${lowResFormatId}; only DXT1 thumbnails are supported.`,
        );
      }

      lowResByteSize = getFormatDefinition(LOW_RES_FORMAT_DXT1).imageByteSize(
        lowResWidth,
        lowResHeight,
      );
      if (headerSize + lowResByteSize > reader.length) {
        throw new VtfError('truncated-data', 'The VTF thumbnail data is truncated.');
      }

      lowRes = {
        formatId: LOW_RES_FORMAT_DXT1,
        width: lowResWidth,
        height: lowResHeight,
        offset: headerSize,
        byteSize: lowResByteSize,
      };
    }

    imageOffset = headerSize + lowResByteSize;
    if (imageOffset >= reader.length) {
      throw new VtfError('truncated-data', 'The VTF image data is missing.');
    }
  }

  const layout = resolveStorageFaceCount({
    width,
    height,
    depth,
    mipmapCount,
    frameCount,
    isCubemap,
    imageOffset,
    imageEnd,
    imageByteSize: format.imageByteSize,
  });

  const mipLevels = buildMipLevels({
    width,
    height,
    depth,
    mipmapCount,
    frameCount,
    storageFaceCount: layout.storageFaceCount,
    imageOffset,
    imageByteSize: format.imageByteSize,
  });

  return {
    version: { major, minor },
    headerSize,
    width,
    height,
    depth,
    flags,
    frameCount,
    firstFrame,
    faceCount: isCubemap ? 6 : 1,
    storageFaceCount: layout.storageFaceCount,
    mipmapCount,
    formatId,
    formatName: format.name,
    isCubemap,
    isVolume,
    hasLegacySpheremap: isCubemap && layout.storageFaceCount === 7,
    imageOffset,
    imageByteSize: layout.imageByteSize,
    imageEnd,
    lowRes,
    resources,
    mipLevels,
  };
}
