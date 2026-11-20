import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createApi } from "./server/api.mjs";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "dayzero-sqlite",
      configureServer(server) {
        const api = createApi();
        server.middlewares.use(api.handle);
        server.httpServer?.once("close", api.close);
      },
    },
  ],
  server: { host: "127.0.0.1" },
});
