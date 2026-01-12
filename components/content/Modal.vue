<script setup lang="ts">
import { X, History, MessageSquare, Zap } from 'lucide-vue-next';
import { useChatStore, useUIStore } from '@/stores';
import QuickActions from './QuickActions.vue';
import HistoryTab from './HistoryTab.vue';
import ChatTab from './ChatTab.vue';

const chatStore = useChatStore();
const uiStore = useUIStore();

const emit = defineEmits<{
  close: [];
}>();

function handleBackdropClick(e: MouseEvent) {
  if (e.target === e.currentTarget) {
    emit('close');
  }
}
</script>

<template>
  <div
    class="fixed inset-0 flex items-center justify-center bg-black/30 backdrop-blur-sm"
    @click="handleBackdropClick"
  >
    <div
      class="flex flex-col w-[480px] h-[600px] bg-white rounded-2xl shadow-2xl overflow-hidden"
    >
      <header class="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <h1 class="text-lg font-semibold text-gray-900">Potlot</h1>
        <button
          class="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          @click="emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </header>

      <nav class="flex border-b border-gray-100">
        <button
          class="flex-1 flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium transition-colors"
          :class="
            uiStore.activeTab === 'quick-actions'
              ? 'text-potlot-600 border-b-2 border-potlot-500 bg-potlot-50/50'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          "
          @click="uiStore.setActiveTab('quick-actions')"
        >
          <Zap class="w-4 h-4" />
          Actions
        </button>
        <button
          class="flex-1 flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium transition-colors"
          :class="
            uiStore.activeTab === 'history'
              ? 'text-potlot-600 border-b-2 border-potlot-500 bg-potlot-50/50'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          "
          @click="uiStore.setActiveTab('history')"
        >
          <History class="w-4 h-4" />
          Results
        </button>
        <button
          class="flex-1 flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium transition-colors"
          :class="
            uiStore.activeTab === 'chat'
              ? 'text-potlot-600 border-b-2 border-potlot-500 bg-potlot-50/50'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          "
          @click="uiStore.setActiveTab('chat')"
        >
          <MessageSquare class="w-4 h-4" />
          Chat
        </button>
      </nav>

      <main class="flex-1 overflow-hidden">
        <QuickActions v-if="uiStore.activeTab === 'quick-actions'" />
        <HistoryTab v-else-if="uiStore.activeTab === 'history'" />
        <ChatTab v-else />
      </main>
    </div>
  </div>
</template>
