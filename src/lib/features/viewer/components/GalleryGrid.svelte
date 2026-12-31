<script lang="ts">
import type { ViewerStore } from '../viewer-state.svelte';
import GalleryCard from './GalleryCard.svelte';

interface Props {
  viewer: ViewerStore;
}

const { viewer }: Props = $props();

const PAGE_SIZE = 96;
let visibleCount = $state(PAGE_SIZE);
let sentinel = $state<HTMLDivElement | null>(null);

const visibleItems = $derived(viewer.items.slice(0, visibleCount));
const hiddenCount = $derived(Math.max(0, viewer.items.length - visibleItems.length));
const readyCount = $derived(viewer.items.filter((item) => item.status === 'ready').length);
const errorCount = $derived(viewer.items.filter((item) => item.status === 'error').length);
const pendingCount = $derived(
  viewer.items.filter((item) => item.status === 'queued' || item.status === 'loading').length,
);

function showMore(): void {
  visibleCount += PAGE_SIZE;
}

$effect(() => {
  const element = sentinel;
  if (!element || hiddenCount === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0]?.isIntersecting) visibleCount += PAGE_SIZE;
    },
    { rootMargin: '720px 0px' },
  );
  observer.observe(element);

  return () => observer.disconnect();
});
</script>

<section class="gallery" aria-label="Loaded VTF files">
  <div class="gallery__summary" aria-live="polite">
    <span><strong>{viewer.items.length}</strong> files</span>
    <span><strong>{readyCount}</strong> ready</span>
    {#if pendingCount > 0}
      <span><strong>{pendingCount}</strong> processing</span>
    {/if}
    {#if errorCount > 0}
      <span class="gallery__errors"><strong>{errorCount}</strong> errors</span>
    {/if}
  </div>

  <div class="gallery__grid">
    {#each visibleItems as item (item.id)}
      <GalleryCard {item} onOpen={(id) => viewer.open(id)} onRemove={(id) => viewer.remove(id)} />
    {/each}
  </div>

  {#if hiddenCount > 0}
    <div class="gallery__more">
      <button type="button" class="button" onclick={showMore}>
        Show {Math.min(PAGE_SIZE, hiddenCount)} more ({hiddenCount} hidden)
      </button>
    </div>
    <div bind:this={sentinel} class="gallery__sentinel" aria-hidden="true"></div>
  {/if}
</section>

<style>
.gallery {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.gallery__summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
  color: var(--muted);
  font-size: 12px;
}

.gallery__summary strong {
  color: var(--text);
  font-weight: 650;
}

.gallery__errors {
  color: var(--danger);
}

.gallery__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(172px, 1fr));
  gap: var(--space-3);
}

.gallery__more {
  display: flex;
  justify-content: center;
  padding: var(--space-2) 0 var(--space-4);
}

.gallery__sentinel {
  height: 1px;
}

@media (max-width: 520px) {
  .gallery__grid {
    grid-template-columns: repeat(auto-fill, minmax(142px, 1fr));
    gap: var(--space-2);
  }
}
</style>
