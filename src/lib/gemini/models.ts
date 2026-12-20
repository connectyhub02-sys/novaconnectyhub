export const defaultGeminiModel = "gemini-3.8-flash";
export const defaultGeminiTtsModel = "gemini-3.8-flash-tts";

// Google desligou ou redireciona estes modelos; todos os agentes usam o padrão atual
// (mesmo preço do 3.6). Atualizado em 19/12/2026 pela tabela oficial de descontinuação.
const modelReplacements: Record<string, string> = {
  "gemini-2.5-flash": defaultGeminiModel,
  "gemini-2.5-pro": defaultGeminiModel,
  "gemini-3.5-flash": defaultGeminiModel,
  "gemini-3.6-flash": defaultGeminiModel,
  "gemini-3.7-flash": defaultGeminiModel,
  // Vozes desligadas pelo Google em 30/01/2027.
  "gemini-2.5-flash-preview-tts": defaultGeminiTtsModel,
  "gemini-2.5-pro-preview-tts": defaultGeminiTtsModel,
  "gemini-3.1-flash-tts-preview": defaultGeminiTtsModel,
};

export function normalizeGeminiModel(value: string | null | undefined) {
  const model = normalizeGeminiModelId(value);

  if (!model) {
    return defaultGeminiModel;
  }

  return modelReplacements[model] ?? model;
}

export function getGeminiModelReplacement(value: string | null | undefined) {
  const model = normalizeGeminiModelId(value);
  return model ? modelReplacements[model] ?? null : null;
}

/**
 * Thinking shares the output token limit. Without a level, Gemini 3 thinks at its
 * default (high) and short JSON tasks run out of room before answering. Pass the
 * same model id used in the request URL.
 */
export function geminiLowThinkingConfig(modelId: string | null | undefined) {
  const model = normalizeGeminiModelId(modelId);
  if (/^gemini-3(?:[.-]|$)/.test(model)) return { thinkingConfig: { thinkingLevel: "LOW" } };
  if (/^gemini-2\.5(?:[.-]|$)/.test(model) && !model.includes("tts")) return { thinkingConfig: { thinkingBudget: 1024 } };
  return {};
}

export function normalizeGeminiModelId(value: string | null | undefined) {
  return (value ?? "").trim().replace(/^models\//, "");
}
