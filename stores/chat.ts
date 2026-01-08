import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { browser } from 'wxt/browser';
import type { ModelMessage } from 'ai';
import type { ProviderId } from '@/lib/storage/keys';
import {
  STREAM_PORT_NAME,
  type ContentToBackgroundMessage,
  type BackgroundToContentMessage,
  type GetProviderKeysResponse,
  type GetSettingsResponse,
} from '@/lib/messaging';
import { addHistoryEntry } from '@/lib/storage/history';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export const useChatStore = defineStore('chat', () => {
  const messages = ref<ChatMessage[]>([]);
  const isStreaming = ref(false);
  const currentStreamContent = ref('');
  const error = ref<string | null>(null);
  const selectedText = ref('');
  const currentRequestId = ref<string | null>(null);

  const providerId = ref<ProviderId>('openai');
  const modelId = ref('gpt-4o');
  const hasConfiguredProvider = ref(false);

  let port: ReturnType<typeof browser.runtime.connect> | null = null;
  let abortController: AbortController | null = null;
  let lastUserMessage = '';
  let lastActionName: string | undefined;

  function generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  function setSelectedText(text: string) {
    selectedText.value = text;
  }

  async function loadSettings() {
    const response = (await browser.runtime.sendMessage({
      type: 'GET_SETTINGS',
    })) as GetSettingsResponse;

    if (response?.payload) {
      providerId.value = response.payload.defaultProviderId;
      modelId.value = response.payload.defaultModelId;
    }

    const keysResponse = (await browser.runtime.sendMessage({
      type: 'GET_PROVIDER_KEYS',
    })) as GetProviderKeysResponse;

    if (keysResponse?.payload) {
      const { hasOpenAI, hasAnthropic, hasGoogle, hasAzure } = keysResponse.payload;
      hasConfiguredProvider.value = hasOpenAI || hasAnthropic || hasGoogle || hasAzure;
    }
  }

  function connectPort() {
    if (port) return;

    port = browser.runtime.connect({ name: STREAM_PORT_NAME });

    port.onMessage.addListener((message: BackgroundToContentMessage) => {
      if (message.payload.requestId !== currentRequestId.value) return;

      if (message.type === 'TOKEN') {
        currentStreamContent.value += message.payload.token;
      } else if (message.type === 'DONE') {
        finishStream();
      } else if (message.type === 'ERROR') {
        error.value = message.payload.error;
        isStreaming.value = false;
        currentRequestId.value = null;
      }
    });

    port.onDisconnect.addListener(() => {
      port = null;
      if (isStreaming.value) {
        error.value = 'Connection lost';
        isStreaming.value = false;
      }
    });
  }

  async function finishStream() {
    if (currentStreamContent.value) {
      const assistantContent = currentStreamContent.value;
      messages.value.push({
        id: generateId(),
        role: 'assistant',
        content: assistantContent,
        timestamp: Date.now(),
      });

      try {
        await addHistoryEntry({
          providerId: providerId.value,
          modelId: modelId.value,
          actionType: lastActionName ? 'quick-action' : 'chat',
          actionName: lastActionName,
          inputExcerpt: lastUserMessage.slice(0, 200),
          output: assistantContent,
        });
      } catch (e) {
        console.error('Failed to save history:', e);
      }
    }
    currentStreamContent.value = '';
    isStreaming.value = false;
    currentRequestId.value = null;
    lastUserMessage = '';
    lastActionName = undefined;
  }

  function buildMessages(userMessage: string, systemPrompt?: string): ModelMessage[] {
    const modelMessages: ModelMessage[] = [];

    if (systemPrompt) {
      modelMessages.push({ role: 'system', content: systemPrompt });
    }

    for (const msg of messages.value) {
      modelMessages.push({
        role: msg.role,
        content: msg.content,
      });
    }

    modelMessages.push({ role: 'user', content: userMessage });

    return modelMessages;
  }

  async function sendMessage(userMessage: string, systemPrompt?: string, actionName?: string) {
    if (isStreaming.value) return;
    if (!userMessage.trim()) return;

    error.value = null;
    connectPort();

    lastUserMessage = userMessage;
    lastActionName = actionName;

    messages.value.push({
      id: generateId(),
      role: 'user',
      content: userMessage,
      timestamp: Date.now(),
    });

    const requestId = generateId();
    currentRequestId.value = requestId;
    isStreaming.value = true;
    currentStreamContent.value = '';
    abortController = new AbortController();

    const modelMessages = buildMessages(userMessage, systemPrompt);

    const startMessage: ContentToBackgroundMessage = {
      type: 'START_STREAM',
      payload: {
        requestId,
        providerId: providerId.value,
        modelId: modelId.value,
        messages: modelMessages,
      },
    };

    port?.postMessage(startMessage);
  }

  function abort() {
    if (!isStreaming.value || !currentRequestId.value) return;

    const abortMessage: ContentToBackgroundMessage = {
      type: 'ABORT_STREAM',
      payload: { requestId: currentRequestId.value },
    };
    port?.postMessage(abortMessage);

    if (currentStreamContent.value) {
      finishStream();
    } else {
      isStreaming.value = false;
      currentRequestId.value = null;
    }
  }

  function clearMessages() {
    messages.value = [];
    currentStreamContent.value = '';
    error.value = null;
  }

  const displayMessages = computed(() => {
    const result = [...messages.value];
    if (currentStreamContent.value) {
      result.push({
        id: 'streaming',
        role: 'assistant',
        content: currentStreamContent.value,
        timestamp: Date.now(),
      });
    }
    return result;
  });

  return {
    messages,
    displayMessages,
    isStreaming,
    currentStreamContent,
    error,
    selectedText,
    providerId,
    modelId,
    hasConfiguredProvider,
    setSelectedText,
    loadSettings,
    sendMessage,
    abort,
    clearMessages,
  };
});
