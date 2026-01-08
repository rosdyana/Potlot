import { storage } from '#imports';

export type ProviderId = 'openai' | 'anthropic' | 'google' | 'azure';

export interface OpenAIKeyConfig {
  apiKey: string;
}

export interface AnthropicKeyConfig {
  apiKey: string;
}

export interface GoogleKeyConfig {
  apiKey: string;
}

export interface AzureKeyConfig {
  apiKey: string;
  resourceName: string;
  deploymentName: string;
}

export type ProviderKeyConfig = {
  openai: OpenAIKeyConfig;
  anthropic: AnthropicKeyConfig;
  google: GoogleKeyConfig;
  azure: AzureKeyConfig;
};

export const openaiKey = storage.defineItem<OpenAIKeyConfig | null>(
  'local:potlot.keys.openai',
  { fallback: null }
);

export const anthropicKey = storage.defineItem<AnthropicKeyConfig | null>(
  'local:potlot.keys.anthropic',
  { fallback: null }
);

export const googleKey = storage.defineItem<GoogleKeyConfig | null>(
  'local:potlot.keys.google',
  { fallback: null }
);

export const azureKey = storage.defineItem<AzureKeyConfig | null>(
  'local:potlot.keys.azure',
  { fallback: null }
);

export const providerKeys = {
  openai: openaiKey,
  anthropic: anthropicKey,
  google: googleKey,
  azure: azureKey,
} as const;

export async function getProviderKey<T extends ProviderId>(
  providerId: T
): Promise<ProviderKeyConfig[T] | null> {
  return providerKeys[providerId].getValue() as Promise<ProviderKeyConfig[T] | null>;
}

export async function setProviderKey<T extends ProviderId>(
  providerId: T,
  config: ProviderKeyConfig[T]
): Promise<void> {
  await providerKeys[providerId].setValue(config as never);
}

export async function removeProviderKey(providerId: ProviderId): Promise<void> {
  await providerKeys[providerId].removeValue();
}
