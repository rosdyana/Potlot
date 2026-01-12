<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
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
import { QUICK_ACTIONS, type QuickAction } from '@/lib/messaging';
import { getPromptLibrary, type Prompt } from '@/lib/storage/prompts';
import { getSettings } from '@/lib/storage/settings';

const chatStore = useChatStore();
const uiStore = useUIStore();

const customPrompts = ref<Prompt[]>([]);
const translateTargetLanguage = ref('English');

onMounted(async () => {
  const [library, settings] = await Promise.all([
    getPromptLibrary(),
    getSettings(),
  ]);
  customPrompts.value = library.prompts;
  translateTargetLanguage.value = settings.translateTargetLanguage || 'English';
});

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

const truncatedText = computed(() => {
  const text = chatStore.selectedText;
  if (text.length > 150) {
    return text.slice(0, 150) + '...';
  }
  return text;
});

function getSystemPrompt(action: QuickAction): string {
  // Override translate prompt with user's target language
  if (action.id === 'translate') {
    return `Translate the following text to ${translateTargetLanguage.value}. Only output the translation, nothing else.`;
  }
  return action.systemPrompt;
}

async function handleAction(action: QuickAction) {
  const inputText = chatStore.selectedText;
  if (!inputText) return;

  uiStore.setActiveTab('history');
  await chatStore.executeQuickAction(
    inputText,
    action.id,
    action.label,
    getSystemPrompt(action)
  );
}

async function handleCustomPrompt(prompt: Prompt) {
  const inputText = chatStore.selectedText;
  if (!inputText) return;

  // For custom prompts, the template becomes the user message with selected text inserted
  const userMessage = prompt.template.includes('{{text}}')
    ? prompt.template.replace(/\{\{text\}\}/g, inputText)
    : `${prompt.template}\n\n${inputText}`;

  uiStore.setActiveTab('history');
  // For custom prompts, we use a generic system prompt and the template as user message
  await chatStore.executeQuickAction(
    userMessage,
    `custom-${prompt.id}`,
    prompt.title,
    'You are a helpful assistant. Respond to the user request.'
  );
}
</script>

<template>
  <div class="flex flex-col h-full p-5 overflow-y-auto">
    <div
      v-if="chatStore.selectedText"
      class="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-100"
    >
      <p class="text-xs font-medium text-gray-500 mb-1">Selected text:</p>
      <p class="text-sm text-gray-700 line-clamp-3">{{ truncatedText }}</p>
    </div>

    <!-- Built-in Quick Actions -->
    <div class="grid grid-cols-2 gap-3 content-start">
      <button
        v-for="action in QUICK_ACTIONS"
        :key="action.id"
        class="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl transition-all duration-200 hover:border-potlot-300 hover:bg-potlot-50/50 hover:shadow-sm active:scale-[0.98]"
        @click="handleAction(action)"
      >
        <component
          :is="iconMap[action.icon]"
          class="w-5 h-5 text-potlot-500 flex-shrink-0"
        />
        <span class="text-sm font-medium text-gray-700">{{ action.label }}</span>
      </button>
    </div>

    <!-- Custom Prompts Section -->
    <div v-if="customPrompts.length > 0" class="mt-6">
      <p class="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wide">Custom Prompts</p>
      <div class="grid grid-cols-2 gap-3 content-start">
        <button
          v-for="prompt in customPrompts"
          :key="prompt.id"
          class="flex items-center gap-3 p-4 bg-white border border-purple-200 rounded-xl transition-all duration-200 hover:border-purple-400 hover:bg-purple-50/50 hover:shadow-sm active:scale-[0.98]"
          @click="handleCustomPrompt(prompt)"
        >
          <Sparkles class="w-5 h-5 text-purple-500 flex-shrink-0" />
          <span class="text-sm font-medium text-gray-700 truncate">{{ prompt.title }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
