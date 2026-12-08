export interface LocalValidationResult {
  valid: boolean;
  normalized: string;
  kind: "cpf" | "cnpj" | "email" | "cep" | "phone";
  details: Record<string, unknown>;
  warnings: string[];
}

export function validateCpf(raw: string): LocalValidationResult {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      kind: "cpf",
      details: { length: digits.length },
      warnings: ["CPF com formato ou sequência inválida."],
    };
  }
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i += 1) {
      sum += Number(digits[i]) * (len + 1 - i);
    }
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const valid = calc(9) === Number(digits[9]) && calc(10) === Number(digits[10]);
  return {
    valid,
    normalized: digits,
    kind: "cpf",
    details: { formatted: valid ? `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}` : null },
    warnings: valid ? [] : ["Dígitos verificadores do CPF inválidos."],
  };
}

export function validateCnpj(raw: string): LocalValidationResult {
  const clean = String(raw ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (clean.length !== 14 || /^([0-9A-Z])\1{13}$/.test(clean) || !/^[0-9A-Z]{12}[0-9]{2}$/.test(clean)) {
    return {
      valid: false,
      normalized: clean,
      kind: "cnpj",
      details: { length: clean.length },
      warnings: ["CNPJ deve ter 14 caracteres (numérico ou alfanumérico com 2 dígitos verificadores)."],
    };
  }
  const isAlphanumeric = /[A-Z]/.test(clean.slice(0, 12));
  const charValue = (ch: string) => ch.charCodeAt(0) - 48;
  const calcDigit = (base: string, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i += 1) {
      sum += charValue(base[i]) * weights[i];
    }
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const d1 = calcDigit(clean.slice(0, 12), w1);
  const d2 = calcDigit(clean.slice(0, 12) + String(d1), w2);
  const valid = d1 === Number(clean[12]) && d2 === Number(clean[13]);

  return {
    valid,
    normalized: clean,
    kind: "cnpj",
    details: {
      alphanumeric: isAlphanumeric,
      formatted: valid ? `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5, 8)}/${clean.slice(8, 12)}-${clean.slice(12)}` : null,
    },
    warnings: valid ? [] : ["Dígitos verificadores do CNPJ inválidos."],
  };
}

export function validateEmail(raw: string): LocalValidationResult {
  const normalized = String(raw ?? "").trim().toLowerCase();
  const match = /^([^\s@]+)@([^\s@]+\.[^\s@]{2,})$/.exec(normalized);
  const valid = Boolean(match) && normalized.length <= 254;
  return {
    valid,
    normalized,
    kind: "email",
    details: { domain: match?.[2] ?? null },
    warnings: valid ? [] : ["Formato de e-mail inválido."],
  };
}

export function validateCep(raw: string): LocalValidationResult {
  const digits = String(raw ?? "").replace(/\D/g, "");
  const valid = digits.length === 8 && !/^0{8}$/.test(digits);
  return {
    valid,
    normalized: digits,
    kind: "cep",
    details: { formatted: valid ? `${digits.slice(0, 5)}-${digits.slice(5)}` : null },
    warnings: valid ? [] : ["CEP deve conter 8 dígitos válidos."],
  };
}

export function validatePhone(raw: string): LocalValidationResult {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  const validBr = /^55[1-9]{2}9?\d{8}$/.test(digits);
  return {
    valid: validBr,
    normalized: validBr ? `+${digits}` : digits,
    kind: "phone",
    details: {
      country: validBr ? "BR" : null,
      ddd: validBr ? digits.slice(2, 4) : null,
      isMobile: validBr ? digits.length === 13 : false,
    },
    warnings: validBr ? [] : ["Telefone brasileiro inválido para normalização E.164."],
  };
}

export function sanitizeLeadRow(input: {
  phone?: string;
  email?: string;
  document?: string;
  cep?: string;
}) {
  const phone = input.phone ? validatePhone(input.phone) : null;
  const email = input.email ? validateEmail(input.email) : null;
  const cep = input.cep ? validateCep(input.cep) : null;
  const docClean = String(input.document ?? "").replace(/[^0-9A-Za-z]/g, "");
  const document = input.document
    ? docClean.length <= 11
      ? validateCpf(input.document)
      : validateCnpj(input.document)
    : null;

  return {
    phone,
    email,
    document,
    cep,
    allValid: [phone, email, document, cep].filter(Boolean).every((r) => r!.valid),
  };
}
