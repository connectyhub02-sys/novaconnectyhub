const protectedTokenPrefix = "__CONNECTYHUB_PROTECTED_TEXT_";
const scaledCurrencyPattern = /(?<![\p{L}\p{N}/])(?:R\$\s*)?(\d+(?:[,.]\d+)?)\s*(milh(?:ão|ões|ao|oes)|mil)\b(?:\s*(?:de\s+)?reais)?/giu;
function expandScaledCurrency(match: string, value: string, scale: string, offset: number, text: string) {
  const prefix = text.slice(Math.max(0, offset - 65), offset).split(/[.!?\n]/).at(-1) ?? "";
  const moneyContext = /R\$|reais/i.test(match) || text.trim() === match.trim()
    || /\b(?:custa|valor|preço|preco|investimento|orçamento|orcamento|pagar|pagamento|por|sai por)\s*(?:(?:é|de|até|ate|em|fica|vai|a partir de)\s*)?$/i.test(prefix.trim());
  if (!moneyContext) return match;
  const amount = Number(value.replace(",", ".")) * (scale.toLowerCase() === "mil" ? 1000 : 1000000);
  if (!Number.isFinite(amount) || amount >= 1e12) return match;
  return "R$ " + amount.toFixed(2).replace(".", ",");
}

const portugueseSignalPattern = /\b(?:voce|você|voces|vocês|vc|vcs|nao|não|tambem|também|tbm|tb|pq|qnd|oq|cmg|dps|td|mto|qto|vdd|pra|manda|mande|mandar|envia|enviar|quero|preciso|produto|agente|atendimento|cliente|pagamento|pix|cartao|cartão|credito|crédito|debito|débito|codigo|código|endereco|endereço|numero|número|confirmacao|confirmação|proximo|próximo|opcao|opção|opcoes|opções|preco|preço|orcamento|orçamento|duvida|dúvida)\b/i;
const englishSignalPattern = /\b(?:u|ur|pls|plz|thx|idk|btw)\b/i;
const strongEnglishSignalPattern = /\b(?:please|thanks|send me|when u|ur|pls|plz|thx|idk|btw|would you|could you)\b/i;
const spanishExplicitSignalPattern = /\b(?:xq|tmb|dnd)\b/i;
const lowercaseChatQPattern = /\bq\b/;

