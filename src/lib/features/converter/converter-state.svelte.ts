import { rgbaToPngBlob } from '../../images/png';
import type { ConversionStage, ConvertSettings } from '../../images/types';
import { createId } from '../../utils/create-id';
import { ConversionWorkerClient } from '../../workers/conversion-client';
import { WorkerCanceledError } from '../../workers/worker-pool';
import type { ConverterItem } from './types';

const SUPPORTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.bmp', '.webp', '.gif', '.tga'];

export const defaultConvertSettings: ConvertSettings = {
  format: 'auto',
  sizeMode: 'nearest',
  width: 256,
  height: 256,
  fit: 'pad',
  generateMipmaps: true,
};

function replaceExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '') || 'texture';
}

function downloadBuffer(buffer: ArrayBuffer, fileName: string): void {
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/octet-stream' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export class ConverterStore {
  items = $state.raw<ConverterItem[]>([]);
  globalSettings = $state<ConvertSettings>({ ...defaultConvertSettings });

  private readonly client = new ConversionWorkerClient();
  private readonly outputs = new Map<string, ArrayBuffer>();

  addFiles(fileList: File[] | FileList): void {
    const newItems: ConverterItem[] = [];

    for (const file of Array.from(fileList)) {
      const id = createId();
      const baseName = replaceExtension(file.name);
      const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      const supported = SUPPORTED_EXTENSIONS.includes(extension);

      newItems.push({
        id,
        file,
        name: file.name,
        outputName: `${baseName}.vtf`,
        size: file.size,
        status: supported ? 'queued' : 'error',
        progress: 0,
        stage: '',
        settings: { ...this.globalSettings },
        sourcePreviewUrl: null,
        outputPreviewUrl: null,
        outputSize: null,
        info: null,
        sourceHasAlpha: null,
        warnings: [],
        error: supported ? null : 'Unsupported image format. Use PNG, JPG, BMP, WebP, GIF or TGA.',
      });
    }

    if (newItems.length === 0) return;
    this.items = [...this.items, ...newItems];

    for (const item of newItems) {
      if (item.status === 'queued') void this.convert(item.id);
    }
  }

  updateGlobalSettings(patch: Partial<ConvertSettings>): void {
    this.globalSettings = { ...this.globalSettings, ...patch };
  }

  updateItemSettings(id: string, patch: Partial<ConvertSettings>): void {
    this.items = this.items.map((item) =>
      item.id === id ? { ...item, settings: { ...item.settings, ...patch } } : item,
    );
  }

  applyGlobalSettingsToAll(): void {
    this.items = this.items.map((item) => ({
      ...item,
      settings: { ...this.globalSettings },
    }));
  }

  async convert(id: string): Promise<void> {
    const item = this.items.find((candidate) => candidate.id === id);
    if (!item) return;

    this.patchItem(id, {
      status: 'processing',
      progress: 0,
      stage: 'decode',
      error: null,
    });

    try {
      const result = await this.client.convert(
        id,
        item.file,
        item.settings,
        (stage: ConversionStage, progress: number) => {
          this.patchItem(id, { stage, progress });
        },
      );

      const sourcePreviewUrl = URL.createObjectURL(await rgbaToPngBlob(result.sourcePreview));
      const outputPreviewUrl = URL.createObjectURL(await rgbaToPngBlob(result.preview));
      this.revokeItemUrls(this.items.find((candidate) => candidate.id === id));
      this.outputs.set(id, result.vtf);

      this.patchItem(id, {
        status: 'done',
        progress: 1,
        stage: 'preview',
        sourcePreviewUrl,
        outputPreviewUrl,
        outputSize: result.vtf.byteLength,
        info: result.info,
        sourceHasAlpha: result.sourceHasAlpha,
        warnings: result.warnings,
        error: null,
      });
    } catch (error) {
      if (error instanceof WorkerCanceledError) {
        this.patchItem(id, { status: 'canceled', progress: 0, stage: '' });
        return;
      }

      this.patchItem(id, {
        status: 'error',
        progress: 0,
        stage: '',
        error: error instanceof Error ? error.message : 'The image could not be converted.',
      });
    }
  }

  cancel(id: string): void {
    this.client.cancel(id);
    this.patchItem(id, { status: 'canceled', progress: 0, stage: '' });
  }

  reconvert(id: string): void {
    void this.convert(id);
  }

  remove(id: string): void {
    const item = this.items.find((candidate) => candidate.id === id);
    this.client.cancel(id);
    if (item) this.revokeItemUrls(item);
    this.outputs.delete(id);
    this.items = this.items.filter((candidate) => candidate.id !== id);
  }

  clear(): void {
    for (const item of this.items) {
      this.client.cancel(item.id);
      this.revokeItemUrls(item);
    }
    this.outputs.clear();
    this.items = [];
  }

  download(id: string): void {
    const item = this.items.find((candidate) => candidate.id === id);
    const buffer = this.outputs.get(id);
    if (!item || !buffer) return;
    downloadBuffer(buffer, item.outputName);
  }

  async downloadAll(): Promise<void> {
    const completed = this.items.filter(
      (item) => item.status === 'done' && this.outputs.has(item.id),
    );
    for (const item of completed) {
      this.download(item.id);
      await new Promise((resolve) => window.setTimeout(resolve, 350));
    }
  }

  dispose(): void {
    for (const item of this.items) this.revokeItemUrls(item);
    this.outputs.clear();
    this.client.dispose();
  }

  private patchItem(id: string, patch: Partial<ConverterItem>): void {
    this.items = this.items.map((item) => (item.id === id ? { ...item, ...patch } : item));
  }

  private revokeItemUrls(item: ConverterItem | undefined): void {
    if (!item) return;
    if (item.sourcePreviewUrl) URL.revokeObjectURL(item.sourcePreviewUrl);
    if (item.outputPreviewUrl) URL.revokeObjectURL(item.outputPreviewUrl);
  }
}
