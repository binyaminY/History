import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react(), VitePWA({
    manifest:false, injectRegister:false,
    workbox:{
      skipWaiting:true,
      clientsClaim:true,
      globPatterns:["**/*.{html,js,css,png,jpg,webp,svg,webmanifest}"],
      navigateFallbackDenylist:[/^\/api\//,/^\/privacy\.html/]}
  })],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: "calendar", test: /constants\/calendar\.json$/ }] } },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://localhost:3001", changeOrigin: true },
    },
  },
});
