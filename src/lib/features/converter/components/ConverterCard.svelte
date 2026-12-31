<script lang="ts">
import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileImage,
  LoaderCircle,
  RotateCcw,
  Settings2,
  X,
} from '@lucide/svelte';
import type { ConvertSettings } from '../../../images/types';
import { formatBytes } from '../../../utils/format-bytes';
import type { ConverterItem } from '../types';
import ConvertSettingsFields from './ConvertSettingsFields.svelte';

interface Props {
  item: ConverterItem;
  onSettingsChange: (id: string, patch: Partial<ConvertSettings>) => void;
  onReconvert: (id: string) => void;
  onCancel: (id: string) => void;
  onRemove: (id: string) => void;
  onDownload: (id: string) => void;
}

const { item, onSettingsChange, onReconvert, onCancel, onRemove, onDownload }: Props = $props();

let showSettings = $state(false);
const progressPercent = $derived(Math.round(item.progress * 100));
</script>

<article class="card {item.status === 'error' ? 'card--error' : ''}">
  <div class="card__previews">
    <figure class="preview">
      {#if item.sourcePreviewUrl}
        <img src={item.sourcePreviewUrl} alt={`Original preview for ${item.name}`}>
      {:else}
        <div class="preview__placeholder"><FileImage size={22} aria-hidden="true" /></div>
      {/if}
      <figcaption>Original</figcaption>
    </figure>

    <ArrowRight size={16} class="card__arrow" aria-hidden="true" />

    <figure class="preview preview--output">
      {#if item.outputPreviewUrl}
        <img src={item.outputPreviewUrl} alt={`Generated VTF preview for ${item.outputName}`}>
      {:else}
        <div class="preview__placeholder">
          {#if item.status === 'processing' || item.status === 'queued'}
            <LoaderCircle class="spin" size={22} aria-hidden="true" />
          {:else if item.status === 'error'}
            <AlertTriangle size={22} aria-hidden="true" />
          {:else}
            <FileImage size={22} aria-hidden="true" />
          {/if}
        </div>
      {/if}
      <figcaption>VTF preview</figcaption>
    </figure>
  </div>

  <div class="card__body">
    <div class="card__title-row">
      <h3 title={item.name}>{item.name}</h3>
      <button
        type="button"
        class="button icon-button icon-button--small"
        aria-label={`Remove ${item.name}`}
        title="Remove"
        onclick={() => onRemove(item.id)}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>

    <p class="card__output" title={item.outputName}>{item.outputName}</p>

    {#if item.info}
      <div class="card__meta">
        <span>{item.info.width}×{item.info.height}</span>
        <span>{item.info.formatName}</span>
        <span>{item.info.frameCount} frame{item.info.frameCount === 1 ? '' : 's'}</span>
        <span>{item.info.mipmapCount} mip{item.info.mipmapCount === 1 ? '' : 's'}</span>
        {#if item.outputSize !== null}
          <span>{formatBytes(item.outputSize)}</span>
        {/if}
      </div>
    {:else}
      <div class="card__meta">
        <span>{formatBytes(item.size)}</span>
        {#if item.status === 'queued'}
          <span>Queued</span>
        {/if}
      </div>
    {/if}

    {#if item.status === 'processing' || item.status === 'queued'}
      <div
        class="progress"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="progress__bar" style={`width: ${progressPercent}%`}></div>
      </div>
      <p class="card__status">
        {item.status === 'queued' ? 'Waiting for a worker…' : `Encoding · ${progressPercent}%`}
      </p>
    {/if}

    {#if item.status === 'canceled'}
      <p class="card__status card__status--muted">Canceled.</p>
    {/if}

    {#if item.error}
      <p class="card__error" role="alert">{item.error}</p>
    {/if}

    {#if item.warnings.length > 0}
      <ul class="card__warnings">
        {#each item.warnings as warning (warning)}
          <li>{warning}</li>
        {/each}
      </ul>
    {/if}

    <div class="card__actions">
      <button
        type="button"
        class="button icon-button icon-button--small {showSettings ? 'button--active' : ''}"
        aria-label={`Settings for ${item.name}`}
        title="Conversion settings"
        aria-expanded={showSettings}
        onclick={() => (showSettings = !showSettings)}
      >
        <Settings2 size={15} aria-hidden="true" />
      </button>

      {#if item.status === 'processing' || item.status === 'queued'}
        <button type="button" class="button" onclick={() => onCancel(item.id)}>Cancel</button>
      {:else}
        <button type="button" class="button" onclick={() => onReconvert(item.id)}>
          <RotateCcw size={14} aria-hidden="true" />
          Reconvert
        </button>
        <button
          type="button"
          class="button button--primary"
          disabled={item.status !== 'done'}
          onclick={() => onDownload(item.id)}
        >
          <Download size={14} aria-hidden="true" />
          Download
        </button>
      {/if}
    </div>

    {#if showSettings}
      <div class="card__settings">
        <ConvertSettingsFields
          settings={item.settings}
          compact
          autoResolution={item.sourceHasAlpha === null
            ? null
            : item.sourceHasAlpha
              ? 'DXT5'
              : 'DXT1'}
          onChange={(patch) => onSettingsChange(item.id, patch)}
        />
      </div>
    {/if}
  </div>
</article>

<style>
.card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}

.card--error {
  border-color: color-mix(in srgb, var(--danger) 45%, var(--border));
}

.card__previews {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3);
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
}

.preview {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin: 0;
}

.preview img {
  width: 100%;
  height: 88px;
  object-fit: contain;
  border-radius: var(--radius-sm);
  background: var(--checker-a);
}

.preview--output img {
  background-color: var(--checker-a);
  background-image: repeating-conic-gradient(var(--checker-b) 0% 25%, var(--checker-a) 0% 50%);
  background-size: 12px 12px;
}

.preview__placeholder {
  display: grid;
  width: 100%;
  height: 88px;
  place-items: center;
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--muted);
}

.preview figcaption {
  color: var(--muted);
  font-size: 10px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
}

.card__title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-2);
}

.card__title-row h3 {
  overflow: hidden;
  font-size: 13px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card__output {
  overflow: hidden;
  margin-top: -4px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px var(--space-2);
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 10px;
}

.progress {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--surface-3);
}

.progress__bar {
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 160ms ease;
}

.card__status {
  color: var(--muted);
  font-size: 12px;
}

.card__status--muted {
  color: var(--muted);
}

.card__error {
  color: var(--danger);
  font-size: 12px;
}

.card__warnings {
  display: grid;
  gap: 4px;
  margin: 0;
  padding-left: var(--space-4);
  color: var(--warning);
  font-size: 11px;
}

.card__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: auto;
  padding-top: var(--space-1);
}

.card__actions .button:last-child {
  margin-left: auto;
}

.button--active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

.card__settings {
  margin-top: var(--space-2);
  padding-top: var(--space-2);
  border-top: 1px solid var(--border);
}
</style>
