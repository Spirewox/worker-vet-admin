import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(async ({ command, mode }) => {
  // VITE_AI_LOCAL=true in .env.local lets the sample data use the real AI.
  const localAi = command === 'serve' && loadEnv(mode, process.cwd()).VITE_AI_LOCAL === 'true'
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(localAi ? [(await import('./server/dev.ts')).localAi()] : []),
    ],
    // Honour a port assigned via the PORT env var (e.g. the preview harness).
    server: {
      port: process.env.PORT ? Number(process.env.PORT) : 5174,
      strictPort: !!process.env.PORT,
    },
  }
})
