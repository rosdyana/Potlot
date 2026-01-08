<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  Key,
  Save,
  Eye,
  EyeOff,
  Check,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Plus,
  Edit,
  Trash2,
  Clock,
  MessageSquare,
  Zap,
  Settings,
  BookOpen,
  X,
} from 'lucide-vue-next';
import { PROVIDERS } from '@/lib/llm/providers';
import {
  getProviderKey,
  setProviderKey,
  removeProviderKey,
  type ProviderId,
  type ProviderKeyConfig,
} from '@/lib/storage/keys';
import {
  getSettings,
  updateDefaultModel,
  updateTranslateTargetLanguage,
  SUPPORTED_LANGUAGES,
  type ModelConfig,
} from '@/lib/storage/settings';
import {
  getPromptLibrary,
  createFolder,
  updateFolder,
  deleteFolder,
  createPrompt,
  updatePrompt,
  deletePrompt,
  type PromptLibrary,
  type PromptFolder,
  type Prompt,
} from '@/lib/storage/prompts';
import {
  getHistory,
  clearHistory,
  deleteHistoryEntry,
  type HistoryEntry,
} from '@/lib/storage/history';

type TabId = 'settings' | 'prompts' | 'history';

const activeTab = ref<TabId>('settings');

// Settings state
interface ProviderState {
  isOpen: boolean;
  apiKey: string;
  showKey: boolean;
  isSaving: boolean;
  hasKey: boolean;
  resourceName?: string;
  deploymentName?: string;
}

const providers = ref<Record<ProviderId, ProviderState>>({
  openai: { isOpen: false, apiKey: '', showKey: false, isSaving: false, hasKey: false },
  anthropic: { isOpen: false, apiKey: '', showKey: false, isSaving: false, hasKey: false },
  google: { isOpen: false, apiKey: '', showKey: false, isSaving: false, hasKey: false },
  azure: { isOpen: false, apiKey: '', showKey: false, isSaving: false, hasKey: false, resourceName: '', deploymentName: '' },
});

const defaultModel = ref<ModelConfig>({
  providerId: 'openai',
  modelId: 'gpt-4o',
  isCustom: false,
});

const customModelId = ref('');
const translateTargetLanguage = ref('English');
const saveSuccess = ref(false);

// Prompts state
const promptLibrary = ref<PromptLibrary>({ folders: [], prompts: [] });
const expandedFolders = ref<Set<string>>(new Set());
const isLoadingPrompts = ref(true);

const showFolderModal = ref(false);
const editingFolder = ref<PromptFolder | null>(null);
const folderName = ref('');

const showPromptModal = ref(false);
const editingPrompt = ref<Prompt | null>(null);
const promptForm = ref({
  title: '',
  folderId: null as string | null,
  template: '',
});

// History state
const historyEntries = ref<HistoryEntry[]>([]);
const expandedHistoryIds = ref<Set<string>>(new Set());
const isLoadingHistory = ref(true);

// Computed
const uncategorizedPrompts = computed(() =>
  promptLibrary.value.prompts.filter((p) => !p.folderId)
);

function getPromptsInFolder(folderId: string) {
  return promptLibrary.value.prompts.filter((p) => p.folderId === folderId);
}

// Settings functions
async function loadSettings() {
  for (const providerId of ['openai', 'anthropic', 'google', 'azure'] as ProviderId[]) {
    const key = await getProviderKey(providerId);
    if (key) {
      providers.value[providerId].hasKey = true;
      if (providerId === 'azure' && 'resourceName' in key) {
        providers.value[providerId].resourceName = key.resourceName;
        providers.value[providerId].deploymentName = key.deploymentName;
      }
    }
  }

  const settings = await getSettings();
  defaultModel.value = settings.defaultModel;
  if (settings.defaultModel.isCustom) {
    customModelId.value = settings.defaultModel.modelId;
  }
  translateTargetLanguage.value = settings.translateTargetLanguage || 'English';
}