const portugueseAbbreviationRules: Array<[RegExp, string]> = [
  [/\bvoces\b/gi, "vocês"],
  [/\bvoce\b/gi, "você"],
  [/\bnao\b/gi, "não"],
  [/\bja\b/gi, "já"],
  [/\bso\b/g, "só"],
  [/\bSo\b/g, "Só"],
  [/\bate\b/gi, "até"],
  [/\bai\b/g, "aí"],
  [/\bAi\b/g, "Aí"],
  [/\btambem\b/gi, "também"],
  [/\baudio\b/gi, "áudio"],
  [/\bmidia\b/gi, "mídia"],
  [/\bbotao\b/gi, "botão"],
  [/\bbotoes\b/gi, "botões"],
  [/\bcartao\b/gi, "cartão"],
  [/\bcartoes\b/gi, "cartões"],
  [/\bcredito\b/gi, "crédito"],
  [/\bcreditos\b/gi, "créditos"],
  [/\bdebito\b/gi, "débito"],
  [/\bdebitos\b/gi, "débitos"],
  [/\bcodigo\b/gi, "código"],
  [/\bcodigos\b/gi, "códigos"],
  [/\bendereco\b/gi, "endereço"],
  [/\benderecos\b/gi, "endereços"],
  [/\breferencia\b/gi, "referência"],
  [/\breferencias\b/gi, "referências"],
  [/\bconfirmacao\b/gi, "confirmação"],
  [/\bintencao\b/gi, "intenção"],
  [/\bobjecao\b/gi, "objeção"],
  [/\bobjecoes\b/gi, "objeções"],
  [/\borcamento\b/gi, "orçamento"],
  [/\bmetodo\b/gi, "método"],
  [/\bmetodos\b/gi, "métodos"],
  [/\bopcoes\b/gi, "opções"],
  [/\bopcao\b/gi, "opção"],
  [/\bpagina\b/gi, "página"],
  [/\bpaginas\b/gi, "páginas"],
  [/\binformacoes\b/gi, "informações"],
  [/\binformacao\b/gi, "informação"],
  [/\bdemonstracao\b/gi, "demonstração"],
  [/\bduvida\b/gi, "dúvida"],
  [/\bduvidas\b/gi, "dúvidas"],
  [/\bnumero\b/gi, "número"],
  [/\bnumeros\b/gi, "números"],
  [/\bpropria\b/gi, "própria"],
  [/\bproprio\b/gi, "próprio"],
  [/\busuario\b/gi, "usuário"],
  [/\busuarios\b/gi, "usuários"],
  [/\bcomecar\b/gi, "começar"],
  [/\bpreco\b/gi, "preço"],
  [/\bprecos\b/gi, "preços"],
  [/\bseguranca\b/gi, "segurança"],
  [/\btecnico\b/gi, "técnico"],
  [/\btecnica\b/gi, "técnica"],
  [/\bnivel\b/gi, "nível"],
  [/\bproximo\b/gi, "próximo"],
  [/\bproximos\b/gi, "próximos"],
  [/\bproxima\b/gi, "próxima"],
  [/\bvcs\b/gi, "vocês"],
  [/\bvc\b/gi, "você"],
  [/\btbm\b/g, "também"],
  [/\bTbm\b/g, "Também"],
  [/\btb\b/g, "também"],
  [/\bTb\b/g, "Também"],
  [/\bpq\b/g, "porque"],
  [/\bPq\b/g, "Porque"],
  [/\bqnd\b/g, "quando"],
  [/\bQnd\b/g, "Quando"],
  [/\boq\b/g, "o que"],
  [/\bOq\b/g, "O que"],
  [/\bcmg\b/g, "comigo"],
  [/\bCmg\b/g, "Comigo"],
  [/\bdps\b/g, "depois"],
  [/\bDps\b/g, "Depois"],
  [/\btd\b/g, "tudo"],
  [/\bTd\b/g, "Tudo"],
  [/\bmto\b/g, "muito"],
  [/\bMto\b/g, "Muito"],
  [/\bqto\b/g, "quanto"],
  [/\bQto\b/g, "Quanto"],
  [/\bvdd\b/g, "verdade"],
  [/\bVdd\b/g, "Verdade"],
  [/\bpra\b/gi, "para"],
];

// Portuguese written without accents ("acao", "definicao", "voce") is read wrong by the voice and looks careless.
// Only applied when the text is clearly Portuguese: in Spanish "referencia" or "rapida" are correct as they are.
const portugueseOnlyPattern = /\b(?:voce|você|voces|vocês|nao|não|com|uma|muito|isso|tambem|também|entao|então|obrigad[oa]|nosso|nossa|pelo|pela|seu|sua|aqui|agora)\b|(?:ção|cao|ções|coes|ão)\b/i;
const spanishOnlyPattern = /\b(?:usted|ustedes|gracias|hola|muy|pero|cómo|está usted|información|opción|también es|qué)\b/i;

