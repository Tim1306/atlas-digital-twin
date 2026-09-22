import { createMockRepositories } from "./mock/generator";
import { createHttpRepositories } from "./http";
export const dataSource = import.meta.env.VITE_DATA_SOURCE || "mock";
if (!["mock", "http"].includes(dataSource))
  throw new Error("VITE_DATA_SOURCE must be mock or http");
export const repositories =
  dataSource === "http" ? createHttpRepositories() : createMockRepositories();
