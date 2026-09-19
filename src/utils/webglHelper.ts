/** 确定性随机数让不同画质档的测试可比较。 */
export function seededRandom(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "资源加载失败";
}
