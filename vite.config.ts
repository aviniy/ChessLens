import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    license: { fileName: 'licenses/DEPENDENCY-LICENSES.md' },
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'chart', test: /node_modules[\\/]chart\.js[\\/]/ }] } },
    },
  },
  test: { include: ['src/**/*.test.ts'] },
})
