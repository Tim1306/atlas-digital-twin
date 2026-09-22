import axios from "axios";
import { ref } from "vue";
export const pendingRequests = ref(0);
let session = () => "";
export function setSessionProvider(provider: () => string): void {
  session = provider;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
    public canceled = false,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 10000,
});
client.interceptors.request.use((config) => {
  pendingRequests.value++;
  const id = session();
  if (id) config.headers.set("X-Demo-Session", id);
  return config;
});
client.interceptors.response.use(
  (response) => {
    pendingRequests.value = Math.max(0, pendingRequests.value - 1);
    return response;
  },
  (error: unknown) => {
    pendingRequests.value = Math.max(0, pendingRequests.value - 1);
    return Promise.reject(
      axios.isAxiosError(error)
        ? new ApiError(
            error.message,
            error.response?.status,
            axios.isCancel(error),
          )
        : new ApiError(
            error instanceof Error ? error.message : "Request failed",
          ),
    );
  },
);
export async function request<T>(
  url: string,
  signal?: AbortSignal,
): Promise<T> {
  return (await client.get<T>(url, { signal })).data;
}
