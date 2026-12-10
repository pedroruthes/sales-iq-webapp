import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(root, './src'),
    },
  },
  server: {
    port: 5173,
    warmup: {
      clientFiles: [
        './src/main.tsx',
        './src/App.tsx',
        './src/components/layout/AppShell.tsx',
        './src/pages/LoginPage.tsx',
        './src/pages/dashboard/DashboardHome.tsx',
      ],
    },
  },
  optimizeDeps: {
    // Serve requests while deps finish bundling (avoids blocking "ready" for ~40s)
    holdUntilCrawlEnd: false,
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react-router',
      'react-router-dom',
      '@tanstack/react-query',
      'axios',
      'clsx',
      'tailwind-merge',
      'lucide-react',
      'date-fns',
      'date-fns/locale',
      'zustand',
      // recharts precisa ser pré-empacotado: suas deps (react-redux, use-sync-external-store,
      // react-is) são CJS e quebram no navegador se servidas sem conversão para ESM
      'recharts',
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('recharts')) return 'vendor-charts'
          if (id.includes('lucide-react')) return 'vendor-icons'
          if (id.includes('date-fns')) return 'vendor-date'
          if (id.includes('@tanstack/react-query')) return 'vendor-query'
          if (
            id.includes('react-dom') ||
            id.includes('react-router') ||
            id.includes('/react/') ||
            id.includes('\\react\\')
          ) {
            return 'vendor-react'
          }
        },
      },
    },
  },
})
