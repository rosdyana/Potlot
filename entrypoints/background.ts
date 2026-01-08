import { browser, type Browser } from 'wxt/browser';
import {
  STREAM_PORT_NAME,
  type ContentToBackgroundMessage,
  type BackgroundToContentMessage,
  type OneShotRequest,
  type GetProviderKeysResponse,
  type GetSettingsResponse,
} from '@/lib/messaging';
import { streamCompletion } from '@/lib/llm';
import { getProviderKey } from '@/lib/storage/keys';
import { getSettings } from '@/lib/storage/settings';

const activeStreams = new Map<string, AbortController>();

async function handleStreamRequest(
  port: Browser.runtime.Port,
  message: ContentToBackgroundMessage
): Promise<void> {
  if (message.type === 'START_STREAM') {
    const { requestId, providerId, modelId, messages, temperature, maxOutputTokens } =
      message.payload;

    const keyConfig = await getProviderKey(providerId);
    if (!keyConfig) {
      const errorMsg: BackgroundToContentMessage = {
        type: 'ERROR',
        payload: {
          requestId,
          error: `No API key configured for ${providerId}`,
          code: 'NO_API_KEY',
        },
      };
      port.postMessage(errorMsg);
      return;
    }

    const abortController = new AbortController();
    activeStreams.set(requestId, abortController);

    try {
      const stream = streamCompletion(
        { providerId, modelId, messages, temperature, maxOutputTokens },
        keyConfig,
        abortController.signal
      );

      for await (const chunk of stream) {
        if (abortController.signal.aborted) break;

        if (chunk.type === 'token') {
          const tokenMsg: BackgroundToContentMessage = {
            type: 'TOKEN',
            payload: { requestId, token: chunk.token },
          };
          port.postMessage(tokenMsg);
        } else if (chunk.type === 'done') {
          const doneMsg: BackgroundToContentMessage = {
            type: 'DONE',
            payload: { requestId, usage: chunk.usage },
          };
          port.postMessage(doneMsg);
        }
      }
    } catch (err) {
      if (!abortController.signal.aborted) {
        const errorMsg: BackgroundToContentMessage = {
          type: 'ERROR',
          payload: {
            requestId,
            error: err instanceof Error ? err.message : 'Unknown error',
          },
        };
        port.postMessage(errorMsg);
      }
    } finally {
      activeStreams.delete(requestId);
    }
  } else if (message.type === 'ABORT_STREAM') {
    const { requestId } = message.payload;
    const controller = activeStreams.get(requestId);
    if (controller) {
      controller.abort();
      activeStreams.delete(requestId);
    }
  }
}

function handleOneShotMessage(
  message: OneShotRequest,
  sendResponse: (response: GetProviderKeysResponse | GetSettingsResponse | { ok: true }) => void
): boolean {
  if (message.type === 'GET_PROVIDER_KEYS') {
    Promise.all([
      getProviderKey('openai'),
      getProviderKey('anthropic'),
      getProviderKey('google'),
      getProviderKey('azure'),
    ]).then(([openai, anthropic, google, azure]) => {
      const response: GetProviderKeysResponse = {
        type: 'GET_PROVIDER_KEYS_RESPONSE',
        payload: {
          hasOpenAI: !!openai,
          hasAnthropic: !!anthropic,
          hasGoogle: !!google,
          hasAzure: !!azure,
        },
      };
      sendResponse(response);
    });
    return true;
  }

  if (message.type === 'GET_SETTINGS') {
    getSettings().then((settings) => {
      const response: GetSettingsResponse = {
        type: 'GET_SETTINGS_RESPONSE',
        payload: {
          defaultProviderId: settings.defaultModel.providerId,
          defaultModelId: settings.defaultModel.modelId,
        },
      };
      sendResponse(response);
    });
    return true;
  }

  if (message.type === 'OPEN_OPTIONS_PAGE') {
    browser.runtime.openOptionsPage();
    sendResponse({ ok: true });
    return false;
  }

  return false;
}

export default defineBackground(() => {
  browser.runtime.onConnect.addListener((port) => {
    if (port.name !== STREAM_PORT_NAME) return;

    port.onMessage.addListener((message: ContentToBackgroundMessage) => {
      handleStreamRequest(port, message);
    });

    port.onDisconnect.addListener(() => {
      activeStreams.forEach((controller) => controller.abort());
      activeStreams.clear();
    });
  });

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    return handleOneShotMessage(message as OneShotRequest, sendResponse);
  });

  browser.commands.onCommand.addListener((command) => {
    if (command === 'open-potlot') {
      browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
        const tab = tabs[0];
        if (tab?.id) {
          browser.tabs.sendMessage(tab.id, { type: 'TOGGLE_POTLOT' });
        }
      });
    }
  });
});
