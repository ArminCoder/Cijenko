import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base: the app uses hash routing, so it works under any path (GitHub Pages, a subfolder, a phone app WebView).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    include: ['importer/**/*.test.ts', 'src/**/*.test.ts'],
  },
})
