<script lang="ts">
import type { ViewerStore } from '../viewer-state.svelte';

interface Props {
  viewer: ViewerStore;
}

const { viewer }: Props = $props();

let stage = $state<HTMLDivElement | null>(null);
let canvas = $state<HTMLCanvasElement | null>(null);
let dragging = $state(false);

let activePointerId: number | null = null;
let dragStartX = 0;
let dragStartY = 0;
let dragOriginX = 0;
let dragOriginY = 0;
let dragStartScale = 1;

const contentStyle = $derived.by(() => {
  const image = viewer.previewImage;
  if (!image) return '';
  const transform = viewer.viewport.getTransform(image.width, image.height);
  return [
    `width: ${image.width}px`,
    `height: ${image.height}px`,
    `transform: translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
  ].join('; ');
});

const showCheckerboard = $derived.by(() => {
  const image = viewer.previewImage;
  if (!image || viewer.channel !== 'rgba') return false;

  for (let index = 3; index < image.rgba.length; index += 4) {
    if (image.rgba[index] !== 255) return true;
  }
  return false;
});

$effect(() => {
  const element = stage;
  if (!element) return;

  const updateSize = (): void => {
    viewer.viewport.setStageSize(element.clientWidth, element.clientHeight);
  };

  updateSize();
  const observer = new ResizeObserver(updateSize);
  observer.observe(element);
  return () => observer.disconnect();
});

$effect(() => {
  const image = viewer.previewImage;
  const channel = viewer.channel;
  const element = canvas;
  if (!image || !element) return;

  element.width = image.width;
  element.height = image.height;
  const context = element.getContext('2d');
  if (!context) return;

  if (channel === 'rgba') {
    const pixels = new Uint8ClampedArray(
      image.rgba.buffer,
      image.rgba.byteOffset,
      image.rgba.length,
    );
    context.putImageData(new ImageData(pixels, image.width, image.height), 0, 0);
    return;
  }

  const pixels = new Uint8ClampedArray(image.rgba.length);
  const source = image.rgba;

  if (channel === 'rgb') {
    for (let index = 0; index < source.length; index += 4) {
      pixels[index] = source[index];
      pixels[index + 1] = source[index + 1];
      pixels[index + 2] = source[index + 2];
      pixels[index + 3] = 255;
    }
  } else {
    for (let index = 0; index < source.length; index += 4) {
      const alpha = source[index + 3];
      pixels[index] = alpha;
      pixels[index + 1] = alpha;
      pixels[index + 2] = alpha;
      pixels[index + 3] = 255;
    }
  }

  context.putImageData(new ImageData(pixels, image.width, image.height), 0, 0);
});

$effect(() => {
  const element = stage;
  if (!element) return;

  const handleWheel = (event: WheelEvent): void => {
    const image = viewer.previewImage;
    if (!image) return;

    event.preventDefault();
    const rect = element.getBoundingClientRect();
    const centerX = event.clientX - rect.left;
    const centerY = event.clientY - rect.top;
    const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.012 : 0.0016));
    viewer.viewport.zoomAt(factor, centerX, centerY, image.width, image.height);
  };

  element.addEventListener('wheel', handleWheel, { passive: false });
  return () => element.removeEventListener('wheel', handleWheel);
});

function handlePointerDown(event: PointerEvent): void {
  const image = viewer.previewImage;
  if (!image || event.button !== 0 || !stage) return;

  const transform = viewer.viewport.getTransform(image.width, image.height);
  activePointerId = event.pointerId;
  dragStartX = event.clientX;
  dragStartY = event.clientY;
  dragOriginX = transform.x;
  dragOriginY = transform.y;
  dragStartScale = transform.scale;
  dragging = true;
  stage.setPointerCapture(event.pointerId);
}

function handlePointerMove(event: PointerEvent): void {
  const image = viewer.previewImage;
  if (!image || !dragging || event.pointerId !== activePointerId) return;

  viewer.viewport.mode = 'free';
  viewer.viewport.scale = dragStartScale;
  viewer.viewport.x = dragOriginX + event.clientX - dragStartX;
  viewer.viewport.y = dragOriginY + event.clientY - dragStartY;
  viewer.viewport.clampPosition(image.width, image.height);
}

function endPointerDrag(event: PointerEvent): void {
  if (event.pointerId !== activePointerId) return;
  dragging = false;
  activePointerId = null;
  if (stage?.hasPointerCapture(event.pointerId)) {
    stage.releasePointerCapture(event.pointerId);
  }
}

function handleDoubleClick(): void {
  const image = viewer.previewImage;
  if (!image) return;

  if (viewer.viewport.mode === 'fit') {
    viewer.viewport.showActual(image.width, image.height);
  } else {
    viewer.viewport.mode = 'fit';
  }
}
</script>

<div
  class={dragging ? 'stage stage--dragging' : 'stage'}
  bind:this={stage}
  onpointerdown={handlePointerDown}
  onpointermove={handlePointerMove}
  onpointerup={endPointerDrag}
  onpointercancel={endPointerDrag}
  ondblclick={handleDoubleClick}
  role="application"
  aria-label="Interactive texture preview. Use the zoom controls and Shift plus arrow keys to pan."
>
  {#if viewer.previewImage}
    <div
      class={showCheckerboard ? 'stage__content checkerboard' : 'stage__content'}
      style={contentStyle}
    >
      <canvas bind:this={canvas} aria-hidden="true"></canvas>
    </div>
  {/if}
</div>

<style>
.stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--bg);
  touch-action: none;
  cursor: grab;
}

.stage--dragging {
  cursor: grabbing;
}

.stage__content {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
  box-shadow: 0 0 0 1px var(--border);
  will-change: transform;
}

.stage__content canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: auto;
}
</style>
