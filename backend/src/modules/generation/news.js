import { z } from "zod";

export const newsOperations = ["news_sources", "news_draft"];

const webUrl = z.url().refine((value) => {
  const url = new URL(value);
  return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
});
const source = z.object({
  url: webUrl,
  title: z.string().trim().min(1).max(350),
  publisher: z.string().trim().min(1).max(150),
  evidence: z.string().trim().min(1).max(2400),
});
export const newsSources = z.object({ sources: z.array(source).max(8) });
export const newsDraft = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().min(1).max(600),
  paragraphs: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(2500),
        references: z.array(z.number().int().min(1).max(8)).min(1).max(8),
      }),
    )
    .min(2)
    .max(12),
});

export function validateNewsResult(task, response, mock) {
  if (task.operation === "news_sources") {
    const { sources } = newsSources.parse(response.data);
    const allowed = new Set([
      ...task.input.context.sources.map(({ url }) => url),
      ...(mock ? [] : (response.sourceUrls ?? [])),
    ]);
    const confirmed = new Map();
    for (const item of sources) {
      if (allowed.has(item.url) && !confirmed.has(item.url)) confirmed.set(item.url, item);
    }
    if (!confirmed.size)
      throw Object.assign(new Error("Nenhuma fonte verificável"), { code: "NEWS_NO_SOURCES" });
    return { sources: [...confirmed.values()] };
  }

  const draft = newsDraft.parse(response.data);
  if (
    draft.paragraphs.some(({ references }) =>
      references.some((index) => index > task.input.context.sources.length),
    )
  )
    throw Object.assign(new Error("Referência fora das fontes aprovadas"), {
      code: "PROVIDER_INVALID_OUTPUT",
    });
  return draft;
}
