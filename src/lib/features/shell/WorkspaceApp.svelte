<script lang="ts">
import { ImagePlus, Images } from '@lucide/svelte';
import ConverterApp from '../converter/ConverterApp.svelte';
import ViewerApp from '../viewer/ViewerApp.svelte';

type TabId = 'convert' | 'view';

let activeTab = $state<TabId>('convert');
const visited = $state<Record<TabId, boolean>>({ convert: true, view: false });

function selectTab(tab: TabId): void {
  activeTab = tab;
  visited[tab] = true;
}

function focusTab(tab: TabId): void {
  requestAnimationFrame(() => document.getElementById(`tab-${tab}`)?.focus());
}

function handleTabKeyDown(event: KeyboardEvent): void {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    const next: TabId = activeTab === 'convert' ? 'view' : 'convert';
    selectTab(next);
    focusTab(next);
  } else if (event.key === 'Home') {
    event.preventDefault();
    selectTab('convert');
    focusTab('convert');
  } else if (event.key === 'End') {
    event.preventDefault();
    selectTab('view');
    focusTab('view');
  }
}
</script>

<div class="workspace">
  <div
    class="tabs"
    role="tablist"
    tabindex="-1"
    aria-label="VTF Forge sections"
    onkeydown={handleTabKeyDown}
  >
    <button
      id="tab-convert"
      type="button"
      role="tab"
      class="tab {activeTab === 'convert' ? 'tab--active' : ''}"
      aria-selected={activeTab === 'convert'}
      tabindex={activeTab === 'convert' ? 0 : -1}
      aria-controls="panel-convert"
      onclick={() => selectTab('convert')}
    >
      <ImagePlus size={16} aria-hidden="true" />
      Convert
    </button>
    <button
      id="tab-view"
      type="button"
      role="tab"
      class="tab {activeTab === 'view' ? 'tab--active' : ''}"
      aria-selected={activeTab === 'view'}
      tabindex={activeTab === 'view' ? 0 : -1}
      aria-controls="panel-view"
      onclick={() => selectTab('view')}
    >
      <Images size={16} aria-hidden="true" />
      View
    </button>
  </div>

  <div class="panels">
    {#if visited.convert}
      <div
        id="panel-convert"
        role="tabpanel"
        aria-labelledby="tab-convert"
        hidden={activeTab !== 'convert'}
        class="panel"
      >
        <ConverterApp active={activeTab === 'convert'} />
      </div>
    {/if}

    {#if visited.view}
      <div
        id="panel-view"
        role="tabpanel"
        aria-labelledby="tab-view"
        hidden={activeTab !== 'view'}
        class="panel"
      >
        <ViewerApp active={activeTab === 'view'} />
      </div>
    {/if}
  </div>
</div>

<style>
.workspace {
  display: flex;
  height: 100dvh;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg);
}

.tabs {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  padding: var(--space-2) var(--space-3) 0;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.tab {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 38px;
  padding: 0 var(--space-4);
  border: 1px solid transparent;
  border-bottom: 0;
  border-radius: var(--radius) var(--radius) 0 0;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
}

.tab:hover {
  color: var(--text);
  background: var(--surface-2);
}

.tab--active {
  border-color: var(--border);
  background: var(--bg);
  color: var(--text);
}

.panels {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.panel {
  min-height: 100%;
}

@media (max-width: 520px) {
  .tabs {
    padding-inline: var(--space-2);
  }

  .tab {
    flex: 1;
    justify-content: center;
    padding-inline: var(--space-2);
  }
}
</style>
