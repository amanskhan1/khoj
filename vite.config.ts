import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { attachDialogueMiddleware } from './server/ai-dialogue.mjs'
import { attachPlatformMiddleware } from './server/platform.mjs'

function attachAdminRewrite(middlewares: { use: (fn: (req: { url?: string }, res: unknown, next: () => void) => void) => void }) {
  middlewares.use((req, _res, next) => {
    if (req.url && (req.url === '/admin' || req.url === '/admin/' || req.url.startsWith('/admin?'))) {
      req.url = req.url.replace(/^\/admin\/?/, '/admin.html')
    }
    next()
  })
}

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        admin: 'admin.html',
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'khoj-ai-dialogue',
      configureServer(server) {
        attachAdminRewrite(server.middlewares)
        attachPlatformMiddleware(server.middlewares)
        attachDialogueMiddleware(server.middlewares)
      },
      configurePreviewServer(server) {
        attachAdminRewrite(server.middlewares)
        attachPlatformMiddleware(server.middlewares)
        attachDialogueMiddleware(server.middlewares)
      },
    },
  ],
})
