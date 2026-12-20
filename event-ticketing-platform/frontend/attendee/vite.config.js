import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Locked to 5174 to match backend CORS configuration
    port: 5174,
    strictPort: true,
  },
});
