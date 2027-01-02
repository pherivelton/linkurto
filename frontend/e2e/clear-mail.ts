import { rm } from "node:fs/promises";
import { MAIL_DIR } from "../playwright.config";

/** Apaga os e-mails da vez anterior. O backend cria a pasta de novo ao gravar. */
export default function clearMail() {
  // No Windows, um arquivo aberto em outro programa não pode ser apagado na hora.
  return rm(MAIL_DIR, { recursive: true, force: true, maxRetries: 3 });
}
