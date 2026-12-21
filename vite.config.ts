import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  // Honour a port assigned via the PORT env var (e.g. the preview harness).
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 5174,
    strictPort: !!process.env.PORT,
  },
})