async function saveApiKey(providerId: ProviderId) {
  const state = providers.value[providerId];
  if (!state.apiKey && providerId !== 'azure') return;

  state.isSaving = true;

  try {
    let config: ProviderKeyConfig[typeof providerId];

    if (providerId === 'azure') {
      config = {
        apiKey: state.apiKey,
        resourceName: state.resourceName || '',
        deploymentName: state.deploymentName || '',
      } as ProviderKeyConfig['azure'];
    } else {
      config = { apiKey: state.apiKey } as ProviderKeyConfig[typeof providerId];
    }

    await setProviderKey(providerId, config);
    state.hasKey = true;
    state.apiKey = '';
  } finally {
    state.isSaving = false;
  }
}

async function removeApiKey(providerId: ProviderId) {
  await removeProviderKey(providerId);
  providers.value[providerId].hasKey = false;
  providers.value[providerId].apiKey = '';
  if (providerId === 'azure') {
    providers.value[providerId].resourceName = '';
    providers.value[providerId].deploymentName = '';
  }
}

function toggleProvider(providerId: ProviderId) {
  providers.value[providerId].isOpen = !providers.value[providerId].isOpen;
}

function getProviderInfo(providerId: ProviderId) {
  return PROVIDERS.find((p) => p.id === providerId);
}

async function saveDefaultModel() {
  const model: ModelConfig = {
    providerId: defaultModel.value.providerId,
    modelId: defaultModel.value.isCustom ? customModelId.value : defaultModel.value.modelId,
    isCustom: defaultModel.value.isCustom,
  };

  await updateDefaultModel(model);
  await updateTranslateTargetLanguage(translateTargetLanguage.value);
  saveSuccess.value = true;
  setTimeout(() => {
    saveSuccess.value = false;
  }, 2000);
}

// Prompts functions
async function loadPrompts() {
  isLoadingPrompts.value = true;
  promptLibrary.value = await getPromptLibrary();
  isLoadingPrompts.value = false;
}

function toggleFolder(folderId: string) {
  if (expandedFolders.value.has(folderId)) {
    expandedFolders.value.delete(folderId);
  } else {
    expandedFolders.value.add(folderId);
  }
}

function openFolderModal(folder?: PromptFolder) {
  editingFolder.value = folder || null;
  folderName.value = folder?.name || '';
  showFolderModal.value = true;
}

async function saveFolderModal() {
  if (!folderName.value.trim()) return;

  if (editingFolder.value) {
    await updateFolder(editingFolder.value.id, folderName.value.trim());
  } else {
    await createFolder(folderName.value.trim());
  }

  await loadPrompts();
  showFolderModal.value = false;
}

async function handleDeleteFolder(folder: PromptFolder) {
  const promptCount = getPromptsInFolder(folder.id).length;
  const message = promptCount > 0
    ? `Delete folder "${folder.name}" and ${promptCount} prompt(s) inside?`
    : `Delete folder "${folder.name}"?`;

  if (confirm(message)) {
    await deleteFolder(folder.id);
    await loadPrompts();
  }
}

function openPromptModal(prompt?: Prompt) {
  editingPrompt.value = prompt || null;
  promptForm.value = {
    title: prompt?.title || '',
    folderId: prompt?.folderId || null,
    template: prompt?.template || '',
  };
  showPromptModal.value = true;
}

async function savePromptModal() {
  if (!promptForm.value.title.trim() || !promptForm.value.template.trim()) return;

  if (editingPrompt.value) {
    await updatePrompt(editingPrompt.value.id, {
      title: promptForm.value.title.trim(),
      folderId: promptForm.value.folderId,
      template: promptForm.value.template.trim(),
    });
  } else {
    await createPrompt({
      title: promptForm.value.title.trim(),
      folderId: promptForm.value.folderId,
      template: promptForm.value.template.trim(),
    });
  }

  await loadPrompts();
  showPromptModal.value = false;
}

async function handleDeletePrompt(prompt: Prompt) {
  if (confirm(`Delete prompt "${prompt.title}"?`)) {
    await deletePrompt(prompt.id);
    await loadPrompts();
  }
}

