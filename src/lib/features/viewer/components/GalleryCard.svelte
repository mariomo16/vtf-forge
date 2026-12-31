<script lang="ts">
import { AlertTriangle, Clock, LoaderCircle, X } from '@lucide/svelte';
import { formatBytes } from '../../../utils/format-bytes';
import type { ViewerItem } from '../types';
import ThumbnailImage from './ThumbnailImage.svelte';

interface Props {
  item: ViewerItem;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
}

const { item, onOpen, onRemove }: Props = $props();
</script>

{#if item.status === 'ready'}
  <article class="card">
    <div class="card__media checkerboard">
      <ThumbnailImage blob={item.thumbnail} alt="" />
    </div>
    <div class="card__body">
      <h3 title={item.name}>{item.name}</h3>
      <div class="card__meta">
        <span>{item.info.width}×{item.info.height}</span>
        <span>{item.info.formatName}</span>
      </div>
      <div class="card__meta card__meta--muted">
        <span>{formatBytes(item.size)}</span>
        <span>{item.info.mipmapCount} mip{item.info.mipmapCount === 1 ? '' : 's'}</span>
      </div>
    </div>
    <button
      type="button"
      class="icon-button icon-button--small card__remove"
      aria-label={`Remove ${item.name}`}
      title="Remove file"
      onclick={() => onRemove(item.id)}
    >
      <X size={15} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="card__open-overlay"
      aria-label={`Open ${item.name}`}
      onclick={() => onOpen(item.id)}
    ></button>
  </article>
{:else if item.status === 'error'}
  <article class="card card--error">
    <div class="card__media card__media--error">
      <AlertTriangle size={24} strokeWidth={1.8} aria-hidden="true" />
    </div>
    <div class="card__body">
      <h3 title={item.name}>{item.name}</h3>
      <p class="card__error" title={item.message}>{item.message}</p>
      <div class="card__meta card__meta--muted">
        <span>{formatBytes(item.size)}</span>
      </div>
    </div>
    <button
      type="button"
      class="icon-button icon-button--small card__remove"
      aria-label={`Remove ${item.name}`}
      title="Remove file"
      onclick={() => onRemove(item.id)}
    >
      <X size={15} aria-hidden="true" />
    </button>
  </article>
{:else}
  <article class="card" aria-busy={item.status === 'loading'}>
    <div class="card__media card__media--pending">
      {#if item.status === 'loading'}
        <LoaderCircle class="spin" size={24} strokeWidth={1.8} aria-hidden="true" />
      {:else}
        <Clock size={24} strokeWidth={1.8} aria-hidden="true" />
      {/if}
    </div>
    <div class="card__body">
      <h3 title={item.name}>{item.name}</h3>
      <p class="card__pending">{item.status === 'loading' ? 'Reading texture…' : 'Queued…'}</p>
      <div class="card__meta card__meta--muted">
        <span>{formatBytes(item.size)}</span>
      </div>
    </div>
    <button
      type="button"
      class="icon-button icon-button--small card__remove"
      aria-label={`Remove ${item.name}`}
      title="Remove file"
      onclick={() => onRemove(item.id)}
    >
      <X size={15} aria-hidden="true" />
    </button>
  </article>
{/if}

<style>
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}

.card:hover {
  border-color: var(--border-strong);
}

.card__open-overlay {
  position: absolute;
  inset: 0;
  z-index: 1;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: transparent;
  cursor: pointer;
}

.card__open-overlay:focus-visible {
  outline-offset: -3px;
}

.card__media {
  aspect-ratio: 16 / 10;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-bottom: 1px solid var(--border);
}

.card__media :global(img) {
  padding: var(--space-2);
}

.card__media--pending,
.card__media--error {
  background: var(--surface-2);
  color: var(--muted);
}

.card--error .card__media--error {
  color: var(--danger);
  background: var(--danger-soft);
}

.card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  padding: var(--space-3);
}

.card h3 {
  overflow: hidden;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 11px;
}

.card__meta span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card__meta--muted {
  color: var(--muted);
}

.card__error,
.card__pending {
  display: -webkit-box;
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  line-clamp: 2;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card__error {
  color: var(--danger);
}

.card__remove {
  position: absolute;
  top: var(--space-2);
  right: var(--space-2);
  z-index: 2;
  background: color-mix(in srgb, var(--surface) 88%, transparent);
  border-color: var(--border);
  opacity: 0;
}

.card__remove:focus-visible {
  opacity: 1;
}

.card:hover .card__remove,
.card:focus-within .card__remove {
  opacity: 1;
}

@media (hover: none) {
  .card__remove {
    opacity: 1;
  }
}
</style>
