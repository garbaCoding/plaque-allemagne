import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: "Plaques d'Europe",
        short_name: "Plaques",
        description: "Photographie une plaque : pays et ville d'origine sur la carte",
        theme_color: "#1f5fd1",
        background_color: "#e9ecef",
        display: "standalone",
        start_url: ".",
        icons: [
          {
            src: "icons/icon-192x192.png",
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: "icons/icon-512x512.png",
            sizes: "512x512",
            type: "image/png"
          }
        ]
      }
    })
  ],
  // En dev, l'API tourne à part : npm start (port 8787).
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
})
