<script lang="ts">
import { powerOfTwoSizes } from '../../../images/transform';
import type { ConvertSettings, FitMode, OutputFormatChoice, SizeMode } from '../../../images/types';

interface Props {
  settings: ConvertSettings;
  onChange: (patch: Partial<ConvertSettings>) => void;
  compact?: boolean;
  autoResolution?: 'DXT1' | 'DXT5' | null;
}

const { settings, onChange, compact = false, autoResolution = null }: Props = $props();
const sizes = powerOfTwoSizes();

const formats: ReadonlyArray<{ value: OutputFormatChoice; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'DXT1', label: 'DXT1' },
  { value: 'DXT5', label: 'DXT5' },
  { value: 'RGBA8888', label: 'RGBA' },
  { value: 'RGB888', label: 'RGB' },
];

const sizeModes: ReadonlyArray<{ value: SizeMode; label: string }> = [
  { value: 'nearest', label: 'Nearest POT' },
  { value: 'custom', label: 'Custom size' },
];

const fitModes: ReadonlyArray<{ value: FitMode; label: string }> = [
  { value: 'pad', label: 'Pad' },
  { value: 'stretch', label: 'Stretch' },
];
</script>

<div class="fields {compact ? 'fields--compact' : ''}">
  <label class="field">
    <span class="field__label-row">
      <span>Format</span>
      {#if settings.format === 'auto'}
        <span class="format-resolution" title="Format selected automatically from alpha">
          {autoResolution ? `Auto → ${autoResolution}` : 'Auto → DXT1/DXT5'}
        </span>
      {/if}
    </span>
    <select
      class="select"
      value={settings.format}
      onchange={(event) => onChange({ format: event.currentTarget.value as OutputFormatChoice })}
    >
      {#each formats as format (format.value)}
        <option value={format.value}>{format.label}</option>
      {/each}
    </select>
  </label>

  <label class="field">
    <span>Size</span>
    <select
      class="select"
      value={settings.sizeMode}
      onchange={(event) => onChange({ sizeMode: event.currentTarget.value as SizeMode })}
    >
      {#each sizeModes as mode (mode.value)}
        <option value={mode.value}>{mode.label}</option>
      {/each}
    </select>
  </label>

  {#if settings.sizeMode === 'custom'}
    <label class="field">
      <span>Width</span>
      <select
        class="select"
        value={settings.width}
        onchange={(event) => onChange({ width: Number(event.currentTarget.value) })}
      >
        {#each sizes as size (size)}
          <option value={size}>{size}px</option>
        {/each}
      </select>
    </label>

    <label class="field">
      <span>Height</span>
      <select
        class="select"
        value={settings.height}
        onchange={(event) => onChange({ height: Number(event.currentTarget.value) })}
      >
        {#each sizes as size (size)}
          <option value={size}>{size}px</option>
        {/each}
      </select>
    </label>
  {/if}

  <label class="field">
    <span>Fit</span>
    <select
      class="select"
      value={settings.fit}
      onchange={(event) => onChange({ fit: event.currentTarget.value as FitMode })}
    >
      {#each fitModes as fit (fit.value)}
        <option value={fit.value}>{fit.label}</option>
      {/each}
    </select>
  </label>

  <label class="field field--check">
    <input
      type="checkbox"
      checked={settings.generateMipmaps}
      onchange={(event) => onChange({ generateMipmaps: event.currentTarget.checked })}
    >
    <span>Mipmaps</span>
  </label>
</div>

<style>
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  gap: var(--space-2);
}

.fields--compact {
  grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
}

.field__label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.format-resolution {
  overflow: hidden;
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.field .select {
  width: 100%;
  min-height: 30px;
  font-size: 12px;
}

.field--check {
  flex-direction: row;
  align-items: center;
  align-self: end;
  gap: var(--space-2);
  min-height: 30px;
  color: var(--text);
  font-size: 12px;
  font-weight: 550;
}

.field--check input {
  width: 15px;
  height: 15px;
  accent-color: var(--accent);
}
</style>
