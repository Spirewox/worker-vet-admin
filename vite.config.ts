import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(async ({ command, mode }) => {
  const env = loadEnv(mode, process.cwd())
  // The AI features run in worker-vet-be (spec 7 S5). The old dev-server AI plugin is gone, so no
  // build or dev server ever calls an AI service from here.
  // Sample data must never reach a deployed build.
  if (command === 'build' && (env.VITE_USE_MOCKS === 'true' || process.env.VITE_USE_MOCKS === 'true')) {
    throw new Error('VITE_USE_MOCKS=true is for local review only. Remove it to build.')
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    // Honour a port assigned via the PORT env var (e.g. the preview harness).
    server: {
      port: process.env.PORT ? Number(process.env.PORT) : 5174,
      strictPort: !!process.env.PORT,
    },
  }
})