// History functions
async function loadHistory() {
  isLoadingHistory.value = true;
  historyEntries.value = await getHistory();
  isLoadingHistory.value = false;
}

function toggleHistoryEntry(id: string) {
  if (expandedHistoryIds.value.has(id)) {
    expandedHistoryIds.value.delete(id);
  } else {
    expandedHistoryIds.value.add(id);
  }
}

async function handleDeleteHistory(id: string) {
  await deleteHistoryEntry(id);
  await loadHistory();
}

async function handleClearHistory() {
  if (confirm('Clear all history? This cannot be undone.')) {
    await clearHistory();
    await loadHistory();
  }
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function truncate(text: string, length: number): string {
  return text.length > length ? text.slice(0, length) + '...' : text;
}

onMounted(() => {
  loadSettings();
  loadPrompts();
  loadHistory();
});
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-8">
    <div class="max-w-2xl mx-auto px-4">
      <header class="mb-6">
        <h1 class="text-2xl font-bold text-gray-900">Potlot Settings</h1>
        <p class="text-gray-500 mt-1">Configure your AI providers and preferences</p>
      </header>

      <!-- Tabs -->
      <div class="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg">
        <button
          v-for="tab in [
            { id: 'settings' as TabId, label: 'Settings', icon: Settings },
            { id: 'prompts' as TabId, label: 'Prompts', icon: BookOpen },
            { id: 'history' as TabId, label: 'History', icon: Clock },
          ]"
          :key="tab.id"
          class="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-colors"
          :class="activeTab === tab.id
            ? 'bg-white text-gray-900 shadow-sm'
            : 'text-gray-600 hover:text-gray-900'"
          @click="activeTab = tab.id"
        >
          <component :is="tab.icon" class="w-4 h-4" />
          {{ tab.label }}
        </button>
      </div>

      <!-- Settings Tab -->
      <template v-if="activeTab === 'settings'">
        <section class="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
          <div class="px-6 py-4 border-b border-gray-100">
            <h2 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Key class="w-5 h-5 text-gray-400" />
              API Keys
            </h2>
          </div>

          <div class="divide-y divide-gray-100">
            <div
              v-for="provider in PROVIDERS"
              :key="provider.id"
              class="px-6 py-4"
            >
              <button
                class="w-full flex items-center justify-between"
                @click="toggleProvider(provider.id)"
              >
                <div class="flex items-center gap-3">
                  <span class="font-medium text-gray-900">{{ provider.name }}</span>
                  <span
                    v-if="providers[provider.id].hasKey"
                    class="flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full"
                  >
                    <Check class="w-3 h-3" />
                    Configured
                  </span>
                </div>
                <component
                  :is="providers[provider.id].isOpen ? ChevronUp : ChevronDown"
                  class="w-5 h-5 text-gray-400"
                />
              </button>

              <div
                v-if="providers[provider.id].isOpen"
                class="mt-4 space-y-3"
              >
                <div v-if="providers[provider.id].hasKey" class="flex items-center gap-2 p-3 bg-green-50 rounded-lg">
                  <Check class="w-4 h-4 text-green-600" />
                  <span class="text-sm text-green-700">API key is configured</span>
                  <button
                    class="ml-auto text-sm text-red-600 hover:text-red-700"
                    @click="removeApiKey(provider.id)"
                  >
                    Remove
                  </button>
                </div>

                <div v-else class="space-y-3">
                  <div class="relative">
                    <input
                      v-model="providers[provider.id].apiKey"
                      :type="providers[provider.id].showKey ? 'text' : 'password'"
                      :placeholder="`Enter your ${provider.name} API key`"
                      class="w-full px-4 py-2.5 pr-10 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
                    />
                    <button
                      type="button"
                      class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      @click="providers[provider.id].showKey = !providers[provider.id].showKey"
                    >
                      <component
                        :is="providers[provider.id].showKey ? EyeOff : Eye"
                        class="w-4 h-4"
                      />
                    </button>
                  </div>

                  <template v-if="provider.id === 'azure'">
                    <input
                      v-model="providers[provider.id].resourceName"
                      type="text"
                      placeholder="Azure Resource Name"
                      class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
                    />
                    <input
                      v-model="providers[provider.id].deploymentName"
                      type="text"
                      placeholder="Deployment Name"
                      class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
                    />
                  </template>

                  <button
                    class="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm disabled:opacity-50"
                    :disabled="!providers[provider.id].apiKey || providers[provider.id].isSaving"
                    @click="saveApiKey(provider.id)"
                  >
                    <Save class="w-4 h-4" />
                    {{ providers[provider.id].isSaving ? 'Saving...' : 'Save API Key' }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="bg-white rounded-xl shadow-sm border border-gray-200">
          <div class="px-6 py-4 border-b border-gray-100">
            <h2 class="text-lg font-semibold text-gray-900">Default Model</h2>
          </div>

          <div class="px-6 py-4 space-y-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Provider</label>
              <select
                v-model="defaultModel.providerId"
                class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
              >
                <option
                  v-for="provider in PROVIDERS"
                  :key="provider.id"
                  :value="provider.id"
                >
                  {{ provider.name }}
                </option>
              </select>
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Model</label>
              <select
                v-if="!defaultModel.isCustom && getProviderInfo(defaultModel.providerId)?.models.length"
                v-model="defaultModel.modelId"
                class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
              >
                <option
                  v-for="model in getProviderInfo(defaultModel.providerId)?.models"
                  :key="model.id"
                  :value="model.id"
                >
                  {{ model.name }}
                </option>
              </select>
              <input
                v-else
                v-model="customModelId"
                type="text"
                placeholder="Enter custom model ID"
                class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
              />
            </div>

            <div class="flex items-center gap-2">
              <input
                id="customModel"
                v-model="defaultModel.isCustom"
                type="checkbox"
                class="w-4 h-4 rounded border-gray-300 text-blue-500 focus:ring-blue-400"
              />
              <label for="customModel" class="text-sm text-gray-600">Use custom model ID</label>
            </div>

            <div class="pt-4 border-t border-gray-100">
              <label class="block text-sm font-medium text-gray-700 mb-2">Translate Target Language</label>
              <select
                v-model="translateTargetLanguage"
                class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
              >
                <option
                  v-for="lang in SUPPORTED_LANGUAGES"
                  :key="lang"
                  :value="lang"
                >
                  {{ lang }}
                </option>
              </select>
              <p class="mt-1.5 text-xs text-gray-500">Language used for the "Translate" quick action</p>
            </div>

            <div class="flex items-center gap-3">
              <button
                class="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm"
                @click="saveDefaultModel"
              >
                <Save class="w-4 h-4" />
                Save Settings
              </button>
              <span
                v-if="saveSuccess"
                class="flex items-center gap-1 text-sm text-green-600"
              >
                <Check class="w-4 h-4" />
                Saved!
              </span>
            </div>
          </div>
        </section>
      </template>

      <!-- Prompts Tab -->
      <template v-else-if="activeTab === 'prompts'">
        <section class="bg-white rounded-xl shadow-sm border border-gray-200">
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <BookOpen class="w-5 h-5 text-gray-400" />
              Prompt Library
            </h2>
            <div class="flex gap-2">
              <button
                class="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                @click="openFolderModal()"
              >
                <FolderOpen class="w-4 h-4" />
                Add Folder
              </button>
              <button
                class="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                @click="openPromptModal()"
              >
                <Plus class="w-4 h-4" />
                Add Prompt
              </button>
            </div>
          </div>

          <div v-if="isLoadingPrompts" class="px-6 py-8 text-center text-gray-500">
            Loading...
          </div>

          <div v-else-if="promptLibrary.folders.length === 0 && promptLibrary.prompts.length === 0" class="px-6 py-8 text-center text-gray-500">
            <BookOpen class="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>No prompts yet. Create your first prompt!</p>
          </div>

          <div v-else class="divide-y divide-gray-100">
            <!-- Folders -->
            <div
              v-for="folder in promptLibrary.folders"
              :key="folder.id"
              class="px-6 py-3"
            >
              <div class="flex items-center gap-2">
                <button
                  class="flex items-center gap-2 flex-1 text-left"
                  @click="toggleFolder(folder.id)"
                >
                  <component
                    :is="expandedFolders.has(folder.id) ? ChevronDown : ChevronUp"
                    class="w-4 h-4 text-gray-400 rotate-180"
                  />
                  <FolderOpen class="w-4 h-4 text-yellow-500" />
                  <span class="font-medium text-gray-900">{{ folder.name }}</span>
                  <span class="text-xs text-gray-400">({{ getPromptsInFolder(folder.id).length }})</span>
                </button>
                <button
                  class="p-1 text-gray-400 hover:text-gray-600"
                  @click="openFolderModal(folder)"
                >
                  <Edit class="w-4 h-4" />
                </button>
                <button
                  class="p-1 text-gray-400 hover:text-red-600"
                  @click="handleDeleteFolder(folder)"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>

              <div
                v-if="expandedFolders.has(folder.id)"
                class="mt-2 ml-6 space-y-2"
              >
                <div
                  v-for="prompt in getPromptsInFolder(folder.id)"
                  :key="prompt.id"
                  class="flex items-start gap-2 p-3 bg-gray-50 rounded-lg"
                >
                  <div class="flex-1 min-w-0">
                    <p class="font-medium text-gray-900 text-sm">{{ prompt.title }}</p>
                    <p class="text-xs text-gray-500 truncate">{{ truncate(prompt.template, 80) }}</p>
                  </div>
                  <button
                    class="p-1 text-gray-400 hover:text-gray-600"
                    @click="openPromptModal(prompt)"
                  >
                    <Edit class="w-4 h-4" />
                  </button>
                  <button
                    class="p-1 text-gray-400 hover:text-red-600"
                    @click="handleDeletePrompt(prompt)"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                </div>
                <p
                  v-if="getPromptsInFolder(folder.id).length === 0"
                  class="text-sm text-gray-400 italic"
                >
                  No prompts in this folder
                </p>
              </div>
            </div>

            <!-- Uncategorized prompts -->
            <div
              v-for="prompt in uncategorizedPrompts"
              :key="prompt.id"
              class="px-6 py-3"
            >
              <div class="flex items-start gap-2">
                <div class="flex-1 min-w-0">
                  <p class="font-medium text-gray-900 text-sm">{{ prompt.title }}</p>
                  <p class="text-xs text-gray-500 truncate">{{ truncate(prompt.template, 100) }}</p>
                </div>
                <button
                  class="p-1 text-gray-400 hover:text-gray-600"
                  @click="openPromptModal(prompt)"
                >
                  <Edit class="w-4 h-4" />
                </button>
                <button
                  class="p-1 text-gray-400 hover:text-red-600"
                  @click="handleDeletePrompt(prompt)"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </template>

      <!-- History Tab -->
      <template v-else-if="activeTab === 'history'">
        <section class="bg-white rounded-xl shadow-sm border border-gray-200">
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Clock class="w-5 h-5 text-gray-400" />
              History
            </h2>
            <button
              v-if="historyEntries.length > 0"
              class="flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-600 hover:text-red-700 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
              @click="handleClearHistory"
            >
              <Trash2 class="w-4 h-4" />
              Clear All
            </button>
          </div>

          <div v-if="isLoadingHistory" class="px-6 py-8 text-center text-gray-500">
            Loading...
          </div>

          <div v-else-if="historyEntries.length === 0" class="px-6 py-8 text-center text-gray-500">
            <Clock class="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>No history yet. Start using Potlot to see your interactions here.</p>
          </div>

          <div v-else class="divide-y divide-gray-100">
            <div
              v-for="entry in historyEntries"
              :key="entry.id"
              class="px-6 py-4"
            >
              <div class="flex items-start gap-3">
                <div
                  class="p-2 rounded-lg"
                  :class="entry.actionType === 'quick-action' ? 'bg-purple-50' : 'bg-blue-50'"
                >
                  <component
                    :is="entry.actionType === 'quick-action' ? Zap : MessageSquare"
                    class="w-4 h-4"
                    :class="entry.actionType === 'quick-action' ? 'text-purple-500' : 'text-blue-500'"
                  />
                </div>

                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 mb-1">
                    <span
                      v-if="entry.actionName"
                      class="text-sm font-medium text-gray-900"
                    >
                      {{ entry.actionName }}
                    </span>
                    <span
                      v-else
                      class="text-sm font-medium text-gray-900"
                    >
                      Chat
                    </span>
                    <span class="text-xs text-gray-400">{{ formatDate(entry.timestamp) }}</span>
                  </div>

                  <p class="text-sm text-gray-600 mb-1">
                    <span class="text-gray-400">Input:</span> {{ truncate(entry.inputExcerpt, 80) }}
                  </p>

                  <button
                    class="text-xs text-blue-500 hover:text-blue-600"
                    @click="toggleHistoryEntry(entry.id)"
                  >
                    {{ expandedHistoryIds.has(entry.id) ? 'Hide output' : 'Show output' }}
                  </button>

                  <div
                    v-if="expandedHistoryIds.has(entry.id)"
                    class="mt-2 p-3 bg-gray-50 rounded-lg text-sm text-gray-700 whitespace-pre-wrap"
                  >
                    {{ entry.output }}
                  </div>
                </div>

                <button
                  class="p-1 text-gray-400 hover:text-red-600"
                  @click="handleDeleteHistory(entry.id)"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </template>

      <footer class="mt-8 text-center text-sm text-gray-400">
        Potlot v1.0.0
      </footer>
    </div>

    <!-- Folder Modal -->
    <div
      v-if="showFolderModal"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      @click.self="showFolderModal = false"
    >
      <div class="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">
            {{ editingFolder ? 'Edit Folder' : 'New Folder' }}
          </h3>
          <button
            class="text-gray-400 hover:text-gray-600"
            @click="showFolderModal = false"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <input
          v-model="folderName"
          type="text"
          placeholder="Folder name"
          class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm mb-4"
          @keyup.enter="saveFolderModal"
        />

        <div class="flex justify-end gap-2">
          <button
            class="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
            @click="showFolderModal = false"
          >
            Cancel
          </button>
          <button
            class="px-4 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
            :disabled="!folderName.trim()"
            @click="saveFolderModal"
          >
            {{ editingFolder ? 'Save' : 'Create' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Prompt Modal -->
    <div
      v-if="showPromptModal"
      class="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      @click.self="showPromptModal = false"
    >
      <div class="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">
            {{ editingPrompt ? 'Edit Prompt' : 'New Prompt' }}
          </h3>
          <button
            class="text-gray-400 hover:text-gray-600"
            @click="showPromptModal = false"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              v-model="promptForm.title"
              type="text"
              placeholder="Prompt title"
              class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Folder (optional)</label>
            <select
              v-model="promptForm.folderId"
              class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm"
            >
              <option :value="null">No folder</option>
              <option
                v-for="folder in promptLibrary.folders"
                :key="folder.id"
                :value="folder.id"
              >
                {{ folder.name }}
              </option>
            </select>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Template</label>
            <textarea
              v-model="promptForm.template"
              rows="6"
              placeholder="Enter your prompt template...&#10;Use {{text}} as a placeholder for selected text."
              class="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-sm resize-none"
            />
          </div>
        </div>

        <div class="flex justify-end gap-2 mt-6">
          <button
            class="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
            @click="showPromptModal = false"
          >
            Cancel
          </button>
          <button
            class="px-4 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
            :disabled="!promptForm.title.trim() || !promptForm.template.trim()"
            @click="savePromptModal"
          >
            {{ editingPrompt ? 'Save' : 'Create' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
