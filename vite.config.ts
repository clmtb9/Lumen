import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

function normalizeBasePath(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed === "/") {
    return "/";
  }
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  const base = normalizeBasePath(env.VITE_BASE_PATH);

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["icons/lumen-icon.svg", "icons/icon-192.png", "icons/icon-512.png"],
        manifest: {
          id: base,
          name: "Lumen — Lecture calme & traçable",
          short_name: "Lumen",
          description:
            "PWA personnelle de veille vérifiée, dossiers longs et parcours de cours, hors-ligne et local-first.",
          lang: "fr",
          start_url: base,
          scope: base,
          display: "standalone",
          background_color: "#0E0E10",
          theme_color: "#0E0E10",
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
  };
});
