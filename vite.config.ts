import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: { enabled: false },
      manifest: {
        name: '読書管理',
        short_name: '読書管理',
        description: '読みたい本と読んだ本を管理する本棚アプリ',
        theme_color: '#9f6045',
        background_color: '#f8f4f0',
        lang: 'ja',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/book-app-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      },
      includeAssets: ['favicon.svg', 'book-app-icon.svg'],
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff,woff2,ttf,svg,png,ico}'],
        navigateFallback: 'index.html',
        // Do not cache Supabase REST, Auth, or other remote API traffic.
        runtimeCaching: [],
      },
    }),
  ],
})
