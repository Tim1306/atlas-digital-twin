/** 给外部服务设定等待上限；资源销毁仍由调用者处理迟到结果。 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms = 45000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("在线资源等待超时，请稍后重试")),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
