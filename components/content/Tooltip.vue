<script setup lang="ts">
import { Sparkles } from 'lucide-vue-next';

defineProps<{
  position: { x: number; y: number };
}>();

const emit = defineEmits<{
  'open-modal': [];
}>();
</script>

<template>
  <div
    class="fixed flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-full shadow-lg cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-xl hover:border-potlot-300"
    :style="{
      left: `${position.x}px`,
      top: `${position.y}px`,
      transform: 'translateX(-50%)',
    }"
    @click="emit('open-modal')"
  >
    <Sparkles class="w-4 h-4 text-potlot-500" />
    <span class="text-sm font-medium text-gray-700">Potlot</span>
  </div>
</template>
