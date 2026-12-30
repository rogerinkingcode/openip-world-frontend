"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DropdownItem } from "@/components/ui/dropdown/DropdownItem";
import { MoreDotsIcon } from "@/icons";

export type UserAction = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
};

const GAP = 4;
// Altura do menu com quatro ações, com folga: abaixo disso ele abre para cima.
const ESPACO_MINIMO = 190;

const ITEM = "block w-full rounded-lg px-3 py-2 text-left text-theme-sm font-medium";
const ITEM_NORMAL = `${ITEM} text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300`;
const ITEM_DANGER = `${ITEM} text-error-600 hover:bg-error-50 dark:text-error-500 dark:hover:bg-error-500/15`;

/**
 * Menu de ações de uma linha. É um popover nativo, e não o Dropdown do tema,
 * porque a tabela rola na horizontal e cortaria um menu absoluto nas últimas
 * linhas; no top layer nada o corta. Esc e clique fora já vêm do navegador.
 */
export default function UserActionsMenu({
  label,
  actions,
}: {
  label: string;
  actions: UserAction[];
}) {
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // A posição é fixa na tela: rolando, o menu se descolaria do botão.
  useEffect(() => {
    if (!open) return;
    const close = () => menuRef.current?.hidePopover();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  // Roda antes de o menu aparecer, para ele não piscar fora do lugar.
  function position() {
    const button = buttonRef.current;
    const menu = menuRef.current;
    if (!button || !menu) return;
    const rect = button.getBoundingClientRect();
    // rect vem em px de tela, mas top/left são multiplicados pelo zoom do <html>.
    const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const abreParaCima = window.innerHeight - rect.bottom < ESPACO_MINIMO;
    menu.style.left = `${rect.right / zoom}px`;
    menu.style.top = `${abreParaCima ? rect.top / zoom - GAP : rect.bottom / zoom + GAP}px`;
    // Alinha pela direita do botão e, abrindo para cima, pela base do menu.
    menu.style.transform = `translate(-100%, ${abreParaCima ? "-100%" : "0"})`;
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={id}
        aria-label={label}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
      >
        <MoreDotsIcon />
      </button>
      <div
        ref={menuRef}
        id={id}
        popover="auto"
        onBeforeToggle={(e) => {
          if (e.newState === "open") position();
        }}
        onToggle={(e) => setOpen(e.newState === "open")}
        className="fixed inset-auto m-0 w-44 rounded-xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark"
      >
        {actions.map((action) => (
          <DropdownItem
            key={action.label}
            baseClassName={action.danger ? ITEM_DANGER : ITEM_NORMAL}
            onClick={() => {
              menuRef.current?.hidePopover();
              action.onSelect();
            }}
          >
            {action.label}
          </DropdownItem>
        ))}
      </div>
    </>
  );
}