const portugueseAccentWords: Record<string, string> = {
  tambem: "também", alem: "além", porem: "porém", apos: "após", atraves: "através", ja: "já", ate: "até", so: "só",
  sao: "são", mao: "mão", maos: "mãos", pao: "pão", tao: "tão", vao: "vão", dao: "dão", mes: "mês", tres: "três",
  voce: "você", voces: "vocês", nao: "não", cafe: "café", saude: "saúde", agua: "água", forca: "força", forcas: "forças",
  servico: "serviço", servicos: "serviços", comeca: "começa", comecam: "começam", sera: "será", serao: "serão",
  rapido: "rápido", rapida: "rápida", rapidos: "rápidos", rapidas: "rápidas", pratico: "prático", pratica: "prática",
  praticos: "práticos", praticas: "práticas", unico: "único", unica: "única", unicos: "únicos", unicas: "únicas",
  otimo: "ótimo", otima: "ótima", otimos: "ótimos", otimas: "ótimas", maximo: "máximo", maxima: "máxima",
  minimo: "mínimo", minima: "mínima", ultimo: "último", ultima: "última", ultimos: "últimos", ultimas: "últimas",
  facil: "fácil", faceis: "fáceis", dificil: "difícil", dificeis: "difíceis", medico: "médico", medica: "médica",
  medicos: "médicos", basico: "básico", basica: "básica", classico: "clássico", classica: "clássica",
  especifico: "específico", especifica: "específica", eficacia: "eficácia", farmacia: "farmácia", anabolico: "anabólico",
  anabolica: "anabólica", anabolicos: "anabólicos", historico: "histórico", historia: "história", organico: "orgânico",
  metodo: "método", periodo: "período", credito: "crédito", debito: "débito", codigo: "código", pagina: "página",
  paginas: "páginas", video: "vídeo", videos: "vídeos", audio: "áudio", audios: "áudios", midia: "mídia",
  negocio: "negócio", negocios: "negócios", necessario: "necessário", necessaria: "necessária", horario: "horário",
  horarios: "horários", varios: "vários", varias: "várias", glicemico: "glicêmico", glicemica: "glicêmica",
  metabolico: "metabólico", metabolica: "metabólica", hormonio: "hormônio", hormonios: "hormônios",
  musculo: "músculo", musculos: "músculos", exercicio: "exercício", exercicios: "exercícios",
  calorico: "calórico", aminoacido: "aminoácido", aminoacidos: "aminoácidos",
  familia: "família", familias: "famílias", logica: "lógica", eletrico: "elétrico", plastico: "plástico",
  cientifico: "científico", beneficio: "benefício", beneficios: "benefícios", inicio: "início",
  inedito: "inédito", inedita: "inédita", tecnologico: "tecnológico", economico: "econômico", economica: "econômica",
  proprios: "próprios", proprias: "próprias", sabado: "sábado", amanha: "amanhã",
  manha: "manhã", ola: "olá", excelencia: "excelência", reposicao: "reposição",
  seguranca: "segurança", preco: "preço", precos: "preços", numero: "número", numeros: "números", duvida: "dúvida",
  duvidas: "dúvidas", usuario: "usuário", usuarios: "usuários", proximo: "próximo", proxima: "próxima",
  proximos: "próximos", proximas: "próximas", tecnico: "técnico", tecnica: "técnica", comecar: "começar",
  proprio: "próprio", propria: "própria", endereco: "endereço", orcamento: "orçamento", cartoes: "cartões",
};

const portugueseAccentSuffixRules: Array<[RegExp, string]> = [
  [/\b([a-z]+)coes\b/gi, "ções"],
  [/\b([a-z]+)cao\b/gi, "ção"],
  [/\b([a-z]{2,}[rtsdnlm])oes\b/gi, "ões"],
  [/\b([a-z]{2,})ao\b/gi, "ão"],
  [/\b([a-z]{2,})aos\b/gi, "ãos"],
  [/\b([a-z]+)encias\b/gi, "ências"],
  [/\b([a-z]+)encia\b/gi, "ência"],
  [/\b([a-z]+)ancias\b/gi, "âncias"],
  [/\b([a-z]+)ancia\b/gi, "ância"],
  [/\b([a-z]{2,})aveis\b/gi, "áveis"],
  [/\b([a-z]{2,})avel\b/gi, "ável"],
  [/\b([a-z]{2,})iveis\b/gi, "íveis"],
  [/\b([a-z]{2,})ivel\b/gi, "ível"],
];

// Words that end like the suffix rules but are correct without accent.
const portugueseAccentExceptions = new Set(["cacao", "ciao", "macao", "caos", "nivel"]);

/** Restores Portuguese accents on words the model or the user typed without them. */
export function restorePortugueseAccents(value: string) {
  const { text, protectedValues } = protectOutboundFragments(value);
  return restoreOutboundFragments(accentProtectedPortuguese(text), protectedValues);
}

/** Works on text whose links and tags are already replaced by protection tokens (never restores them itself). */
function accentProtectedPortuguese(text: string) {
  if (!portugueseOnlyPattern.test(text) || spanishOnlyPattern.test(text)) return text;
  let fixed = text.replace(/\b[A-Za-z]+\b/g, word => {
    const accented = portugueseAccentWords[word.toLowerCase()];
    return accented && accented !== word.toLowerCase() ? applyCase(word, accented) : word;
  });
  for (const [pattern, suffix] of portugueseAccentSuffixRules) {
    fixed = fixed.replace(pattern, (match: string, stem: string) => portugueseAccentExceptions.has(match.toLowerCase())
      ? match : stem + (match === match.toUpperCase() ? suffix.toUpperCase() : suffix));
  }
  return fixed;
}

function applyCase(original: string, replacement: string) {
  if (original.length > 1 && original === original.toUpperCase()) return replacement.toUpperCase();
  if (original[0] === original[0].toUpperCase()) return capitalize(replacement);
  return replacement;
}

