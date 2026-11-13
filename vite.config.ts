import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// BASE_PATH is set by the GitHub Pages workflow ("/cijenko/"); locally the app runs at "/".
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  test: {
    include: ['importer/**/*.test.ts', 'src/**/*.test.ts'],
  },
})
