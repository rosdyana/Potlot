<script setup lang="ts">
import { ref, watch, nextTick, computed } from 'vue';
import {
  Copy,
  Check,
  Replace,
  RotateCcw,
  ChevronDown,
  Trash2,
  SpellCheck,
  PenLine,
  FileText,
  Briefcase,
  Coffee,
  Smile,
  Languages,
  Lightbulb,
  Sparkles,
} from 'lucide-vue-next';
import { useChatStore, useUIStore } from '@/stores';
import { QUICK_ACTIONS } from '@/lib/messaging';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const md: MarkdownIt = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  highlight: (str: string, lang: string): string => {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="hljs"><code>${hljs.highlight(str, { language: lang }).value}</code></pre>`;
      } catch (_) {}
    }
    return `<pre class="hljs"><code>${escapeHtml(str)}</code></pre>`;
  },
});

function renderMarkdown(content: string): string {
  return md.render(content);
}

const chatStore = useChatStore();
const uiStore = useUIStore();
const historyContainer = ref<HTMLElement | null>(null);
const copiedItemId = ref<string | null>(null);
const openDropdownId = ref<string | null>(null);

const iconMap: Record<string, typeof SpellCheck> = {
  'spell-check': SpellCheck,
  'pen-line': PenLine,
  'file-text': FileText,
  briefcase: Briefcase,
  coffee: Coffee,
  smile: Smile,
  languages: Languages,
  lightbulb: Lightbulb,
};

function getActionIcon(actionId: string) {
  const action = QUICK_ACTIONS.find((a) => a.id === actionId);
  if (action && iconMap[action.icon]) {
    return iconMap[action.icon];
  }
  return Sparkles;
}

async function copyToClipboard(content: string, itemId: string) {
  try {
    await navigator.clipboard.writeText(content);
    copiedItemId.value = itemId;
    setTimeout(() => {
      copiedItemId.value = null;
    }, 2000);
  } catch (err) {
    console.error('Failed to copy:', err);
  }
}

async function replaceSelectedText(content: string) {
  const storedElement = uiStore.activeElement;

  if (storedElement instanceof HTMLInputElement || storedElement instanceof HTMLTextAreaElement) {
    storedElement.focus();
    const start = storedElement.selectionStart ?? 0;
    const end = storedElement.selectionEnd ?? storedElement.value.length;
    const value = storedElement.value;
    storedElement.value = value.substring(0, start) + content + value.substring(end);
    storedElement.setSelectionRange(start, start + content.length);
    storedElement.dispatchEvent(new Event('input', { bubbles: true }));
    storedElement.dispatchEvent(new Event('change', { bubbles: true }));
    uiStore.hideModal();
    return;
  }

  // Fallback: copy to clipboard
  await copyToClipboard(content, 'replace-fallback');
}

function toggleDropdown(itemId: string) {
  if (openDropdownId.value === itemId) {
    openDropdownId.value = null;
  } else {
    openDropdownId.value = itemId;
  }
}

function closeDropdown() {
  openDropdownId.value = null;
}

async function handleRegenerate(historyItemId: string, actionId: string) {
  const action = QUICK_ACTIONS.find((a) => a.id === actionId);
  if (!action) return;

  closeDropdown();
  await chatStore.regenerateWithAction(
    historyItemId,
    action.id,
    action.label,
    action.systemPrompt
  );
}

watch(
  () => chatStore.sessionHistory.length,
  async () => {
    await nextTick();
    if (historyContainer.value) {
      historyContainer.value.scrollTop = 0;
    }
  }
);

// Close dropdown when clicking outside
function handleClickOutside(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (!target.closest('.dropdown-container')) {
    closeDropdown();
  }
}
</script>

<template>
  <div class="flex flex-col h-full" @click="handleClickOutside">
    <div
      ref="historyContainer"
      class="flex-1 overflow-y-auto p-4 space-y-4"
    >
      <!-- Empty state -->
      <div
        v-if="chatStore.sessionHistory.length === 0"
        class="flex flex-col items-center justify-center h-full text-gray-400 text-sm"
      >
        <p>No results yet</p>
        <p class="text-xs mt-1">Select text and use a quick action to get started</p>
      </div>

      <!-- History items -->
      <div
        v-for="item in chatStore.sessionHistory"
        :key="item.id"
        class="bg-white border border-gray-200 rounded-xl overflow-hidden"
      >
        <!-- Header with action label -->
        <div class="flex items-center gap-2 px-4 py-2 bg-gray-50 border-b border-gray-100">
          <component
            :is="getActionIcon(item.actionId)"
            class="w-4 h-4 text-potlot-500"
          />
          <span class="text-sm font-medium text-gray-700">{{ item.actionLabel }}</span>
          <span class="text-xs text-gray-400 ml-auto">
            {{ new Date(item.timestamp).toLocaleTimeString() }}
          </span>
        </div>

        <!-- Input text preview (collapsed) -->
        <div class="px-4 py-2 border-b border-gray-100 bg-gray-50/50">
          <p class="text-xs text-gray-500 mb-1">Input:</p>
          <p class="text-xs text-gray-600 line-clamp-2">{{ item.inputText }}</p>
        </div>

        <!-- Output content -->
        <div class="px-4 py-3">
          <div
            v-if="item.isStreaming && !item.output"
            class="flex items-center gap-2 text-sm text-gray-500"
          >
            <div class="w-4 h-4 border-2 border-potlot-500 border-t-transparent rounded-full animate-spin" />
            <span>Generating...</span>
          </div>
          <div
            v-else
            class="prose prose-sm prose-gray max-w-none markdown-content"
            v-html="renderMarkdown(item.output)"
          />
          <span
            v-if="item.isStreaming && item.output"
            class="inline-block w-2 h-4 ml-1 bg-potlot-500 animate-pulse"
          />
        </div>

        <!-- Actions -->
        <div
          v-if="!item.isStreaming && item.output"
          class="flex items-center gap-2 px-4 py-2 border-t border-gray-100 bg-gray-50/50"
        >
          <!-- Copy button -->
          <button
            class="flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors"
            :class="copiedItemId === item.id
              ? 'bg-green-100 text-green-700'
              : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'"
            @click="copyToClipboard(item.output, item.id)"
          >
            <component :is="copiedItemId === item.id ? Check : Copy" class="w-3 h-3" />
            {{ copiedItemId === item.id ? 'Copied!' : 'Copy' }}
          </button>

          <!-- Replace button (if from input field) -->
          <button
            v-if="uiStore.activeElement"
            class="flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors text-potlot-600 hover:bg-potlot-100 hover:text-potlot-700"
            @click="replaceSelectedText(item.output)"
          >
            <Replace class="w-3 h-3" />
            Replace
          </button>

          <!-- Regenerate dropdown -->
          <div class="relative ml-auto dropdown-container">
            <button
              class="flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors text-gray-500 hover:bg-gray-200 hover:text-gray-700"
              @click.stop="toggleDropdown(item.id)"
            >
              <RotateCcw class="w-3 h-3" />
              Regenerate
              <ChevronDown class="w-3 h-3" />
            </button>

            <!-- Dropdown menu -->
            <div
              v-if="openDropdownId === item.id"
              class="absolute right-0 bottom-full mb-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-10 py-1"
            >
              <button
                v-for="action in QUICK_ACTIONS"
                :key="action.id"
                class="flex items-center gap-2 w-full px-3 py-2 text-xs text-left hover:bg-gray-50 transition-colors"
                @click="handleRegenerate(item.id, action.id)"
              >
                <component
                  :is="iconMap[action.icon]"
                  class="w-4 h-4 text-potlot-500"
                />
                {{ action.label }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Clear history button -->
    <div
      v-if="chatStore.sessionHistory.length > 0"
      class="border-t border-gray-100 p-4"
    >
      <button
        class="flex items-center justify-center gap-1.5 w-full px-3 py-2 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
        @click="chatStore.clearSessionHistory()"
      >
        <Trash2 class="w-3.5 h-3.5" />
        Clear session history
      </button>
    </div>
  </div>
</template>

<style scoped>
.markdown-content :deep(p) {
  margin: 0.5em 0;
}
.markdown-content :deep(p:first-child) {
  margin-top: 0;
}
.markdown-content :deep(p:last-child) {
  margin-bottom: 0;
}
.markdown-content :deep(ul),
.markdown-content :deep(ol) {
  margin: 0.5em 0;
  padding-left: 1.5em;
}
.markdown-content :deep(li) {
  margin: 0.25em 0;
}
.markdown-content :deep(code) {
  background: rgba(0, 0, 0, 0.1);
  padding: 0.1em 0.3em;
  border-radius: 3px;
  font-size: 0.9em;
}
.markdown-content :deep(pre) {
  background: #1e1e1e;
  color: #d4d4d4;
  padding: 0.75em;
  border-radius: 6px;
  overflow-x: auto;
  margin: 0.5em 0;
}
.markdown-content :deep(pre code) {
  background: none;
  padding: 0;
  font-size: 0.85em;
}
.markdown-content :deep(blockquote) {
  border-left: 3px solid #d1d5db;
  margin: 0.5em 0;
  padding-left: 1em;
  color: #6b7280;
}
.markdown-content :deep(h1),
.markdown-content :deep(h2),
.markdown-content :deep(h3),
.markdown-content :deep(h4) {
  font-weight: 600;
  margin: 0.75em 0 0.5em;
}
.markdown-content :deep(h1) { font-size: 1.25em; }
.markdown-content :deep(h2) { font-size: 1.15em; }
.markdown-content :deep(h3) { font-size: 1.05em; }
.markdown-content :deep(a) {
  color: #0ea5e9;
  text-decoration: underline;
}
.markdown-content :deep(table) {
  border-collapse: collapse;
  margin: 0.5em 0;
  width: 100%;
}
.markdown-content :deep(th),
.markdown-content :deep(td) {
  border: 1px solid #d1d5db;
  padding: 0.4em 0.6em;
  text-align: left;
}
.markdown-content :deep(th) {
  background: rgba(0, 0, 0, 0.05);
  font-weight: 600;
}
</style>
