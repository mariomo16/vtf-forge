<script lang="ts">
import { Upload } from '@lucide/svelte';

interface Props {
  onFiles: (files: File[]) => void;
  enabled?: boolean;
  title?: string;
}

const { onFiles, enabled = true, title = 'Drop VTF files to add them' }: Props = $props();

let dragging = $state(false);
let dragDepth = 0;

function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

function handleDragEnter(event: DragEvent): void {
  if (!enabled || !hasFiles(event)) return;
  event.preventDefault();
  dragDepth += 1;
  dragging = true;
}

function handleDragOver(event: DragEvent): void {
  if (!enabled || !hasFiles(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
}

function handleDragLeave(event: DragEvent): void {
  if (!enabled || !hasFiles(event)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dragging = false;
}

function handleDrop(event: DragEvent): void {
  if (!enabled || !hasFiles(event)) return;
  event.preventDefault();
  dragDepth = 0;
  dragging = false;
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (files.length > 0) onFiles(files);
}

$effect(() => {
  window.addEventListener('dragenter', handleDragEnter);
  window.addEventListener('dragover', handleDragOver);
  window.addEventListener('dragleave', handleDragLeave);
  window.addEventListener('drop', handleDrop);

  return () => {
    window.removeEventListener('dragenter', handleDragEnter);
    window.removeEventListener('dragover', handleDragOver);
    window.removeEventListener('dragleave', handleDragLeave);
    window.removeEventListener('drop', handleDrop);
  };
});
</script>

{#if dragging && enabled}
  <div class="drop-overlay" role="status" aria-live="polite">
    <div class="drop-overlay__panel">
      <Upload size={30} strokeWidth={1.8} aria-hidden="true" />
      <p>{title}</p>
    </div>
  </div>
{/if}

<style>
.drop-overlay {
  position: fixed;
  inset: var(--space-3);
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: var(--space-5);
  border: 2px dashed var(--accent);
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--accent-soft) 88%, transparent);
  pointer-events: none;
}

.drop-overlay__panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  color: var(--accent);
  font-size: 18px;
  font-weight: 650;
  text-align: center;
}

@media (max-width: 640px) {
  .drop-overlay {
    inset: var(--space-2);
    padding: var(--space-4);
  }

  .drop-overlay__panel {
    font-size: 16px;
  }
}
</style>
