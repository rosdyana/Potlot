<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Settings, Key, Check, AlertCircle, Keyboard } from 'lucide-vue-next';
import { getProviderKey, type ProviderId } from '@/lib/storage/keys';
import { browser } from 'wxt/browser';

const hasAnyKey = ref(false);
const configuredProviders = ref<string[]>([]);
const isLoading = ref(true);

onMounted(async () => {
  const providers: ProviderId[] = ['openai', 'anthropic', 'google', 'azure'];
  const configured: string[] = [];

  for (const id of providers) {
    const key = await getProviderKey(id);
    if (key) {
      configured.push(id);
    }
  }

  configuredProviders.value = configured;
  hasAnyKey.value = configured.length > 0;
  isLoading.value = false;
});

function openOptions() {
  browser.runtime.openOptionsPage();
}
</script>

<template>
  <div class="w-72 p-4 bg-white">
    <header class="flex items-center gap-2 mb-4">
      <div class="w-8 h-8 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center">
        <span class="text-white font-bold text-sm">P</span>
      </div>
      <div>
        <h1 class="font-semibold text-gray-900">Potlot</h1>
        <p class="text-xs text-gray-500">AI Text Assistant</p>
      </div>
    </header>

    <div v-if="isLoading" class="py-4 text-center text-gray-400 text-sm">
      Loading...
    </div>

    <template v-else>
      <div
        class="p-3 rounded-lg mb-3"
        :class="hasAnyKey ? 'bg-green-50' : 'bg-amber-50'"
      >
        <div class="flex items-center gap-2">
          <component
            :is="hasAnyKey ? Check : AlertCircle"
            class="w-4 h-4"
            :class="hasAnyKey ? 'text-green-600' : 'text-amber-600'"
          />
          <span
            class="text-sm font-medium"
            :class="hasAnyKey ? 'text-green-700' : 'text-amber-700'"
          >
            {{ hasAnyKey ? 'Ready to use' : 'Setup required' }}
          </span>
        </div>
        <p class="text-xs mt-1" :class="hasAnyKey ? 'text-green-600' : 'text-amber-600'">
          <template v-if="hasAnyKey">
            {{ configuredProviders.length }} provider(s) configured
          </template>
          <template v-else>
            Add an API key to get started
          </template>
        </p>
      </div>

      <div class="space-y-2 mb-4">
        <div class="flex items-center gap-2 text-xs text-gray-500">
          <Keyboard class="w-3.5 h-3.5" />
          <span>Select text or press <kbd class="px-1.5 py-0.5 bg-gray-100 rounded text-gray-700 font-mono">Alt+W</kbd></span>
        </div>
      </div>

      <button
        class="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
        @click="openOptions"
      >
        <Settings class="w-4 h-4" />
        Open Settings
      </button>
    </template>

    <p class="text-center text-xs text-gray-400 mt-4">v1.0.0</p>
  </div>
</template>
