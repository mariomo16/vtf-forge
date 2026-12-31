<script lang="ts">
import { CheckCheck, Download, FolderOpen, ImagePlus, Trash2 } from '@lucide/svelte';
import DropZone from '../../components/DropZone.svelte';
import { pickFiles } from '../../components/file-picker';
import ConverterCard from './components/ConverterCard.svelte';
import ConvertSettingsFields from './components/ConvertSettingsFields.svelte';
import { ConverterStore } from './converter-state.svelte';

interface Props {
  active?: boolean;
}

const { active = true }: Props = $props();
const converter = new ConverterStore();

$effect(() => {
  return () => converter.dispose();
});

async function addImages(): Promise<void> {
  const files = await pickFiles({
    accept: '.png,.jpg,.jpeg,.bmp,.webp,.gif,.tga',
    multiple: true,
  });
  if (files.length > 0) converter.addFiles(files);
}
</script>

<div class="app-shell">
  <header class="header">
    <div class="header__brand">
      <span class="header__mark" aria-hidden="true">
        <ImagePlus size={19} strokeWidth={1.9} />
      </span>
      <div class="header__title">
        <h1>Image to VTF</h1>
        <p>PNG, JPG, BMP, WebP, GIF and TGA · processed locally</p>
      </div>
    </div>

    <div class="header__actions">
      <button type="button" class="button button--primary" onclick={addImages}>
        <FolderOpen size={16} aria-hidden="true" />
        Add images
      </button>
      <button
        type="button"
        class="button"
        onclick={() => void converter.downloadAll()}
        disabled={!converter.items.some((item) => item.status === 'done')}
      >
        <Download size={16} aria-hidden="true" />
        Download all
      </button>
      <button
        type="button"
        class="button button--danger"
        onclick={() => converter.clear()}
        disabled={converter.items.length === 0}
      >
        <Trash2 size={16} aria-hidden="true" />
        Clear
      </button>
    </div>
  </header>

  <main class="app-main">
    <section class="defaults" aria-label="Default conversion settings">
      <ConvertSettingsFields
        settings={converter.globalSettings}
        onChange={(patch) => converter.updateGlobalSettings(patch)}
      />
      <button
        type="button"
        class="button defaults__apply"
        onclick={() => converter.applyGlobalSettingsToAll()}
      >
        <CheckCheck size={15} aria-hidden="true" />
        Apply to all
      </button>
    </section>

    {#if converter.items.length === 0}
      <section class="empty">
        <div class="empty__panel">
          <div class="empty__icon" aria-hidden="true">
            <ImagePlus size={34} strokeWidth={1.6} />
          </div>
          <h2>Convert images to VTF</h2>
          <p>
            Drop one or more images here, or choose files. Animated GIFs become animated VTFs;
            animated WebP uses its first frame.
          </p>
          <button type="button" class="button button--primary" onclick={addImages}>
            <FolderOpen size={16} aria-hidden="true" />
            Choose images
          </button>
          <p class="empty__formats">PNG · JPG · JPEG · BMP · WebP · GIF · TGA</p>
        </div>
      </section>
    {:else}
      <section class="grid" aria-label="Images to convert">
        {#each converter.items as item (item.id)}
          <ConverterCard
            {item}
            onSettingsChange={(id, patch) => converter.updateItemSettings(id, patch)}
            onReconvert={(id) => converter.reconvert(id)}
            onCancel={(id) => converter.cancel(id)}
            onRemove={(id) => converter.remove(id)}
            onDownload={(id) => converter.download(id)}
          />
        {/each}
      </section>
    {/if}
  </main>

  <DropZone
    enabled={active}
    title="Drop images to convert to VTF"
    onFiles={(files) => converter.addFiles(files)}
  />
</div>

<style>
.app-shell {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  background: var(--bg);
}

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

.app-main {
  width: 100%;
  max-width: 1680px;
  flex: 1;
  margin: 0 auto;
  padding: clamp(var(--space-3), 2.4vw, var(--space-6));
}

.defaults {
  display: flex;
  align-items: end;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
  padding: var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}

.defaults :global(.fields) {
  flex: 1;
}

.defaults__apply {
  flex: 0 0 auto;
  min-height: 30px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--space-3);
}

.empty {
  display: grid;
  min-height: min(62vh, 680px);
  place-items: center;
}

.empty__panel {
  display: flex;
  max-width: 580px;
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

.empty p {
  max-width: 52ch;
  color: var(--muted);
}

.empty__formats {
  font-family: var(--font-mono);
  font-size: 11px;
}

@media (max-width: 860px) {
  .defaults {
    flex-direction: column;
    align-items: stretch;
  }

  .defaults__apply {
    width: 100%;
  }
}

@media (max-width: 680px) {
  .header {
    align-items: stretch;
    flex-direction: column;
    gap: var(--space-2);
  }

  .header__actions {
    width: 100%;
  }

  .header__actions .button {
    flex: 1;
  }

  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
