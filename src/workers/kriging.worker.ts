import { train, predict } from "../utils/kriging";
import type { KrigingRequest, KrigingResponse } from "../types";
self.onmessage = (event: MessageEvent<KrigingRequest>): void => {
  const { id, points, size } = event.data;
  try {
    const model = train(points);
    const data = new Float32Array(size * size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        data[y * size + x] = predict(x / (size - 1), y / (size - 1), model);
    const response: KrigingResponse = { id, size, data };
    self.postMessage(response, { transfer: [data.buffer] });
  } catch (error: unknown) {
    const response: KrigingResponse = {
      id,
      size,
      error: error instanceof Error ? error.message : "插值失败",
    };
    self.postMessage(response);
  }
};
