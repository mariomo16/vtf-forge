import type { DecodedRgba, VtfTextureInfo } from '../../vtf/types';

export type ViewerItemStatus = 'queued' | 'loading' | 'ready' | 'error';

interface ViewerItemBase {
  id: string;
  name: string;
  size: number;
  addedAt: number;
}

export interface ViewerPendingItem extends ViewerItemBase {
  status: 'queued' | 'loading';
}

export interface ViewerReadyItem extends ViewerItemBase {
  status: 'ready';
  info: VtfTextureInfo;
  thumbnail: Blob;
}

export interface ViewerErrorItem extends ViewerItemBase {
  status: 'error';
  message: string;
}

export type ViewerItem = ViewerPendingItem | ViewerReadyItem | ViewerErrorItem;

export type ChannelMode = 'rgba' | 'rgb' | 'alpha';

export interface PreviewImage {
  mip: number;
  frame: number;
  width: number;
  height: number;
  rgba: DecodedRgba['rgba'];
}

export type PreviewStatus = 'idle' | 'loading' | 'ready' | 'error';
