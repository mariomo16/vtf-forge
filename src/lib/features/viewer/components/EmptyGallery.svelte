<script lang="ts">
import { FileImage, FolderOpen } from '@lucide/svelte';
import { pickFiles } from '../../../components/file-picker';
import type { ViewerStore } from '../viewer-state.svelte';

interface Props {
  viewer: ViewerStore;
}

const { viewer }: Props = $props();

async function chooseFiles(): Promise<void> {
  const files = await pickFiles({ accept: '.vtf', multiple: true });
  if (files.length > 0) viewer.addFiles(files);
}
</script>

<section class="empty" aria-labelledby="empty-title">
  <div class="empty__panel">
    <div class="empty__icon" aria-hidden="true">
      <FileImage size={34} strokeWidth={1.6} />
    </div>
    <h2 id="empty-title">Open VTF textures</h2>
    <p class="empty__copy">
      Drag one or more <code>.vtf</code> files anywhere, or choose files from this device.
      Everything is decoded locally and nothing is uploaded.
    </p>
    <button type="button" class="button button--primary" onclick={chooseFiles}>
      <FolderOpen size={16} aria-hidden="true" />
      Choose VTF files
    </button>
    <p class="empty__formats">VTF 7.0–7.5 · DXT1, DXT3, DXT5 · RGBA, BGRA, RGB, BGR</p>
  </div>
</section>

<style>
.empty {
  display: grid;
  place-items: center;
  min-height: min(68vh, 720px);
  padding: var(--space-5) 0;
}

.empty__panel {
  display: flex;
  max-width: 560px;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-6) var(--space-5);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-lg);
  background: var(--surface);
  text-align: center;
}

.empty__icon {
  display: grid;
  width: 64px;
  height: 64px;
  place-items: center;
  border: 1px solid var(--accent-border);
  border-radius: var(--radius-lg);
  background: var(--accent-soft);
  color: var(--accent);
}

.empty h2 {
  font-size: 22px;
  font-weight: 680;
  letter-spacing: -0.02em;
}

.empty__copy {
  max-width: 44ch;
  color: var(--muted);
}

.empty__copy code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 0.92em;
}

.empty__formats {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 11px;
}

@media (max-width: 520px) {
  .empty__panel {
    padding: var(--space-5) var(--space-4);
  }

  .empty h2 {
    font-size: 19px;
  }
}
</style>
