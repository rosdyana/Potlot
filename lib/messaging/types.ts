import type { ProviderId } from '../storage/keys';
import type { ModelMessage } from 'ai';

export const STREAM_PORT_NAME = 'potlot-stream';

export interface StartStreamMessage {
  type: 'START_STREAM';
  payload: {
    requestId: string;
    providerId: ProviderId;
    modelId: string;
    messages: ModelMessage[];
    temperature?: number;
    maxOutputTokens?: number;
  };
}

export interface AbortStreamMessage {
  type: 'ABORT_STREAM';
  payload: {
    requestId: string;
  };
}

export type ContentToBackgroundMessage = StartStreamMessage | AbortStreamMessage;

export interface TokenMessage {
  type: 'TOKEN';
  payload: {
    requestId: string;
    token: string;
  };
}

export interface StreamDoneMessage {
  type: 'DONE';
  payload: {
    requestId: string;
    usage?: {
      promptTokens: number;
      completionTokens: number;
    };
  };
}

export interface StreamErrorMessage {
  type: 'ERROR';
  payload: {
    requestId: string;
    error: string;
    code?: string;
  };
}

export type BackgroundToContentMessage = TokenMessage | StreamDoneMessage | StreamErrorMessage;

export interface GetProviderKeysRequest {
  type: 'GET_PROVIDER_KEYS';
}

export interface GetProviderKeysResponse {
  type: 'GET_PROVIDER_KEYS_RESPONSE';
  payload: {
    hasOpenAI: boolean;
    hasAnthropic: boolean;
    hasGoogle: boolean;
    hasAzure: boolean;
  };
}

export interface GetSettingsRequest {
  type: 'GET_SETTINGS';
}

export interface GetSettingsResponse {
  type: 'GET_SETTINGS_RESPONSE';
  payload: {
    defaultProviderId: ProviderId;
    defaultModelId: string;
  };
}

export interface OpenOptionsPageRequest {
  type: 'OPEN_OPTIONS_PAGE';
}

export type OneShotRequest =
  | GetProviderKeysRequest
  | GetSettingsRequest
  | OpenOptionsPageRequest;

export type OneShotResponse = GetProviderKeysResponse | GetSettingsResponse;

export type QuickActionType =
  | 'fix-grammar'
  | 'rewrite'
  | 'summarize'
  | 'change-tone-professional'
  | 'change-tone-casual'
  | 'change-tone-friendly'
  | 'translate'
  | 'explain'
  | 'custom';

export interface QuickAction {
  id: QuickActionType;
  label: string;
  icon: string;
  systemPrompt: string;
}

export const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'fix-grammar',
    label: 'Fix Grammar',
    icon: 'spell-check',
    systemPrompt:
      'Fix any grammar, spelling, and punctuation errors in the following text. Keep the original meaning and style intact. Only output the corrected text, nothing else.',
  },
  {
    id: 'rewrite',
    label: 'Rewrite',
    icon: 'pen-line',
    systemPrompt:
      'Rewrite the following text to make it clearer and more concise while preserving the original meaning. Only output the rewritten text, nothing else.',
  },
  {
    id: 'summarize',
    label: 'Summarize',
    icon: 'file-text',
    systemPrompt:
      'Summarize the following text in a few sentences, capturing the key points. Only output the summary, nothing else.',
  },
  {
    id: 'change-tone-professional',
    label: 'Professional',
    icon: 'briefcase',
    systemPrompt:
      'Rewrite the following text in a professional, formal tone suitable for business communication. Only output the rewritten text, nothing else.',
  },
  {
    id: 'change-tone-casual',
    label: 'Casual',
    icon: 'coffee',
    systemPrompt:
      'Rewrite the following text in a casual, relaxed tone. Only output the rewritten text, nothing else.',
  },
  {
    id: 'change-tone-friendly',
    label: 'Friendly',
    icon: 'smile',
    systemPrompt:
      'Rewrite the following text in a warm, friendly tone. Only output the rewritten text, nothing else.',
  },
  {
    id: 'translate',
    label: 'Translate',
    icon: 'languages',
    systemPrompt:
      'Translate the following text to English. If it is already in English, translate it to the language that seems most appropriate based on context clues, or default to Spanish. Only output the translation, nothing else.',
  },
  {
    id: 'explain',
    label: 'Explain',
    icon: 'lightbulb',
    systemPrompt:
      'Explain the following text in simple terms that anyone can understand. Break down complex concepts if needed.',
  },
];
