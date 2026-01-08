<script setup lang="ts">
import { ref, watch, nextTick, onUnmounted, computed } from 'vue';
import { Send, Square, Trash2, Mic, MicOff, Copy, Check, Replace } from 'lucide-vue-next';
import { useChatStore, useUIStore } from '@/stores';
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
const inputText = ref('');
const messagesContainer = ref<HTMLElement | null>(null);
const copiedMessageId = ref<string | null>(null);

function getLastAssistantMessage(): string | null {
  const messages = chatStore.displayMessages;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'assistant' && messages[i].id !== 'streaming') {
      return messages[i].content;
    }
  }
  return null;
}

async function copyToClipboard(content: string, messageId: string) {
  try {
    await navigator.clipboard.writeText(content);
    copiedMessageId.value = messageId;
    setTimeout(() => {
      copiedMessageId.value = null;
    }, 2000);
  } catch (err) {
    console.error('Failed to copy:', err);
  }
}

async function replaceSelectedText() {
  const lastResponse = getLastAssistantMessage();
  if (!lastResponse) return;

  const storedElement = uiStore.activeElement;
  
  if (storedElement instanceof HTMLInputElement || storedElement instanceof HTMLTextAreaElement) {
    storedElement.focus();
    const start = storedElement.selectionStart ?? 0;
    const end = storedElement.selectionEnd ?? storedElement.value.length;
    const value = storedElement.value;
    storedElement.value = value.substring(0, start) + lastResponse + value.substring(end);
    storedElement.setSelectionRange(start, start + lastResponse.length);
    storedElement.dispatchEvent(new Event('input', { bubbles: true }));
    storedElement.dispatchEvent(new Event('change', { bubbles: true }));
    uiStore.hideModal();
    return;
  }

  await navigator.clipboard.writeText(lastResponse);
  copiedMessageId.value = 'clipboard';
  setTimeout(() => {
    copiedMessageId.value = null;
  }, 2000);
}

// Voice input state
const isListening = ref(false);
const speechSupported = ref(false);
let recognition: SpeechRecognition | null = null;

if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
  speechSupported.value = true;
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognitionCtor) {
    recognition = new SpeechRecognitionCtor();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    let transcript = '';
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    inputText.value = transcript;
  };

  recognition.onend = () => {
    isListening.value = false;
  };

  recognition.onerror = () => {
    isListening.value = false;
  };
  }
}

function toggleVoiceInput() {
  if (!recognition) return;

  if (isListening.value) {
    recognition.stop();
    isListening.value = false;
  } else {
    recognition.start();
    isListening.value = true;
  }
}

onUnmounted(() => {
  if (recognition && isListening.value) {
    recognition.stop();
  }
});

watch(
  () => chatStore.displayMessages.length,
  async () => {
    await nextTick();
    scrollToBottom();
  }
);

watch(
  () => chatStore.currentStreamContent,
  async () => {
    await nextTick();
    scrollToBottom();
  }
);

function scrollToBottom() {
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
  }
}

async function handleSend() {
  const text = inputText.value.trim();
  if (!text || chatStore.isStreaming) return;

  inputText.value = '';
  await chatStore.sendMessage(text);
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }
}
</script>

<template>
  <div class="flex flex-col h-full">
    <div
      ref="messagesContainer"
      class="flex-1 overflow-y-auto p-4 space-y-3"
    >
      <div
        v-for="message in chatStore.displayMessages"
        :key="message.id"
        class="flex"
        :class="message.role === 'user' ? 'justify-end' : 'justify-start'"
      >
        <div
          class="max-w-[85%] px-4 py-2.5 rounded-2xl text-sm"
          :class="
            message.role === 'user'
              ? 'bg-potlot-500 text-white rounded-br-md'
              : 'bg-gray-100 text-gray-800 rounded-bl-md prose prose-sm prose-gray'
          "
        >
          <p v-if="message.role === 'user'" class="whitespace-pre-wrap break-words">{{ message.content }}</p>
          <template v-else>
            <div
              class="markdown-content"
              v-html="renderMarkdown(message.content)"
            />
            <div
              v-if="message.id !== 'streaming'"
              class="flex items-center gap-1 mt-2 pt-2 border-t border-gray-200"
            >
              <button
                class="flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors"
                :class="copiedMessageId === message.id 
                  ? 'bg-green-100 text-green-700' 
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'"
                @click="copyToClipboard(message.content, message.id)"
              >
                <component :is="copiedMessageId === message.id ? Check : Copy" class="w-3 h-3" />
                {{ copiedMessageId === message.id ? 'Copied!' : 'Copy' }}
              </button>
              <button
                v-if="uiStore.activeElement"
                class="flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors text-potlot-600 hover:bg-potlot-100 hover:text-potlot-700"
                @click="replaceSelectedText"
              >
                <Replace class="w-3 h-3" />
                Replace
              </button>
            </div>
          </template>
          <span
            v-if="message.id === 'streaming' && chatStore.isStreaming"
            class="inline-block w-2 h-4 ml-1 bg-current animate-pulse"
          />
        </div>
      </div>

      <div
        v-if="chatStore.displayMessages.length === 0"
        class="flex items-center justify-center h-full text-gray-400 text-sm"
      >
        Start a conversation or select a quick action
      </div>
    </div>

    <div class="border-t border-gray-100 p-4">
      <div class="flex items-end gap-2">
        <textarea
          v-model="inputText"
          rows="1"
          placeholder="Type a message..."
          class="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl resize-none focus:outline-none focus:border-potlot-400 focus:ring-2 focus:ring-potlot-100 text-sm transition-colors"
          :class="isListening ? 'border-red-400 ring-2 ring-red-100' : ''"
          :disabled="chatStore.isStreaming"
          @keydown="handleKeydown"
        />

        <button
          v-if="speechSupported && !chatStore.isStreaming"
          class="p-2.5 rounded-xl transition-colors"
          :class="isListening
            ? 'bg-red-500 text-white hover:bg-red-600 animate-pulse'
            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
          :title="isListening ? 'Stop listening' : 'Voice input'"
          @click="toggleVoiceInput"
        >
          <component :is="isListening ? MicOff : Mic" class="w-5 h-5" />
        </button>

        <button
          v-if="chatStore.isStreaming"
          class="p-2.5 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors"
          @click="chatStore.abort()"
        >
          <Square class="w-5 h-5" />
        </button>
        <button
          v-else
          class="p-2.5 bg-potlot-500 text-white rounded-xl hover:bg-potlot-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="!inputText.trim()"
          @click="handleSend"
        >
          <Send class="w-5 h-5" />
        </button>
      </div>

      <div class="flex justify-end mt-2">
        <button
          v-if="chatStore.displayMessages.length > 0"
          class="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          @click="chatStore.clearMessages()"
        >
          <Trash2 class="w-3.5 h-3.5" />
          Clear chat
        </button>
      </div>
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
