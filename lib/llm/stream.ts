import { streamText, type ModelMessage, type LanguageModel } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createAzure } from '@ai-sdk/azure';
import type { ProviderId, ProviderKeyConfig } from '../storage/keys';

export interface StreamRequest {
  providerId: ProviderId;
  modelId: string;
  messages: ModelMessage[];
  temperature?: number;
  maxOutputTokens?: number;
}

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: (usage?: { promptTokens: number; completionTokens: number }) => void;
  onError: (error: Error) => void;
}

function createModel(
  providerId: ProviderId,
  modelId: string,
  keyConfig: ProviderKeyConfig[typeof providerId]
): LanguageModel {
  switch (providerId) {
    case 'openai': {
      const config = keyConfig as ProviderKeyConfig['openai'];
      const provider = createOpenAI({ apiKey: config.apiKey });
      return provider(modelId);
    }
    case 'anthropic': {
      const config = keyConfig as ProviderKeyConfig['anthropic'];
      const provider = createAnthropic({ apiKey: config.apiKey });
      return provider(modelId);
    }
    case 'google': {
      const config = keyConfig as ProviderKeyConfig['google'];
      const provider = createGoogleGenerativeAI({ apiKey: config.apiKey });
      return provider(modelId);
    }
    case 'azure': {
      const config = keyConfig as ProviderKeyConfig['azure'];
      const provider = createAzure({
        apiKey: config.apiKey,
        resourceName: config.resourceName,
      });
      return provider(config.deploymentName);
    }
    default:
      throw new Error(`Unknown provider: ${providerId}`);
  }
}

export async function* streamCompletion(
  request: StreamRequest,
  keyConfig: ProviderKeyConfig[StreamRequest['providerId']],
  abortSignal?: AbortSignal
): AsyncGenerator<
  | { type: 'token'; token: string }
  | { type: 'done'; usage?: { promptTokens: number; completionTokens: number } }
> {
  const model = createModel(request.providerId, request.modelId, keyConfig);

  const result = streamText({
    model,
    messages: request.messages,
    temperature: request.temperature,
    maxOutputTokens: request.maxOutputTokens,
    abortSignal,
  });

  for await (const chunk of result.textStream) {
    yield { type: 'token', token: chunk };
  }

  const usage = await result.usage;
  yield {
    type: 'done',
    usage: usage
      ? {
          promptTokens: usage.inputTokens ?? 0,
          completionTokens: usage.outputTokens ?? 0,
        }
      : undefined,
  };
}
