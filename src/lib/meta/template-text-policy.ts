export function templateSignature(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") throw new Error("Escreva a assinatura em texto simples.");
  const text = value.trim();
  if (text.length > 60 || /[{}*_~`\r\n\u0000-\u001f]/.test(text))
    throw new Error("Use até 60 caracteres na assinatura, sem variáveis, formatação ou quebras de linha.");
  return text;
}

/** Carousels have BODY + CAROUSEL; their signature must be part of the approved BODY. */
export function templateBodyWithSignature(text: string, signature: string, format: string) {
  return format === "carousel" && signature.trim() ? `${text.trimEnd()}\n\n_${signature.trim()}_` : text;
}

export type TextSelection = {start: number; end: number};
export type TextFormat = "bold" | "italic" | "strike" | "mono" | "bullets" | "numbers" | "quote";
export function formatTemplateText(text: string, selection: TextSelection, format: TextFormat) {
  const start = Math.max(0, Math.min(selection.start, text.length));
  const end = Math.max(start, Math.min(selection.end, text.length));
  const marks = {bold: "*", italic: "_", strike: "~", mono: "```"};
  if (format in marks) {
    const mark = marks[format as keyof typeof marks], selected = text.slice(start, end) || "texto";
    const surrounded = start >= mark.length && text.slice(start - mark.length, start) === mark && text.slice(end, end + mark.length) === mark;
    if (surrounded) return {text: text.slice(0, start - mark.length) + selected + text.slice(end + mark.length), start: start - mark.length, end: start - mark.length + selected.length};
    return {text: text.slice(0, start) + mark + selected + mark + text.slice(end), start: start + mark.length, end: start + mark.length + selected.length};
  }
  const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  // A selection ending at the beginning of the next line does not include that line.
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const found = text.indexOf("\n", last), lineEnd = found === -1 ? text.length : found;
  const lines = text.slice(lineStart, lineEnd).split("\n");
  const matches = format === "bullets" ? /^[-*] / : format === "numbers" ? /^\d+\. / : /^> /;
  const remove = lines.every(line => matches.test(line));
  const changed = lines.map((line, index) => {
    const clean = line.replace(/^(?:[-*]|\d+\.|>) /, "");
    return remove ? clean : `${format === "bullets" ? "- " : format === "numbers" ? `${index + 1}. ` : "> "}${clean || "texto"}`;
  }).join("\n");
  return {text: text.slice(0, lineStart) + changed + text.slice(lineEnd), start: lineStart, end: lineStart + changed.length};
}
