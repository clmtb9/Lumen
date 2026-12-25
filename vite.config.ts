import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/lumen-icon.svg", "icons/icon-192.png", "icons/icon-512.png"],
      manifest: {
        name: "Lumen — Lecture calme & traçable",
        short_name: "Lumen",
        description:
          "PWA personnelle de veille vérifiée, dossiers longs et parcours de cours, hors-ligne et local-first.",
        lang: "fr",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#FAF8F4",
        theme_color: "#2C4C42",
        icons: [
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "icons/lumen-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,json,webmanifest}"],
        runtimeCaching: [],
      },
    }),
  ],
});
