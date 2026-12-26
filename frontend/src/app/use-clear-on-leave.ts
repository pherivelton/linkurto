import { useEffectEvent, useLayoutEffect, type RefObject } from "react";

/**
 * O Next.js e o navegador guardam a página de quem sai dela. Sem isto, a próxima
 * pessoa no computador poderia voltar e ver as senhas digitadas no formulário.
 */
export function useClearOnLeave(
  formRef: RefObject<HTMLFormElement | null>,
  onClear: () => void,
) {
  const clearState = useEffectEvent(onClear);

  useLayoutEffect(() => {
    // Procura ao abrir: uma senha visível deixa de ter o tipo "password".
    const fields = formRef.current!.querySelectorAll<HTMLInputElement>(
      "input[type=password]",
    );
    function clear() {
      for (const field of fields) field.value = "";
      clearState();
    }
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, [formRef]);
}
