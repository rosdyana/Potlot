import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';

export type TabId = 'quick-actions' | 'history' | 'chat';

const TOOLTIP_WIDTH = 100;
const TOOLTIP_HEIGHT = 40;
const VIEWPORT_PADDING = 10;

export const useUIStore = defineStore('ui', () => {
  const isVisible = ref(false);
  const isTooltipVisible = ref(false);
  const activeTab = ref<TabId>('quick-actions');

  const tooltipPosition = ref({ x: 0, y: 0 });
  const modalPosition = ref<{ x: number; y: number } | null>(null);
  const modalSize = ref<{ width: number; height: number } | null>(null);

  const selectionRect = ref<DOMRect | null>(null);
  const activeElement = shallowRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  function showTooltip(rect: DOMRect, element?: HTMLInputElement | HTMLTextAreaElement | null) {
    selectionRect.value = rect;
    activeElement.value = element || null;

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let x = rect.left + rect.width / 2;
    let y = rect.bottom + 8;

    if (x - TOOLTIP_WIDTH / 2 < VIEWPORT_PADDING) {
      x = VIEWPORT_PADDING + TOOLTIP_WIDTH / 2;
    } else if (x + TOOLTIP_WIDTH / 2 > viewportWidth - VIEWPORT_PADDING) {
      x = viewportWidth - VIEWPORT_PADDING - TOOLTIP_WIDTH / 2;
    }

    if (y + TOOLTIP_HEIGHT > viewportHeight - VIEWPORT_PADDING) {
      y = rect.top - TOOLTIP_HEIGHT - 8;
    }

    if (y < VIEWPORT_PADDING) {
      y = VIEWPORT_PADDING;
    }

    tooltipPosition.value = { x, y };
    isTooltipVisible.value = true;
  }

  function hideTooltip() {
    isTooltipVisible.value = false;
    selectionRect.value = null;
  }

  function showModal() {
    isTooltipVisible.value = false;
    isVisible.value = true;
    activeTab.value = 'quick-actions';
  }

  function hideModal() {
    isVisible.value = false;
    activeElement.value = null;
  }

  function toggle() {
    if (isVisible.value) {
      hideModal();
    } else {
      showModal();
    }
  }

  function setActiveTab(tab: TabId) {
    activeTab.value = tab;
  }

  function updateModalPosition(x: number, y: number) {
    modalPosition.value = { x, y };
  }

  function updateModalSize(width: number, height: number) {
    modalSize.value = { width, height };
  }

  function resetModalPosition() {
    modalPosition.value = null;
  }

  return {
    isVisible,
    isTooltipVisible,
    activeTab,
    tooltipPosition,
    modalPosition,
    modalSize,
    selectionRect,
    activeElement,
    showTooltip,
    hideTooltip,
    showModal,
    hideModal,
    toggle,
    setActiveTab,
    updateModalPosition,
    updateModalSize,
    resetModalPosition,
  };
});
