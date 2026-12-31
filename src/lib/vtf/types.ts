export interface VtfVersion {
  major: number;
  minor: number;
}

export interface VtfResourceEntry {
  tagId: number;
  tag: string;
  flags: number;
  inline: boolean;
  value: number;
  offset: number | null;
}

export interface VtfMipLevel {
  /** Mip level 0 is the largest image. */
  level: number;
  /** Zero is the smallest image in the file's disk order. */
  diskIndex: number;
  width: number;
  height: number;
  depth: number;
  /** Byte size of one 2D slice for one frame and face. */
  sliceByteSize: number;
  /** Start of the first slice of the first frame and face for this mip. */
  offset: number;
}

export interface VtfLowResImage {
  formatId: number;
  width: number;
  height: number;
  offset: number;
  byteSize: number;
}

export interface VtfTextureInfo {
  version: VtfVersion;
  headerSize: number;
  width: number;
  height: number;
  depth: number;
  flags: number;
  frameCount: number;
  firstFrame: number;
  /** Logical face count: one for 2D textures and six for cubemaps. */
  faceCount: number;
  /** Stored chunks per frame/mip, including a legacy spheremap when present. */
  storageFaceCount: number;
  mipmapCount: number;
  formatId: number;
  formatName: string;
  isCubemap: boolean;
  isVolume: boolean;
  hasLegacySpheremap: boolean;
  imageOffset: number;
  imageByteSize: number;
  imageEnd: number;
  lowRes: VtfLowResImage | null;
  resources: VtfResourceEntry[];
  /** Largest mip first. */
  mipLevels: VtfMipLevel[];
}

export interface DecodedRgba {
  width: number;
  height: number;
  rgba: Uint8Array<ArrayBuffer>;
}

export type ThumbnailSource = 'high-res-mip' | 'low-res' | 'downscaled-mip';

export interface AnalyzedVtf {
  info: VtfTextureInfo;
  thumbnail: DecodedRgba;
  thumbnailSource: ThumbnailSource;
}
