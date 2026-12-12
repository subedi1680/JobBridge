import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  envDir: process.env.VITE_PORTFOLIO_GUEST === "true" ? false : undefined,
  plugins: [react()],
  server: {
    proxy: process.env.VITE_PORTFOLIO_GUEST === "true" ? { "/api": "http://127.0.0.1:5011" } : undefined,
    historyApiFallback: true,
  },
});
