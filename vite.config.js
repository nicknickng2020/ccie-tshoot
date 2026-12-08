import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base works on both root domains (Vercel/Netlify) and subpaths (GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react()],
})
