import { defineConfig, type ViteDevServer, type PreviewServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { portalApi } from "./server/api.mjs";

function mount(server: ViteDevServer | PreviewServer) {
  server.middlewares.use("/api/dev", portalApi(true));
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "selene-console",
      configureServer: mount,
      configurePreviewServer: mount,
    },
  ],
  build: { rollupOptions: { input: ["index.html", "dev/index.html"] } },
});
