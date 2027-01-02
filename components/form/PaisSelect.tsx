"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDownIcon } from "@/icons";
import { nomeDoPais, PAISES } from "@/lib/paises";

// Sem acento nem maiúscula: "mexico" acha México.
const simples = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Bandeira({ codigo }: { codigo: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG pequeno e estático, sem o que otimizar
    <img
      src={`/bandeiras/${codigo}.svg`}
      alt=""
      width={24}
      height={16}
      loading="lazy"
      className="h-4 w-6 shrink-0 rounded-[3px] object-cover ring-1 ring-black/10 dark:ring-white/15"
    />
  );
}

/** Seletor de país com bandeira e busca. O <select> nativo não mostra imagens. */
export default function PaisSelect({
  id,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  value: string;
  onChange: (codigo: string) => void;
  disabled?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [ativo, setAtivo] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const idLista = useId();

  const achados = useMemo(() => {
    const termo = simples(busca.trim());
    return termo ? PAISES.filter((p) => simples(p.nome).includes(termo) || p.codigo.toLowerCase() === termo) : PAISES;
  }, [busca]);

  useEffect(() => {
    if (!aberto) return;
    campo.current?.focus({ preventScroll: true });
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  // Só a lista rola, nunca a página.
  useEffect(() => {
    const item = lista.current?.children[ativo] as HTMLElement | undefined;
    if (!aberto || !item || !lista.current) return;
    const { offsetTop, offsetHeight } = item;
    const { scrollTop, clientHeight } = lista.current;
    if (offsetTop < scrollTop) lista.current.scrollTop = offsetTop;
    else if (offsetTop + offsetHeight > scrollTop + clientHeight) lista.current.scrollTop = offsetTop + offsetHeight - clientHeight;
  }, [aberto, ativo, achados]);

  function abre() {
    setBusca("");
    setAtivo(Math.max(0, PAISES.findIndex((p) => p.codigo === value)));
    setAberto(true);
  }

  function fecha() {
    setAberto(false);
    botao.current?.focus({ preventScroll: true });
  }

  function escolhe(codigo: string) {
    onChange(codigo);
    fecha();
  }

  function tecla(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAtivo((i) => Math.min(Math.max(i + (e.key === "ArrowDown" ? 1 : -1), 0), Math.max(achados.length - 1, 0)));
    } else if (e.key === "Enter") {
      // Sem isto o Enter enviaria o formulário em volta.
      e.preventDefault();
      if (achados[ativo]) escolhe(achados[ativo].codigo);
    } else if (e.key === "Escape") {
      // Dentro de um pop-up, fecha só a lista.
      e.preventDefault();
      e.stopPropagation();
      fecha();
    } else if (e.key === "Tab") {
      setAberto(false);
    }
  }

  return (
    <div ref={caixa} className="relative">
      <button
        ref={botao}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        onClick={() => (aberto ? fecha() : abre())}
        className="flex h-11 w-full items-center gap-3 rounded-lg border border-gray-300 bg-transparent px-4 text-left text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800 disabled:opacity-60"
      >
        <Bandeira codigo={value} />
        <span className="min-w-0 flex-1 truncate">{nomeDoPais(value)}</span>
        <ChevronDownIcon aria-hidden="true" className="shrink-0 text-gray-500 dark:text-gray-400" />
      </button>

      {aberto && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 rounded-lg border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-700 dark:bg-gray-900">
          <input
            ref={campo}
            role="combobox"
            aria-expanded="true"
            aria-controls={idLista}
            aria-activedescendant={achados[ativo] ? `${idLista}-${achados[ativo].codigo}` : undefined}
            aria-label="Buscar país"
            placeholder="Buscar país"
            autoComplete="off"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setAtivo(0);
            }}
            onKeyDown={tecla}
            className="h-10 w-full rounded-md border border-gray-200 bg-transparent px-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden dark:border-gray-700 dark:text-white/90 dark:placeholder:text-white/30"
          />
          <ul ref={lista} id={idLista} role="listbox" aria-label="Países" className="relative mt-2 max-h-56 overflow-y-auto overscroll-contain">
            {achados.map((pais, i) => (
              <li
                key={pais.codigo}
                id={`${idLista}-${pais.codigo}`}
                role="option"
                aria-selected={pais.codigo === value}
                onClick={() => escolhe(pais.codigo)}
                onPointerMove={() => setAtivo(i)}
                className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 dark:text-gray-300 ${
                  i === ativo ? "bg-gray-100 dark:bg-white/5" : ""
                } ${pais.codigo === value ? "font-semibold" : ""}`}
              >
                <Bandeira codigo={pais.codigo} />
                <span className="min-w-0 truncate">{pais.nome}</span>
              </li>
            ))}
            {achados.length === 0 && (
              <li className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">Nenhum país encontrado.</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
