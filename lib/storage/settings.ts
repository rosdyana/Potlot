import { storage } from '#imports';
import type { ProviderId } from './keys';

export interface ModelConfig {
  providerId: ProviderId;
  modelId: string;
  isCustom: boolean;
}

export interface UISettings {
  modalPosition: { x: number; y: number } | null;
  modalSize: { width: number; height: number } | null;
}

export interface PotlotSettings {
  defaultModel: ModelConfig;
  ui: UISettings;
  translateTargetLanguage: string;
}

const DEFAULT_SETTINGS: PotlotSettings = {
  defaultModel: {
    providerId: 'openai',
    modelId: 'gpt-4o',
    isCustom: false,
  },
  ui: {
    modalPosition: null,
    modalSize: null,
  },
  translateTargetLanguage: 'English',
};

export const potlotSettings = storage.defineItem<PotlotSettings>(
  'sync:potlot.settings',
  { fallback: DEFAULT_SETTINGS }
);

export async function getSettings(): Promise<PotlotSettings> {
  return potlotSettings.getValue();
}

export async function updateSettings(
  partial: Partial<PotlotSettings>
): Promise<void> {
  const current = await potlotSettings.getValue();
  await potlotSettings.setValue({ ...current, ...partial });
}

export async function updateDefaultModel(model: ModelConfig): Promise<void> {
  const current = await potlotSettings.getValue();
  await potlotSettings.setValue({ ...current, defaultModel: model });
}

export async function updateUISettings(ui: Partial<UISettings>): Promise<void> {
  const current = await potlotSettings.getValue();
  await potlotSettings.setValue({
    ...current,
    ui: { ...current.ui, ...ui },
  });
}

export async function updateTranslateTargetLanguage(language: string): Promise<void> {
  const current = await potlotSettings.getValue();
  await potlotSettings.setValue({ ...current, translateTargetLanguage: language });
}

export const SUPPORTED_LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Italian',
  'Portuguese',
  'Dutch',
  'Russian',
  'Chinese (Simplified)',
  'Chinese (Traditional)',
  'Japanese',
  'Korean',
  'Arabic',
  'Hindi',
  'Indonesian',
  'Thai',
  'Vietnamese',
  'Turkish',
  'Polish',
  'Swedish',
] as const;
