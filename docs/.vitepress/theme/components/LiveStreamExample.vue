<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import type { MarkdownStream } from 'tinymkdown/streaming';
import {
  buildSandboxedSrcdoc,
  createExampleStream,
  isUnsafeRawHtmlConfig,
  type ExampleConfig,
} from './example-engine';

const props = withDefaults(
  defineProps<{
    markdown: string;
    preset?: string;
    modules?: string[];
    chunkSize?: number;
    intervalMs?: number;
    autoHeal?: boolean;
    title?: string;
  }>(),
  {
    preset: 'gfmSafe',
    chunkSize: 4,
    intervalMs: 45,
    autoHeal: true,
  },
);

const hostEl = ref<HTMLElement | null>(null);
const cursor = ref(0);
const isPlaying = ref(false);
const healEnabled = ref(props.autoHeal);
const renderedHtml = ref('');
let stream: MarkdownStream | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

const exampleConfig = computed<ExampleConfig>(() => ({
  preset: props.preset,
  modules: props.modules,
}));

const isUnsafeRawHtml = computed(() => isUnsafeRawHtmlConfig(exampleConfig.value));
const rawStreamText = computed(() => props.markdown.slice(0, cursor.value));
const sandboxedDoc = computed(() => buildSandboxedSrcdoc(renderedHtml.value));
const isComplete = computed(() => cursor.value >= props.markdown.length);

function rebuildStreamAtCursor(): void {
  stream = createExampleStream(exampleConfig.value, healEnabled.value);
  if (cursor.value > 0) {
    stream.append(props.markdown.slice(0, cursor.value));
  }
  renderedHtml.value = cursor.value >= props.markdown.length ? stream.flush() : stream.html();
}

function stopTimer(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  isPlaying.value = false;
}

function stepOnce(): void {
  if (!stream) rebuildStreamAtCursor();
  if (cursor.value >= props.markdown.length) {
    stopTimer();
    return;
  }
  const nextCursor = Math.min(cursor.value + Math.max(1, props.chunkSize), props.markdown.length);
  const chunk = props.markdown.slice(cursor.value, nextCursor);
  cursor.value = nextCursor;
  stream!.append(chunk);
  renderedHtml.value = nextCursor >= props.markdown.length ? stream!.flush() : stream!.html();
  if (nextCursor >= props.markdown.length) {
    stopTimer();
  }
}

function togglePlay(): void {
  if (isPlaying.value) {
    stopTimer();
    return;
  }
  if (cursor.value >= props.markdown.length) {
    resetStream();
  }
  isPlaying.value = true;
  timer = setInterval(stepOnce, Math.max(10, props.intervalMs));
}

function resetStream(): void {
  stopTimer();
  cursor.value = 0;
  rebuildStreamAtCursor();
}

function toggleAutoHeal(): void {
  healEnabled.value = !healEnabled.value;
  rebuildStreamAtCursor();
}

const mountHost = (el: HTMLElement | null): void => {
  if (!el || el.dataset.tmdLiveStreamMounted === 'true') return;
  el.dataset.tmdLiveStreamMounted = 'true';
  rebuildStreamAtCursor();
};

onMounted(async () => {
  await nextTick();
  mountHost(hostEl.value);
});

watch(hostEl, (el) => {
  mountHost(el);
});

watch(
  () => [props.markdown, props.preset, props.modules] as const,
  () => {
    resetStream();
  },
);

onUnmounted(() => {
  stopTimer();
});
</script>

<template>
  <ClientOnly>
    <div ref="hostEl" class="tmd-example-card" data-testid="live-stream-example">
      <div class="tmd-example-topbar tmd-stream-topbar">
        <div class="tmd-stream-heading">
          <span v-if="title" class="tmd-example-title">{{ title }}</span>
          <span v-if="isUnsafeRawHtml" class="tmd-badge-warning">
            Trusted-input mode (sandboxed preview)
          </span>
        </div>

        <div class="tmd-stream-controls">
          <button type="button" class="tmd-action-btn is-primary" @click="togglePlay">
            {{ isPlaying ? 'Pause' : isComplete ? 'Replay' : 'Play' }}
          </button>
          <button
            type="button"
            class="tmd-action-btn"
            :disabled="isComplete"
            @click="stepOnce"
          >
            Step
          </button>
          <button type="button" class="tmd-action-btn" @click="resetStream">
            Reset
          </button>
          <label class="tmd-toggle-label">
            <input
              type="checkbox"
              :checked="healEnabled"
              @change="toggleAutoHeal"
            />
            <span>Auto-heal</span>
          </label>
          <span class="tmd-stream-progress" aria-live="polite">
            {{ cursor }} / {{ markdown.length }} chars
          </span>
        </div>
      </div>

      <div class="tmd-example-grid">
        <div class="tmd-example-pane tmd-example-input">
          <div class="tmd-pane-header">
            <span class="tmd-pane-label">Raw Stream</span>
          </div>
          <pre class="tmd-code-pre tmd-stream-raw"><code>{{ rawStreamText || 'Press Play or Step to begin streaming...' }}</code></pre>
        </div>

        <div class="tmd-example-pane tmd-example-output">
          <div class="tmd-pane-header">
            <span class="tmd-pane-label">Rendered Output</span>
          </div>
          <div class="tmd-rendered-wrap">
            <iframe
              v-if="isUnsafeRawHtml"
              class="tmd-sandbox-frame"
              sandbox=""
              :srcdoc="sandboxedDoc"
              title="Sandboxed stream preview"
            />
            <div v-else class="tmd-rendered-body" v-html="renderedHtml" />
          </div>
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
