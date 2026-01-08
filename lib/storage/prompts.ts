import { storage } from '#imports';

export interface Prompt {
  id: string;
  folderId: string | null;
  title: string;
  template: string;
  createdAt: number;
  updatedAt: number;
}

export interface PromptFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface PromptLibrary {
  folders: PromptFolder[];
  prompts: Prompt[];
}

const DEFAULT_LIBRARY: PromptLibrary = {
  folders: [],
  prompts: [],
};

export const promptLibrary = storage.defineItem<PromptLibrary>(
  'sync:potlot.prompts',
  { fallback: DEFAULT_LIBRARY }
);

export async function getPromptLibrary(): Promise<PromptLibrary> {
  return promptLibrary.getValue();
}

export async function createFolder(name: string): Promise<PromptFolder> {
  const lib = await promptLibrary.getValue();
  const folder: PromptFolder = {
    id: crypto.randomUUID(),
    name,
    createdAt: Date.now(),
  };
  await promptLibrary.setValue({
    ...lib,
    folders: [...lib.folders, folder],
  });
  return folder;
}

export async function updateFolder(
  id: string,
  name: string
): Promise<void> {
  const lib = await promptLibrary.getValue();
  await promptLibrary.setValue({
    ...lib,
    folders: lib.folders.map((f) => (f.id === id ? { ...f, name } : f)),
  });
}

export async function deleteFolder(id: string): Promise<void> {
  const lib = await promptLibrary.getValue();
  await promptLibrary.setValue({
    folders: lib.folders.filter((f) => f.id !== id),
    prompts: lib.prompts.filter((p) => p.folderId !== id),
  });
}

export async function createPrompt(
  data: Pick<Prompt, 'folderId' | 'title' | 'template'>
): Promise<Prompt> {
  const lib = await promptLibrary.getValue();
  const prompt: Prompt = {
    ...data,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await promptLibrary.setValue({
    ...lib,
    prompts: [...lib.prompts, prompt],
  });
  return prompt;
}

export async function updatePrompt(
  id: string,
  data: Partial<Pick<Prompt, 'folderId' | 'title' | 'template'>>
): Promise<void> {
  const lib = await promptLibrary.getValue();
  await promptLibrary.setValue({
    ...lib,
    prompts: lib.prompts.map((p) =>
      p.id === id ? { ...p, ...data, updatedAt: Date.now() } : p
    ),
  });
}

export async function deletePrompt(id: string): Promise<void> {
  const lib = await promptLibrary.getValue();
  await promptLibrary.setValue({
    ...lib,
    prompts: lib.prompts.filter((p) => p.id !== id),
  });
}
