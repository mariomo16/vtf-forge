<script lang="ts">
import DropZone from '../../components/DropZone.svelte';
import EmptyGallery from './components/EmptyGallery.svelte';
import GalleryGrid from './components/GalleryGrid.svelte';
import ViewerHeader from './components/ViewerHeader.svelte';
import ViewerModal from './components/ViewerModal.svelte';
import { ViewerStore } from './viewer-state.svelte';

interface Props {
  active?: boolean;
}

const { active = true }: Props = $props();
const viewer = new ViewerStore();

$effect(() => {
  return () => viewer.dispose();
});
</script>

<div class="app-shell">
  <ViewerHeader {viewer} />

  <main class="app-main">
    {#if viewer.items.length === 0}
      <EmptyGallery {viewer} />
    {:else}
      <GalleryGrid {viewer} />
    {/if}
  </main>

  <DropZone enabled={active} onFiles={(files) => viewer.addFiles(files)} />

  {#if viewer.selectedItem}
    <ViewerModal {viewer} />
  {/if}
</div>

<style>
.app-shell {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  background: var(--bg);
}

.app-main {
  width: 100%;
  max-width: 1680px;
  flex: 1;
  margin: 0 auto;
  padding: clamp(var(--space-3), 2.4vw, var(--space-6));
}
</style>
