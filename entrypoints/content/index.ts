import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { browser } from 'wxt/browser';
import App from '@/components/content/App.vue';
import { useChatStore, useUIStore } from '@/stores';
import './style.css';

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',

  async main(ctx) {
    const ui = await createShadowRootUi(ctx, {
      name: 'potlot-ui',
      position: 'inline',
      anchor: 'body',
      append: 'first',
      mode: 'open',
      onMount: (container) => {
        const pinia = createPinia();
        const app = createApp(App);
        app.use(pinia);
        app.mount(container);

        const chatStore = useChatStore(pinia);
        const uiStore = useUIStore(pinia);

        chatStore.loadSettings();

        document.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('selectionchange', handleSelectionChange);

        browser.runtime.onMessage.addListener((message: { type: string }) => {
          if (message.type === 'TOGGLE_POTLOT') {
            // If modal is visible and we're closing it, clear the state
            if (uiStore.isVisible) {
              chatStore.clearSelectedText();
              chatStore.clearSessionHistory();
            }
            uiStore.toggle();
          }
        });

        function getSelectedTextFromInput(element: HTMLInputElement | HTMLTextAreaElement): string | null {
          const start = element.selectionStart;
          const end = element.selectionEnd;
          if (start !== null && end !== null && start !== end) {
            return element.value.substring(start, end);
          }
          return null;
        }

        function isInsidePotlot(target: EventTarget | null): boolean {
          if (!target || !(target instanceof Node)) return false;
          let node: Node | null = target;
          while (node) {
            if (node instanceof Element && node.tagName.toLowerCase() === 'potlot-ui') {
              return true;
            }
            node = node.parentNode || (node as ShadowRoot).host || null;
          }
          return false;
        }

        function handleMouseUp(e: MouseEvent) {
          if (isInsidePotlot(e.target)) return;

          setTimeout(() => {
            const target = e.target as HTMLElement;
            let text: string | null = null;
            let rect: DOMRect | null = null;
            let inputElement: HTMLInputElement | HTMLTextAreaElement | null = null;

            if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
              text = getSelectedTextFromInput(target);
              if (text) {
                inputElement = target;
                const start = target.selectionStart ?? 0;
                const end = target.selectionEnd ?? 0;
                const tempSpan = document.createElement('span');
                tempSpan.style.cssText = window.getComputedStyle(target).cssText;
                tempSpan.style.position = 'absolute';
                tempSpan.style.visibility = 'hidden';
                tempSpan.style.whiteSpace = 'pre';
                tempSpan.textContent = target.value.substring(0, end);
                document.body.appendChild(tempSpan);
                const targetRect = target.getBoundingClientRect();
                rect = new DOMRect(
                  targetRect.left + 10,
                  targetRect.top + targetRect.height / 2,
                  targetRect.width - 20,
                  20
                );
                document.body.removeChild(tempSpan);
              }
            } else {
              const selection = window.getSelection();
              if (selection && !selection.isCollapsed && selection.toString().trim()) {
                text = selection.toString().trim();
                const range = selection.getRangeAt(0);
                rect = range.getBoundingClientRect();
              }
            }

            if (!text || text.length < 2 || !rect) {
              uiStore.hideTooltip();
              return;
            }

            chatStore.setSelectedText(text.trim());
            uiStore.showTooltip(rect, inputElement);
          }, 10);
        }

        function handleSelectionChange() {
          if (uiStore.isTooltipVisible || uiStore.isVisible) return;
          
          const selection = window.getSelection();
          if (!selection || selection.isCollapsed) {
            uiStore.hideTooltip();
          }
        }

        return app;
      },
      onRemove: (app) => {
        app?.unmount();
        document.removeEventListener('mouseup', () => {});
        document.removeEventListener('selectionchange', () => {});
      },
    });

    ui.mount();
  },
});
