<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue';
import 'katex/dist/katex.min.css';
import {
  buildSandboxedSrcdoc,
  generateExampleCode,
  renderExampleMarkdown,
  type ExampleConfig,
} from './example-engine';

type TabId = 'rendered' | 'html' | 'code';

const props = withDefaults(
  defineProps<{
    markdown: string;
    preset?: string;
    modules?: string[];
    moduleOptions?: Record<string, Record<string, unknown>>;
    katex?: boolean;
    code?: string;
    title?: string;
    defaultTab?: TabId;
    unsafePreview?: boolean;
  }>(),
  {
    defaultTab: 'rendered',
    unsafePreview: false,
    katex: false,
  },
);

const instanceId = useId();
const hintId = computed(() => `tmd-tab-hint-${instanceId}`);
const hostEl = ref<HTMLElement | null>(null);
const textareaEl = ref<HTMLTextAreaElement | null>(null);

const isReady = ref(false);
const source = ref(props.markdown);
const activeTab = ref<TabId>(props.defaultTab);
const escapeArmed = ref(false);
const copiedTab = ref<TabId | null>(null);

let copyTimer: ReturnType<typeof setTimeout> | null = null;

const exampleConfig = computed<ExampleConfig>(() => ({
  preset: props.preset,
  modules: props.modules,
  moduleOptions: props.moduleOptions,
  katex: props.katex,
}));

const rendered = computed(() => renderExampleMarkdown(source.value, exampleConfig.value));

const useSandboxedIframe = computed(
  () => rendered.value.isUnsafeRawHtml && !props.unsafePreview,
);

const sandboxedDoc = computed(() => buildSandboxedSrcdoc(rendered.value.html));

const snippetCode = computed(() => props.code ?? generateExampleCode(exampleConfig.value));

const isModified = computed(() => source.value !== props.markdown);

const markMounted = (el: HTMLElement | null): void => {
  if (!el || el.dataset.tmdLiveExampleMounted === 'true') return;
  el.dataset.tmdLiveExampleMounted = 'true';
  isReady.value = true;
};

onMounted(async () => {
  await nextTick();
  markMounted(hostEl.value);
});

watch(hostEl, (el) => {
  markMounted(el);
});

watch(
  () => props.markdown,
  (next) => {
    source.value = next;
  },
);

function resetMarkdown(): void {
  source.value = props.markdown;
  escapeArmed.value = false;
  textareaEl.value?.focus();
}

function handleTextareaKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    escapeArmed.value = true;
    return;
  }

  if (event.key === 'Tab') {
    // Allow Shift+Tab or Escape -> Tab to move focus out cleanly (WCAG 2.1.2).
    if (event.shiftKey || escapeArmed.value) {
      escapeArmed.value = false;
      return;
    }

    const target = event.target as HTMLTextAreaElement;
    event.preventDefault();
    const start = target.selectionStart;
    const end = target.selectionEnd;
    source.value = `${source.value.slice(0, start)}\t${source.value.slice(end)}`;
    nextTick(() => {
      target.selectionStart = target.selectionEnd = start + 1;
    });
    return;
  }

  if (escapeArmed.value) {
    escapeArmed.value = false;
  }
}

async function copyText(tab: TabId): Promise<void> {
  const text = tab === 'html' ? rendered.value.html : snippetCode.value;
  try {
    await navigator.clipboard.writeText(text);
    copiedTab.value = tab;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copiedTab.value = null;
    }, 1600);
  } catch {
    copiedTab.value = null;
  }
}
</script>

<template>
  <ClientOnly>
    <div ref="hostEl" class="tmd-example-card" data-testid="live-markdown-example">
      <div v-if="title || rendered.isUnsafeRawHtml" class="tmd-example-topbar">
        <span v-if="title" class="tmd-example-title">{{ title }}</span>
        <span v-if="rendered.isUnsafeRawHtml" class="tmd-badge-warning">
          Trusted-input mode (sandboxed preview)
        </span>
      </div>

      <div class="tmd-example-grid">
        <div class="tmd-example-pane tmd-example-input">
          <div class="tmd-pane-header">
            <span class="tmd-pane-label">Markdown</span>
            <button
              v-if="isModified"
              type="button"
              class="tmd-action-btn"
              @click="resetMarkdown"
            >
              Reset
            </button>
          </div>
          <textarea
            ref="textareaEl"
            v-model="source"
            class="tmd-textarea"
            :aria-describedby="hintId"
            aria-label="Markdown input"
            spellcheck="false"
            @keydown="handleTextareaKeydown"
            @blur="escapeArmed = false"
          />
          <p :id="hintId" class="tmd-hint">
            Tab inserts a tab · press Esc then Tab to leave
          </p>
        </div>

        <div class="tmd-example-pane tmd-example-output">
          <div class="tmd-pane-header tmd-pane-header-tabs">
            <div class="tmd-tablist" role="tablist" aria-label="Output view">
              <button
                type="button"
                role="tab"
                class="tmd-tab"
                :class="{ 'is-active': activeTab === 'rendered' }"
                :aria-selected="activeTab === 'rendered'"
                @click="activeTab = 'rendered'"
              >
                Rendered
              </button>
              <button
                type="button"
                role="tab"
                class="tmd-tab"
                :class="{ 'is-active': activeTab === 'html' }"
                :aria-selected="activeTab === 'html'"
                @click="activeTab = 'html'"
              >
                HTML
              </button>
              <button
                type="button"
                role="tab"
                class="tmd-tab"
                :class="{ 'is-active': activeTab === 'code' }"
                :aria-selected="activeTab === 'code'"
                @click="activeTab = 'code'"
              >
                Code
              </button>
            </div>

            <button
              v-if="activeTab === 'html' || activeTab === 'code'"
              type="button"
              class="tmd-action-btn"
              @click="copyText(activeTab)"
            >
              {{ copiedTab === activeTab ? 'Copied' : 'Copy' }}
            </button>
          </div>

          <div v-show="activeTab === 'rendered'" class="tmd-rendered-wrap">
            <iframe
              v-if="useSandboxedIframe"
              class="tmd-sandbox-frame"
              sandbox=""
              :srcdoc="sandboxedDoc"
              title="Sandboxed HTML preview"
            />
            <!-- Safe-by-default TinyMarkdown output (or explicit opt-in unsafePreview). -->
            <div v-else class="tmd-rendered-body" v-html="rendered.html" />
          </div>

          <pre v-show="activeTab === 'html'" class="tmd-code-pre"><code>{{ rendered.html }}</code></pre>
          <pre v-show="activeTab === 'code'" class="tmd-code-pre"><code>{{ snippetCode }}</code></pre>
        </div>
      </div>
    </div>

    <template #fallback>
      <div class="tmd-example-card tmd-example-fallback">
        <div v-if="title" class="tmd-example-topbar">
          <span class="tmd-example-title">{{ title }}</span>
        </div>
        <pre class="tmd-code-pre"><code>{{ markdown }}</code></pre>
      </div>
    </template>
  </ClientOnly>
</template>
