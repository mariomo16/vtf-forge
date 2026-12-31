<script lang="ts">
import { AlertTriangle, ChevronLeft, ChevronRight, LoaderCircle, X } from '@lucide/svelte';
import { formatBytes } from '../../../utils/format-bytes';
import type { ViewerStore } from '../viewer-state.svelte';
import ViewerCanvas from './ViewerCanvas.svelte';
import ViewerToolbar from './ViewerToolbar.svelte';

interface Props {
  viewer: ViewerStore;
}

const { viewer }: Props = $props();

let dialog = $state<HTMLDialogElement | null>(null);
let closeButton = $state<HTMLButtonElement | null>(null);

const item = $derived(viewer.selectedItem);
const navigationIndex = $derived(viewer.selectedNavigationIndex);
const readyCount = $derived(viewer.readyItems.length);
const hasPrevious = $derived(navigationIndex > 0);
const hasNext = $derived(navigationIndex >= 0 && navigationIndex < readyCount - 1);
const shapeNotice = $derived.by(() => {
  const info = item?.info;
  if (!info) return '';

  if (info.frameCount > 1) {
    const extraShape = info.isCubemap || info.depth > 1;
    return extraShape
      ? `Animated texture with ${info.frameCount} frames. Playback changes frames; the first face and slice are shown for cubemap or volume data.`
      : `Animated texture with ${info.frameCount} frames. Use play or the frame slider to inspect them.`;
  }

  return info.isCubemap || info.depth > 1
    ? 'This texture contains multiple faces or slices. Showing the first one.'
    : '';
});

$effect(() => {
  const element = dialog;
  if (!element) return;

  if (!element.open) element.showModal();
  closeButton?.focus();

  return () => {
    if (element.open) element.close();
  };
});

function handleClose(): void {
  viewer.close();
}

function handleBackdropClick(event: MouseEvent): void {
  if (event.target === dialog) viewer.close();
}

function handleKeyDown(event: KeyboardEvent): void {
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    target.closest('select, input, textarea, [contenteditable="true"]')
  ) {
    return;
  }

  const image = viewer.previewImage;
  if (event.shiftKey && image && event.key.startsWith('Arrow')) {
    const step = 72;
    event.preventDefault();

    if (event.key === 'ArrowLeft') viewer.viewport.panBy(-step, 0, image.width, image.height);
    if (event.key === 'ArrowRight') viewer.viewport.panBy(step, 0, image.width, image.height);
    if (event.key === 'ArrowUp') viewer.viewport.panBy(0, -step, image.width, image.height);
    if (event.key === 'ArrowDown') viewer.viewport.panBy(0, step, image.width, image.height);
    return;
  }

  if (event.key === 'ArrowLeft' && hasPrevious) {
    event.preventDefault();
    viewer.navigate(-1);
  } else if (event.key === 'ArrowRight' && hasNext) {
    event.preventDefault();
    viewer.navigate(1);
  }
}
</script>

<dialog
  bind:this={dialog}
  class="viewer-dialog"
  aria-labelledby="viewer-title"
  aria-describedby={shapeNotice ? 'viewer-shape-notice' : undefined}
  onclose={handleClose}
  onclick={handleBackdropClick}
  onkeydown={handleKeyDown}
>
  {#if item}
    <header class="modal-header">
      <div class="modal-header__title">
        <h2 id="viewer-title" title={item.name}>{item.name}</h2>
        <p class="modal-header__meta">
          {item.info.width}×{item.info.height}
          · {item.info.formatName}
          · {formatBytes(item.size)}
          · VTF {item.info.version.major}.{item.info.version.minor}
        </p>
        {#if shapeNotice}
          <p id="viewer-shape-notice" class="modal-header__notice">{shapeNotice}</p>
        {/if}
      </div>

      <div class="modal-header__nav">
        <button
          type="button"
          class="button icon-button"
          aria-label="Previous texture"
          title="Previous texture (Left arrow)"
          disabled={!hasPrevious}
          onclick={() => viewer.navigate(-1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <span class="modal-header__count" aria-live="polite">
          {navigationIndex + 1} / {readyCount}
        </span>
        <button
          type="button"
          class="button icon-button"
          aria-label="Next texture"
          title="Next texture (Right arrow)"
          disabled={!hasNext}
          onclick={() => viewer.navigate(1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <button
          bind:this={closeButton}
          type="button"
          class="button icon-button modal-header__close"
          aria-label="Close viewer"
          title="Close viewer (Escape)"
          onclick={() => viewer.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </header>

    <ViewerToolbar {viewer} />

    <div class="modal-body">
      <ViewerCanvas {viewer} />

      {#if viewer.previewStatus === 'loading' && viewer.previewImage}
        <div class="modal-body__badge" role="status">
          <LoaderCircle class="spin" size={15} aria-hidden="true" />
          Loading mip {viewer.previewMip}…
        </div>
      {/if}

      {#if viewer.previewStatus === 'loading' && !viewer.previewImage}
        <div class="modal-body__overlay" role="status">
          <LoaderCircle class="spin" size={28} aria-hidden="true" />
          <p>Decoding texture…</p>
        </div>
      {/if}

      {#if viewer.previewStatus === 'error'}
        <div class="modal-body__overlay modal-body__overlay--error" role="alert">
          <AlertTriangle size={28} aria-hidden="true" />
          <h3>This texture could not be decoded</h3>
          <p>{viewer.previewError}</p>
        </div>
      {/if}
    </div>
  {/if}
</dialog>

<style>
.viewer-dialog {
  width: min(1440px, 100vw);
  height: min(940px, 100dvh);
  max-width: 100vw;
  max-height: 100dvh;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--text);
}

.viewer-dialog[open] {
  display: flex;
  flex-direction: column;
}

.viewer-dialog::backdrop {
  background: var(--overlay);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.modal-header__title {
  min-width: 0;
}

.modal-header__title h2 {
  overflow: hidden;
  font-size: 15px;
  font-weight: 680;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.modal-header__meta {
  margin-top: 2px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 11px;
}

.modal-header__notice {
  margin-top: var(--space-1);
  color: var(--warning);
  font-size: 12px;
}

.modal-header__nav {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--space-1);
}

.modal-header__count {
  min-width: 52px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: center;
}

.modal-header__close {
  margin-left: var(--space-2);
}

.modal-body {
  position: relative;
  flex: 1;
  min-height: 0;
  background: var(--bg);
}

.modal-body__badge {
  position: absolute;
  top: var(--space-3);
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-3);
  border: 1px solid var(--border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  color: var(--muted);
  font-size: 12px;
  transform: translateX(-50%);
}

.modal-body__overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-5);
  background: var(--bg);
  color: var(--muted);
  text-align: center;
}

.modal-body__overlay h3 {
  color: var(--text);
  font-size: 16px;
}

.modal-body__overlay p {
  max-width: 52ch;
  font-size: 13px;
}

.modal-body__overlay--error {
  color: var(--danger);
}

@media (max-width: 720px) {
  .viewer-dialog {
    width: 100vw;
    height: 100dvh;
    border: 0;
    border-radius: 0;
  }

  .modal-header {
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
  }

  .modal-header__meta {
    font-size: 10px;
  }

  .modal-header__notice {
    font-size: 11px;
  }

  .modal-header__count {
    display: none;
  }

  .modal-header__close {
    margin-left: 0;
  }
}
</style>
