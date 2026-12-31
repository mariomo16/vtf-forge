import { rgbaToPngBlob } from '../../images/png';
import { createId } from '../../utils/create-id';
import { VtfWorkerClient } from '../../workers/vtf-client';
import { WorkerCanceledError } from '../../workers/worker-pool';
import { downloadRgbaAsPng } from './image-png';
import type {
  ChannelMode,
  PreviewImage,
  PreviewStatus,
  ViewerItem,
  ViewerPendingItem,
  ViewerReadyItem,
} from './types';
import { ViewportController } from './viewport.svelte';

const VTF_EXTENSION = /\.vtf$/i;
const FRAME_DURATION_MS = 200;

function createPngFilename(
  fileName: string,
  frame: number,
  frameCount: number,
  mip: number,
  mipCount: number,
): string {
  const base =
    fileName
      .replace(VTF_EXTENSION, '')
      .replace(/[^\w.-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'texture';
  const suffixes: string[] = [];

  if (frameCount > 1 && frame > 0) suffixes.push(`frame-${frame}`);
  if (mipCount > 1 && mip > 0) suffixes.push(`mip-${mip}`);

  return suffixes.length > 0 ? `${base}-${suffixes.join('-')}.png` : `${base}.png`;
}

export class ViewerStore {
  items = $state.raw<ViewerItem[]>([]);
  selectedId = $state<string | null>(null);
  previewStatus = $state<PreviewStatus>('idle');
  previewImage = $state.raw<PreviewImage | null>(null);
  previewError = $state('');
  previewMip = $state(0);
  currentFrame = $state(0);
  isPlaying = $state(false);
  channel = $state<ChannelMode>('rgba');
  downloadState = $state<'idle' | 'working' | 'error'>('idle');
  viewport = new ViewportController();

  private readonly files = new Map<string, File>();
  private readonly client = new VtfWorkerClient();
  private previewToken = 0;
  private animationToken = 0;

  get selectedItem(): ViewerReadyItem | null {
    const item = this.items.find((candidate) => candidate.id === this.selectedId);
    return item?.status === 'ready' ? item : null;
  }

  get readyItems(): ViewerReadyItem[] {
    return this.items.filter((item): item is ViewerReadyItem => item.status === 'ready');
  }

  get selectedNavigationIndex(): number {
    return this.readyItems.findIndex((item) => item.id === this.selectedId);
  }

  addFiles(fileList: File[] | FileList): void {
    const addedAt = Date.now();
    const newItems: ViewerItem[] = [];
    const pendingIds: string[] = [];

    for (const file of Array.from(fileList)) {
      const id = createId();

      if (VTF_EXTENSION.test(file.name)) {
        this.files.set(id, file);
        pendingIds.push(id);
        newItems.push({
          id,
          name: file.name,
          size: file.size,
          addedAt,
          status: 'queued',
        });
      } else {
        newItems.push({
          id,
          name: file.name,
          size: file.size,
          addedAt,
          status: 'error',
          message: 'This file is not a .vtf texture.',
        });
      }
    }

    if (newItems.length > 0) {
      this.items = [...this.items, ...newItems];
      for (const id of pendingIds) {
        void this.analyze(id);
      }
    }
  }

  open(id: string): void {
    const item = this.items.find((candidate) => candidate.id === id);
    if (item?.status !== 'ready') return;

    this.previewToken += 1;
    this.animationToken += 1;
    this.isPlaying = false;
    this.currentFrame = 0;
    this.selectedId = id;
    this.channel = 'rgba';
    this.previewMip = 0;
    this.previewImage = null;
    this.previewError = '';
    this.previewStatus = 'loading';
    this.viewport.mode = 'fit';

    if (item.info.frameCount > 1) {
      void this.play();
    } else {
      void this.loadFrame(0);
    }
  }

  close(): void {
    this.previewToken += 1;
    this.animationToken += 1;
    this.isPlaying = false;
    this.selectedId = null;
    this.previewStatus = 'idle';
    this.previewImage = null;
    this.previewError = '';
    this.previewMip = 0;
    this.currentFrame = 0;
    this.downloadState = 'idle';
  }

  selectMip(mip: number): void {
    if (!this.selectedItem || mip === this.previewMip) return;

    this.previewToken += 1;
    this.previewMip = mip;
    this.previewStatus = 'loading';
    this.previewError = '';

    if (this.isPlaying) {
      this.animationToken += 1;
      void this.play();
    } else {
      void this.loadFrame(this.currentFrame, mip);
    }
  }

  togglePlayback(): void {
    if (this.isPlaying) {
      this.pausePlayback();
    } else {
      void this.play();
    }
  }

  pausePlayback(): void {
    this.animationToken += 1;
    this.isPlaying = false;
  }

  selectFrame(frame: number): void {
    const frameCount = this.selectedItem?.info.frameCount ?? 1;
    const nextFrame = Math.max(0, Math.min(frameCount - 1, frame));
    this.pausePlayback();
    this.previewToken += 1;
    this.currentFrame = nextFrame;
    this.previewStatus = 'loading';
    this.previewError = '';
    void this.loadFrame(nextFrame);
  }

  private async play(): Promise<void> {
    const item = this.selectedItem;
    if (!item || item.info.frameCount <= 1) return;

    this.animationToken += 1;
    const token = this.animationToken;
    this.isPlaying = true;
    let frame = this.currentFrame;

    while (token === this.animationToken && this.isPlaying) {
      this.currentFrame = frame;
      await this.loadFrame(frame);

      if (token !== this.animationToken || !this.isPlaying) break;

      await new Promise((resolve) => window.setTimeout(resolve, FRAME_DURATION_MS));

      if (token !== this.animationToken || !this.isPlaying) break;
      frame = (frame + 1) % item.info.frameCount;
    }

    if (token === this.animationToken) {
      this.isPlaying = false;
    }
  }

  setChannel(channel: ChannelMode): void {
    this.channel = channel;
  }

  navigate(direction: -1 | 1): void {
    const ready = this.readyItems;
    const index = this.selectedNavigationIndex;
    const nextItem = ready[index + direction];
    if (nextItem) this.open(nextItem.id);
  }

  remove(id: string): void {
    this.client.cancelFile(id);
    this.files.delete(id);
    this.items = this.items.filter((item) => item.id !== id);
    if (this.selectedId === id) this.close();
  }

  clear(): void {
    this.client.clearQueue();
    this.files.clear();
    this.items = [];
    this.close();
  }

  async downloadCurrentPng(): Promise<void> {
    const item = this.selectedItem;
    const image = this.previewImage;
    if (!item || !image || this.previewStatus !== 'ready') return;

    this.downloadState = 'working';
    try {
      await downloadRgbaAsPng(
        {
          width: image.width,
          height: image.height,
          rgba: image.rgba,
        },
        createPngFilename(
          item.name,
          image.frame,
          item.info.frameCount,
          image.mip,
          item.info.mipmapCount,
        ),
      );
      this.downloadState = 'idle';
    } catch {
      this.downloadState = 'error';
      window.setTimeout(() => {
        if (this.downloadState === 'error') this.downloadState = 'idle';
      }, 3000);
    }
  }

  dispose(): void {
    this.previewToken += 1;
    this.client.dispose();
  }

  private setStatus(id: string, status: ViewerPendingItem['status']): void {
    this.items = this.items.map((item) =>
      item.id === id && (item.status === 'queued' || item.status === 'loading')
        ? { ...item, status }
        : item,
    );
  }

  private async analyze(id: string): Promise<void> {
    const file = this.files.get(id);
    const existing = this.items.find((item) => item.id === id);
    if (!file || !existing) return;

    try {
      const result = await this.client.analyze(id, file, () => this.setStatus(id, 'loading'));

      if (!this.files.has(id) || !this.items.some((item) => item.id === id)) return;

      const thumbnail = await rgbaToPngBlob(result.thumbnail);
      if (!this.files.has(id) || !this.items.some((item) => item.id === id)) return;

      this.items = this.items.map((item) =>
        item.id === id
          ? {
              id: item.id,
              name: item.name,
              size: item.size,
              addedAt: item.addedAt,
              status: 'ready',
              info: result.info,
              thumbnail,
            }
          : item,
      );
    } catch (error) {
      if (error instanceof WorkerCanceledError) return;
      if (!this.items.some((item) => item.id === id)) return;

      const message = error instanceof Error ? error.message : 'The file could not be read.';
      this.items = this.items.map((item) =>
        item.id === id
          ? {
              id: item.id,
              name: item.name,
              size: item.size,
              addedAt: item.addedAt,
              status: 'error',
              message,
            }
          : item,
      );
    }
  }

  private async loadFrame(frame: number, mip = this.previewMip): Promise<void> {
    const fileId = this.selectedId;
    const file = fileId ? this.files.get(fileId) : undefined;
    const item = this.selectedItem;
    if (!fileId || !file || !item) return;

    const token = this.previewToken;

    try {
      const image = await this.client.decodeMip(fileId, file, mip, frame);
      if (token !== this.previewToken || this.selectedId !== fileId) return;

      this.currentFrame = frame;
      this.previewImage = {
        mip,
        frame,
        width: image.width,
        height: image.height,
        rgba: image.rgba,
      };
      this.previewStatus = 'ready';
    } catch (error) {
      if (token !== this.previewToken || this.selectedId !== fileId) return;
      this.previewStatus = 'error';
      this.previewError =
        error instanceof Error ? error.message : 'The image could not be decoded.';
    }
  }
}
