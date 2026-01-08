import type { ProviderId } from "../storage/keys";

export interface ModelInfo {
  id: string;
  name: string;
  isDefault?: boolean;
}

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  models: ModelInfo[];
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "openai",
    name: "OpenAI",
    models: [
      { id: "gpt-4.1", name: "GPT-4.1", isDefault: true },
      { id: "gpt-4.1-mini", name: "GPT-4.1 Mini" },
      { id: "gpt-4.1-nano", name: "GPT-4.1 Nano" },
      { id: "gpt-4o", name: "GPT-4o" },
      { id: "gpt-4o-mini", name: "GPT-4o Mini" },
      { id: "o3", name: "o3" },
      { id: "o3-mini", name: "o3 Mini" },
      { id: "o1", name: "o1" },
      { id: "o1-mini", name: "o1 Mini" },
    ],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    models: [
      {
        id: "claude-sonnet-4-20250514",
        name: "Claude Sonnet 4",
        isDefault: true,
      },
      { id: "claude-4-5-sonnet-20250514", name: "Claude 4.5 Sonnet" },
      { id: "claude-4-5-opus-20250514", name: "Claude 4.5 Opus" },
      { id: "claude-3-5-sonnet-20241022", name: "Claude 3.5 Sonnet" },
      { id: "claude-3-5-haiku-20241022", name: "Claude 3.5 Haiku" },
      { id: "claude-3-opus-20240229", name: "Claude 3 Opus" },
    ],
  },
  {
    id: "google",
    name: "Google",
    models: [
      { id: "gemini-3-flash-preview", name: "Gemini 3 Flash", isDefault: true },
      { id: "gemini-3-pro-preview", name: "Gemini 3 Pro" },
      { id: "gemini-2.5-flash-preview-05-20", name: "Gemini 2.5 Flash" },
      { id: "gemini-2.5-pro-preview-05-06", name: "Gemini 2.5 Pro" },
      { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash" },
      { id: "gemini-2.0-flash-lite", name: "Gemini 2.0 Flash Lite" },
    ],
  },
  {
    id: "azure",
    name: "Azure OpenAI",
    models: [],
  },
];

export function getProviderInfo(
  providerId: ProviderId,
): ProviderInfo | undefined {
  return PROVIDERS.find((p) => p.id === providerId);
}

export function getDefaultModel(providerId: ProviderId): ModelInfo | undefined {
  const provider = getProviderInfo(providerId);
  if (!provider) return undefined;
  return provider.models.find((m) => m.isDefault) ?? provider.models[0];
}
