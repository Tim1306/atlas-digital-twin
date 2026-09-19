/** 逆序释放已取得的资源；单项失败不能阻止剩余资源释放。 */
export function createCleanupStack() {
  const callbacks: (() => void)[] = [];
  return {
    add: (callback: () => void): void => {
      callbacks.push(callback);
    },
    dispose: (): void => {
      for (const callback of callbacks.splice(0).reverse()) {
        try {
          callback();
        } catch (error) {
          console.error("资源释放失败", error);
        }
      }
    },
  };
}
