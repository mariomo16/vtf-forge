<script lang="ts">
import { FolderOpen, Images, Trash2 } from '@lucide/svelte';
import { pickFiles } from '../../../components/file-picker';
import type { ViewerStore } from '../viewer-state.svelte';

interface Props {
  viewer: ViewerStore;
}

const { viewer }: Props = $props();

async function addFiles(): Promise<void> {
  const files = await pickFiles({ accept: '.vtf', multiple: true });
  if (files.length > 0) viewer.addFiles(files);
}
</script>

<header class="header">
  <div class="header__brand">
    <span class="header__mark" aria-hidden="true">
      <Images size={19} strokeWidth={1.9} />
    </span>
    <div class="header__title">
      <h1>VTF Forge</h1>
      <p>Local VTF viewer</p>
    </div>
  </div>

  <div class="header__actions">
    <button type="button" class="button button--primary" onclick={addFiles}>
      <FolderOpen size={16} aria-hidden="true" />
      Add files
    </button>
    <button
      type="button"
      class="button button--danger"
      onclick={() => viewer.clear()}
      disabled={viewer.items.length === 0}
    >
      <Trash2 size={16} aria-hidden="true" />
      Clear all
    </button>
  </div>
</header>

<style>
.header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: 60px;
  padding: var(--space-3) clamp(var(--space-3), 3vw, var(--space-6));
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--surface) 94%, transparent);
}

.header__brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.header__mark {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--accent-border);
  border-radius: var(--radius);
  background: var(--accent-soft);
  color: var(--accent);
}

.header__title {
  min-width: 0;
}

.header__title h1 {
  font-size: 15px;
  font-weight: 720;
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.header__title p {
  overflow: hidden;
  color: var(--muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header__actions {
  display: flex;
  flex: 0 0 auto;
  gap: var(--space-2);
}

@media (max-width: 560px) {
  .header {
    align-items: stretch;
    flex-direction: column;
    gap: var(--space-2);
    padding-block: var(--space-2);
  }

  .header__actions {
    width: 100%;
  }

  .header__actions .button {
    flex: 1;
  }
}
</style>