const brazilianCurrencyWithCodePattern = /(?<![\p{L}\p{N}/])(?:R\$\s*)?((?:\d{1,3}(?:\.\d{3})+|\d+)(?:[,.]\d{1,2})?)\s*BRL\b/giu;
const brazilianCurrencyDisplayPattern = /R\$\s*((?:\d{1,3}(?:\.\d{3})+|\d+)(?:[,.]\d{1,2})?)/giu;

const englishAbbreviationRules: Array<[RegExp, string]> = [
  [/\bu\b/g, "you"],
  [/\bur\b/gi, "your"],
  [/\bpls\b/gi, "please"],
  [/\bplz\b/gi, "please"],
  [/\bthx\b/gi, "thanks"],
  [/\bidk\b/gi, "I don't know"],
  [/\bbtw\b/gi, "by the way"],
];

const spanishAbbreviationRules: Array<[RegExp, string]> = [
  [/\btambien\b/gi, "también"],
  [/\binformacion\b/gi, "información"],
  [/\bopcion\b/gi, "opción"],
  [/\benvio\b/gi, "envío"],
  [/\bxq\b/gi, "porque"],
  [/\btmb\b/gi, "también"],
  [/\bdnd\b/gi, "dónde"],
  [/\bq\b/g, "que"],
];

const lowercaseChatQRule: [RegExp, string] = [/\bq\b/g, "que"];

export const outboundLanguageQualityPromptLines = [
  "ORTOGRAFIA E IDIOMA",
  "Responda no mesmo idioma principal do lead quando ele escrever em português, inglês ou espanhol.",
  "Use ortografia correta, acentos e pontuação natural do idioma escolhido. Texto e áudio devem sair prontos para o cliente, sem aparência de rascunho.",
  "Português: escreva você, vocês, também, não, já, só, até, aí, áudio, mídia, botão, botões, cartão, crédito, débito, código, endereço, número, opção, opções, preço, orçamento, página, informações, porque, quando, comigo, depois, tudo, muito, quanto e para. Nunca use voce, voces, vc, vcs, tb, tbm, pq, qnd, oq, cmg, dps, td, mto, qto ou pra.",
  "English: use standard spelling such as you, your, please, thanks and I don't know. Never use u, ur, pls, plz, thx, idk or btw.",
  "Español: use escritura completa y tildes cuando correspondan, como tú, usted, ustedes, también, porque, cuándo, cómo, dónde, información y opción. Nunca use xq, q, tmb, dnd o abreviaturas de chat.",
  "Não simule erro de digitação, autocorreção, palavra sem acento ou abreviação para parecer humano. Naturalidade não pode sacrificar clareza.",
];

