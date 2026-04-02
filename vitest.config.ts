/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'src/test/',
        'src/App.tsx',
        'src/crypto.ts',
        'src/main.tsx',
        'src/password.ts',
        'src/components/CredentialTable.tsx',
        'src/components/CredentialPanel.tsx',
        'src/components/FolderTree.tsx',
        'src/components/ui/table.tsx',
        'src/components/ui/ui/checkbox.tsx',
        'src/components/PasswordGeneratorModal.tsx',
        'src/components/RotationWizardModal.tsx',
        '**/*.d.ts',
        'dist/',
        'extension/',
        'scripts/',
        'offline.html',
        'service-worker.js',
        'index.html',
        'vite.config.ts',
        'vitest.config.ts',
        'postcss.config.js',
        'tailwind.config.js',
        'components.json',
        'eslint.config.js',
        '.eslintrc.json',
        'tsconfig.json'
      ]
    }
  },
})
