import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    name: 'Potlot',
    description: 'AI-powered writing assistant with multi-provider support',
    permissions: ['storage', 'activeTab'],
    commands: {
      'open-potlot': {
        suggested_key: {
          default: 'Alt+W',
          mac: 'MacCtrl+W',
        },
        description: 'Open Potlot overlay',
      },
    },
    host_permissions: [
      'https://api.openai.com/*',
      'https://api.anthropic.com/*',
      'https://generativelanguage.googleapis.com/*',
      'https://*.openai.azure.com/*',
    ],
  },
});
