import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { viteStaticCopy } from "vite-plugin-static-copy";
export default defineConfig(({ command }) => ({
  base: "./",
  server: { port: 5173, strictPort: true },
  plugins: [
    vue(),
    viteStaticCopy({
      targets: ["Workers", "ThirdParty", "Assets", "Widgets"].map((name) => ({
        src: `node_modules/cesium/Build/Cesium/${name}`,
        dest: "cesium",
      })),
    }),
  ],
  define: {
    CESIUM_BASE_URL: JSON.stringify("./cesium/"),
    ...(command === "build"
      ? { "import.meta.env.VITE_CESIUM_ION_TOKEN": JSON.stringify("") }
      : {}),
  },
  build: {
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: { manualChunks: { cesium: ["cesium"], three: ["three"] } },
    },
  },
}));
