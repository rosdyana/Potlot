<script setup lang="ts">
import { useChatStore, useUIStore } from '@/stores';
import Tooltip from './Tooltip.vue';
import Modal from './Modal.vue';

const chatStore = useChatStore();
const uiStore = useUIStore();
</script>

<template>
  <div class="potlot-root">
    <Tooltip
      v-if="uiStore.isTooltipVisible"
      :position="uiStore.tooltipPosition"
      @open-modal="uiStore.showModal()"
    />
    <Modal
      v-if="uiStore.isVisible"
      @close="uiStore.hideModal()"
    />
  </div>
</template>

<style>
.potlot-root {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 2147483647;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
</style>
