export function useWebGPU(): { supported: boolean; label: string } {
  const supported = "gpu" in navigator;
  return {
    supported,
    label: supported
      ? "WebGPU API 可用 · 当前使用 WebGL2"
      : "当前浏览器未提供 WebGPU API",
  };
}
