<script lang="ts">
import { Download, LoaderCircle, Maximize, Pause, Play, ZoomIn, ZoomOut } from '@lucide/svelte';
import type { ChannelMode } from '../types';
import type { ViewerStore } from '../viewer-state.svelte';

interface Props {
  viewer: ViewerStore;
}

const { viewer }: Props = $props();

const channels: ReadonlyArray<{ id: ChannelMode; label: string }> = [
  { id: 'rgba', label: 'RGBA' },
  { id: 'rgb', label: 'RGB' },
  { id: 'alpha', label: 'Alpha' },
];

const frameCount = $derived(viewer.selectedItem?.info.frameCount ?? 1);

const zoomPercent = $derived(
  viewer.previewImage
    ? Math.round(
        viewer.viewport.getTransform(viewer.previewImage.width, viewer.previewImage.height).scale *
          100,
      )
    : 100,
);

function zoomBy(factor: number): void {
  const image = viewer.previewImage;
  if (image) viewer.viewport.zoomBy(factor, image.width, image.height);
}

function showActual(): void {
  const image = viewer.previewImage;
  if (image) viewer.viewport.showActual(image.width, image.height);
}

function fit(): void {
  viewer.viewport.mode = 'fit';
}
</script>

<div class="toolbar" role="toolbar" aria-label="Preview controls">
  <label class="toolbar__group toolbar__mip">
    <span class="toolbar__label">Mip</span>
    <select
      class="select"
      value={viewer.previewMip}
      disabled={!viewer.selectedItem || viewer.previewStatus === 'loading'}
      onchange={(event) => viewer.selectMip(Number(event.currentTarget.value))}
    >
      {#each viewer.selectedItem?.info.mipLevels ?? [] as mip (mip.level)}
        <option value={mip.level}>{mip.level} · {mip.width}×{mip.height}</option>
      {/each}
    </select>
  </label>

  {#if frameCount > 1}
    <div class="toolbar__group toolbar__animation">
      <button
        type="button"
        class="button icon-button"
        aria-label={viewer.isPlaying ? 'Pause animation' : 'Play animation'}
        title={viewer.isPlaying ? 'Pause animation' : 'Play animation'}
        onclick={() => viewer.togglePlayback()}
      >
        {#if viewer.isPlaying}
          <Pause size={16} aria-hidden="true" />
        {:else}
          <Play size={16} aria-hidden="true" />
        {/if}
      </button>
      <input
        class="toolbar__frame-range"
        type="range"
        min="0"
        max={frameCount - 1}
        step="1"
        value={viewer.currentFrame}
        aria-label="Animation frame"
        onpointerdown={() => viewer.pausePlayback()}
        onchange={(event) => viewer.selectFrame(Number(event.currentTarget.value))}
      >
      <span class="toolbar__frame-count" aria-live="off">
        {viewer.currentFrame + 1}/{frameCount}
      </span>
    </div>
  {/if}

  <fieldset class="toolbar__group">
    <legend class="visually-hidden">Color channels</legend>
    {#each channels as channel (channel.id)}
      <button
        type="button"
        class="button toolbar__channel {viewer.channel === channel.id
          ? 'toolbar__channel--active'
          : ''}"
        aria-pressed={viewer.channel === channel.id}
        onclick={() => viewer.setChannel(channel.id)}
      >
        {channel.label}
      </button>
    {/each}
  </fieldset>

  <fieldset class="toolbar__group toolbar__zoom">
    <legend class="visually-hidden">Zoom controls</legend>
    <button
      type="button"
      class="button icon-button"
      aria-label="Zoom out"
      title="Zoom out"
      disabled={!viewer.previewImage}
      onclick={() => zoomBy(1 / 1.2)}
    >
      <ZoomOut size={16} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="button toolbar__zoom-value"
      aria-label="Set zoom to 100 percent"
      title="Set zoom to 100%"
      disabled={!viewer.previewImage}
      onclick={showActual}
    >
      {zoomPercent}%
    </button>
    <button
      type="button"
      class="button icon-button"
      aria-label="Zoom in"
      title="Zoom in"
      disabled={!viewer.previewImage}
      onclick={() => zoomBy(1.2)}
    >
      <ZoomIn size={16} aria-hidden="true" />
    </button>
    <button type="button" class="button" disabled={!viewer.previewImage} onclick={fit}>
      <Maximize size={15} aria-hidden="true" />
      Fit
    </button>
  </fieldset>

  <div class="toolbar__spacer"></div>

  <button
    type="button"
    class="button button--primary toolbar__download"
    disabled={viewer.previewStatus !== 'ready' || viewer.downloadState === 'working'}
    onclick={() => void viewer.downloadCurrentPng()}
  >
    {#if viewer.downloadState === 'working'}
      <LoaderCircle class="spin" size={16} aria-hidden="true" />
      Saving…
    {:else}
      <Download size={16} aria-hidden="true" />
      Download PNG
    {/if}
  </button>
</div>

<style>
.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.toolbar__group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.toolbar__mip {
  gap: var(--space-2);
}

.toolbar__label {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.toolbar__animation {
  gap: var(--space-2);
}

.toolbar__frame-range {
  width: 112px;
  accent-color: var(--accent);
  cursor: pointer;
}

.toolbar__frame-count {
  min-width: 42px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: center;
}

.toolbar__channel {
  min-height: 30px;
  padding-inline: var(--space-3);
  font-family: var(--font-mono);
  font-size: 12px;
}

.toolbar__channel--active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

.toolbar__zoom {
  gap: 2px;
}

.toolbar__zoom-value {
  min-width: 64px;
  min-height: 30px;
  padding-inline: var(--space-2);
  font-family: var(--font-mono);
  font-size: 12px;
}

.toolbar__spacer {
  flex: 1;
}

.toolbar__download {
  min-height: 32px;
}

@media (max-width: 760px) {
  .toolbar {
    gap: var(--space-2);
    padding: var(--space-2);
  }

  .toolbar__spacer {
    display: none;
  }

  .toolbar__download {
    order: -1;
    width: 100%;
  }

  .toolbar__mip {
    flex: 1 1 180px;
  }

  .toolbar__mip .select {
    flex: 1;
  }

  .toolbar__animation {
    flex: 1 1 220px;
  }

  .toolbar__frame-range {
    flex: 1;
    width: auto;
    min-width: 80px;
  }

  .toolbar__zoom {
    margin-left: auto;
  }
}
</style>
