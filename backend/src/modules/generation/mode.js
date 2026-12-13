export function generationMode(config) {
  return config.AI_PROVIDER === "mock" && config.NODE_ENV === "test" ? "mock" : "openai";
}
