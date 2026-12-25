import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative URLs work under any GitHub Pages project path.
  base: "./",
  plugins: [vue(), tailwindcss()],
});
