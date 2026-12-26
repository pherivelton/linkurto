// Cópia das regras de backend/src/auth, para mostrar durante a digitação. Quem
// decide é a API; e2e/sign-up-rules.spec.ts falha se as duas discordarem.

const EMAIL =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= 254 && EMAIL.test(trimmed);
}

/** Sem o e-mail, a regra das partes dele fica de fora: só a API a confere. */
export function passwordRules(password: string, email?: string) {
  const rules = [
    {
      label: "Pelo menos 12 caracteres",
      short: "12 caracteres",
      // Como a API: um emoji conta como um, e em password.length seriam dois.
      met: [...password].length >= 12,
    },
    {
      label: "Pelo menos uma letra maiúscula",
      short: "letra maiúscula",
      met: /\p{Lu}/u.test(password),
    },
    {
      label: "Pelo menos uma letra minúscula",
      short: "letra minúscula",
      met: /\p{Ll}/u.test(password),
    },
    {
      label: "Pelo menos um número",
      short: "número",
      met: /\d/.test(password),
    },
    {
      label: "Pelo menos um caractere especial, como ! ou @",
      short: "caractere especial",
      met: /[\p{P}\p{S}]/u.test(password),
    },
  ];
  if (email !== undefined) {
    rules.push({
      label: "Não ter partes do seu e-mail",
      short: "não ter partes do e-mail",
      met:
        password !== "" &&
        isValidEmail(email) &&
        !containsEmailPart(password, email.trim()),
    });
  }
  return rules;
}

function containsEmailPart(password: string, email: string): boolean {
  const [name] = email.toLowerCase().split("@");
  const parts = [
    name,
    ...name.split(/[^a-z0-9]+/),
    ...name.split(/[^a-z]+/),
    ...name.split(/\D+/),
  ];
  const plain = password.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return parts.some((part) => part.length >= 3 && plain.includes(part));
}
