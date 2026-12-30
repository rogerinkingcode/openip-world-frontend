"use client";

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertIcon } from "@/icons";

const TONS = {
  warning: "text-warning-500 hover:text-warning-600 dark:text-orange-400",
  error: "text-error-500 hover:text-error-600 dark:text-error-500",
} as const;

const LARGURA_DICA = 288;
// Espaço que o motivo mais longo (255 caracteres) ocupa, com folga. Com menos do
// que isto acima do ícone, a dica abre para baixo em vez de sair da tela.
const ALTURA_RESERVADA = 170;

/**
 * Ícone de atenção pequeno ao lado de um selo. O motivo aparece numa dica
 * flutuante ao passar o mouse (ou ao focar pelo teclado).
 *
 * A dica vai por portal para o <body>, com posição fixa: dentro da tabela ela
 * seria cortada, porque a moldura da tabela tem rolagem horizontal.
 */
export default function AvisoIcone({
  children,
  tom = "warning",
  rotulo = "Ver detalhes",
}: {
  children: ReactNode;
  tom?: keyof typeof TONS;
  rotulo?: string;
}) {
  const [posicao, setPosicao] = useState<{ top: number; left: number; abaixo: boolean } | null>(null);

  function mostra(elemento: HTMLElement) {
    const caixa = elemento.getBoundingClientRect();
    // getBoundingClientRect e innerWidth vêm em px de tela, mas top/left da dica
    // são multiplicados pelo zoom do <html>; dividir mantém a dica colada no ícone.
    const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const centro = (caixa.left + caixa.width / 2) / zoom;
    // Centralizada sobre o ícone, sem sair da tela pelos lados.
    const left = Math.min(Math.max(8, centro - LARGURA_DICA / 2), window.innerWidth / zoom - LARGURA_DICA - 8);
    const abaixo = caixa.top / zoom < ALTURA_RESERVADA;
    setPosicao({ top: abaixo ? caixa.bottom / zoom + 8 : caixa.top / zoom - 8, left, abaixo });
  }

  return (
    <>
      <button
        type="button"
        aria-label={rotulo}
        onMouseEnter={(e) => mostra(e.currentTarget)}
        onMouseLeave={() => setPosicao(null)}
        onFocus={(e) => mostra(e.currentTarget)}
        onBlur={() => setPosicao(null)}
        className={`inline-flex shrink-0 items-center ${TONS[tom]}`}
      >
        <AlertIcon className="size-4" />
      </button>

      {posicao &&
        createPortal(
          <div
            role="tooltip"
            style={{ top: posicao.top, left: posicao.left, width: LARGURA_DICA }}
            className={`pointer-events-none fixed z-99999 break-words rounded-lg bg-gray-900 px-3 py-2 text-theme-xs leading-snug text-white shadow-theme-lg dark:bg-gray-800 ${posicao.abaixo ? "" : "-translate-y-full"}`}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