export function normalizeOutboundLanguageText(value: string) {
  if (!value.trim()) {
    return value;
  }

  const { text, protectedValues } = protectOutboundFragments(value);
  const isPortuguese = portugueseSignalPattern.test(text);
  const isSpanish = spanishExplicitSignalPattern.test(text) || spanishOnlyPattern.test(text);
  const isEnglish = englishSignalPattern.test(text) && (!isPortuguese || strongEnglishSignalPattern.test(text));
  const languageRules = [
    ...(isPortuguese ? portugueseAbbreviationRules : []),
    ...(isEnglish ? englishAbbreviationRules : []),
    ...(isSpanish ? spanishAbbreviationRules : lowercaseChatQPattern.test(text) ? [lowercaseChatQRule] : []),
  ];
  const expanded = accentProtectedPortuguese(languageRules.reduce((current, [pattern, replacement]) => (
    current.replace(pattern, (match) => matchCase(match, replacement))
  ), text));

  return restoreOutboundFragments(normalizeBrazilianCurrencyDisplay(expanded), protectedValues)
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

export function normalizeOutboundSpeechText(value: string) {
  const { text, protectedValues } = protectOutboundFragments(normalizeOutboundLanguageText(value));
  const spoken = text
    .replace(scaledCurrencyPattern, expandScaledCurrency)
    .replace(/(?<![\p{L}\p{N}/])((?:\d{1,3}(?:\.\d{3})+|\d+)(?:[,.]\d{1,2})?)\s+reais\b/giu,
      (_match, amount: string) => formatBrazilianCurrencyForSpeech(amount) ?? _match)
    .replace(brazilianCurrencyDisplayPattern, (_match, amount: string) => (
      formatBrazilianCurrencyForSpeech(amount) ?? `R$ ${amount}`
    ));
  return restoreOutboundFragments(spoken, protectedValues);
}

function normalizeBrazilianCurrencyDisplay(value: string) {
  return value.replace(brazilianCurrencyWithCodePattern, (_match, amount: string) => {
    return `R$ ${normalizeBrazilianCurrencyAmount(amount)}`;
  });
}

function normalizeBrazilianCurrencyAmount(value: string) {
  const trimmed = value.trim();
  const decimalMatch = trimmed.match(/^(.+)[,.](\d{1,2})$/);

  if (!decimalMatch) {
    return trimmed;
  }

  const whole = decimalMatch[1].replace(/[^\d.]/g, "") || "0";
  const cents = decimalMatch[2].padEnd(2, "0").slice(0, 2);

  return `${whole},${cents}`;
}

function formatBrazilianCurrencyForSpeech(value: string) {
  const amount = parseBrazilianCurrency(value);

  if (!amount) {
    return null;
  }

  const realLabel = amount.reais === 1 ? "real" : amount.reais >= 1000000 && amount.reais % 1000000 === 0 ? "de reais" : "reais";
  const centLabel = amount.centavos === 1 ? "centavo" : "centavos";

  if (amount.centavos <= 0) {
    return `${portugueseNumber(amount.reais)} ${realLabel}`;
  }

  if (amount.reais <= 0) {
    return `${portugueseNumber(amount.centavos)} ${centLabel}`;
  }

  return `${portugueseNumber(amount.reais)} ${realLabel} e ${portugueseNumber(amount.centavos)} ${centLabel}`;
}

function parseBrazilianCurrency(value: string) {
  const normalized = normalizeBrazilianCurrencyAmount(value);
  const numeric = Number(normalized.replace(/\./g, "").replace(",", "."));

  if (!Number.isFinite(numeric) || numeric < 0) {
    return null;
  }

  const centsTotal = Math.round(numeric * 100);
  return {
    reais: Math.floor(centsTotal / 100),
    centavos: centsTotal % 100,
  };
}

function protectOutboundFragments(value: string) {
  const protectedValues: string[] = [];
  const text = value.replace(
    /https?:\/\/\S+|\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?|\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b|\b000201\S{20,}|\[CHS:[^\]]+\]|\bCONFIRMAR REUNI[ÃA]O [a-f0-9]+\b|\{\{[^{}]+?\}\}/gi,
    (match) => {
      const token = `${protectedTokenPrefix}${protectedValues.length}__`;
      protectedValues.push(match);
      return token;
    },
  );

  return { text, protectedValues };
}

function restoreOutboundFragments(value: string, protectedValues: string[]) {
  return value.replace(new RegExp(`${protectedTokenPrefix}(\\d+)__`, "g"), (_match, index) => {
    const protectedValue = protectedValues[Number(index)];
    return protectedValue ?? "";
  });
}

function matchCase(match: string, replacement: string) {
  if (/^[A-Z][a-z]+$/.test(match)) {
    return capitalize(replacement);
  }

  return replacement;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
function portugueseNumber(n: number): string {
  return numberInPortuguese(n); }
function numberInPortuguese(n: number): string {
const units = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const tens = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const teens = ["dez", "onze", "doze", "treze", "catorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const hundreds = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
if (!Number.isSafeInteger(n) || n < 0 || n >= 1e12) return String(n);
if (n < 10) return units[n];
if (n < 20) return teens[n - 10];
if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? " e " + numberInPortuguese(n % 10) : "");
if (n === 100) return "cem";
if (n < 1000) return hundreds[Math.floor(n / 100)] + (n % 100 ? " e " + numberInPortuguese(n % 100) : "");
const scale = n >= 1e9 ? 1e9 : n >= 1e6 ? 1e6 : 1000;
const count = Math.floor(n / scale), rest = n % scale;
const label = scale === 1000 ? "mil" : scale === 1e6 ? (count === 1 ? "milhão" : "milhões") : (count === 1 ? "bilhão" : "bilhões");
const head = scale === 1000 && count === 1 ? label : numberInPortuguese(count) + " " + label;
return head + (rest ? (rest < 100 || rest % 100 === 0 ? " e " : " ") + numberInPortuguese(rest) : "");
}
