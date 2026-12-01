"use client";

import { useCallback, useEffect, useState } from "react";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Pagination from "@/components/ui/pagination/Pagination";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { useUser } from "@/context/UserContext";
import { SearchIcon } from "@/icons";
import { backendFetch } from "@/lib/api";
import { dragToScroll } from "@/lib/dragToScroll";
import { PATENTE_ABAS, patenteEmAndamento } from "@/lib/patentes";
import type { PatenteAba, PatenteArquivos, PatentesPagina } from "@/lib/types";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import DeletePatenteDialog from "./delete-patente-dialog";
import PatentesTable, { PatentesTableSkeleton } from "./patentes-table";
import RevisaoPatenteDialog from "./revisao-patente-dialog";

// Mesma moldura de abas da tela da RPI.
const TABS_FRAME_CLASS =
  "rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-800 dark:bg-white/[0.03]";
const TABS_SCROLLER_CLASS = "overflow-x-auto overscroll-x-contain no-scrollbar";
const TABLIST_CLASS = "flex w-full min-w-max items-center gap-1";

// Enquanto há patente na fila ou baixando, a tela acompanha sozinha.
const POLL_INTERVAL_MS = 10_000;

export default function PatentesView() {
  const { user, error } = useUser();

  if (!user && !error) return <PatentesSkeleton />;

  if (user?.role !== "admin") {
    return (
      <Alert
        variant="error"
        title="Acesso restrito"
        message="Esta página é exclusiva para administradores."
      />
    );
  }

  return <PatentesDashboard />;
}

function PatentesDashboard() {
  const [data, setData] = useState<PatentesPagina | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aba, setAba] = useState<PatenteAba>("todas");
  const [page, setPage] = useState(1);
  const [busca, setBusca] = useState("");
  const buscaAplicada = useDebouncedValue(busca.trim(), 300);
  const [deleting, setDeleting] = useState<PatenteArquivos | null>(null);
  const [revisando, setRevisando] = useState<PatenteArquivos | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const query = new URLSearchParams({ aba, page: String(page) });
        if (buscaAplicada) query.set("busca", buscaAplicada);
        const res = await backendFetch(`/patentes-arquivos?${query}`, { signal });
        const body = await res.json();

        if (!res.ok) {
          setError(body?.message ?? "Não foi possível carregar as patentes.");
          return;
        }
        setError(null);
        setData(body as PatentesPagina);
        // Excluir o último item da última página deixaria a tela vazia.
        const ultima = Math.max(1, Math.ceil(body.total / body.pageSize));
        if (page > ultima) setPage(ultima);
      } catch {
        // Trocar de aba no meio da carga cancela a anterior: não é erro.
        if (!signal?.aborted) setError("Erro de conexão com o servidor.");
      }
    },
    [aba, page, buscaAplicada],
  );

  useEffect(() => {
    const controle = new AbortController();
    // O setState acontece depois do await, não no corpo do efeito.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(controle.signal);
    return () => controle.abort();
  }, [load]);

  const emAndamento = data?.itens.some(patenteEmAndamento) ?? false;

  useEffect(() => {
    if (!emAndamento) return;
    const timer = setInterval(() => void load(), POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [emAndamento, load]);

  if (error && !data) {
    return (
      <Alert
        variant="error"
        title="Não foi possível carregar as patentes"
        message={error}
      />
    );
  }

  if (!data) return <PatentesSkeleton />;

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const active = PATENTE_ABAS.find((item) => item.key === aba)!;

  return (
    <div className="space-y-6">
      <div className={TABS_FRAME_CLASS}>
        <div ref={dragToScroll} className={TABS_SCROLLER_CLASS}>
          <div role="tablist" aria-label="Situação das patentes" className={TABLIST_CLASS}>
            {PATENTE_ABAS.map((item) => {
              const total = data.contagens[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={item.key === aba}
                  onClick={() => {
                    setAba(item.key);
                    setPage(1);
                  }}
                  className={`group flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-theme-sm font-medium transition-colors ${
                    item.key === aba ? "menu-item-active" : "menu-item-inactive"
                  }`}
                >
                  <span>{item.label}</span>
                  {total > 0 && (
                    <Badge
                      size="sm"
                      color={item.key === "alerta" ? "warning" : item.key === "falhas" ? "error" : "light"}
                    >
                      {total}
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-gray-500 dark:text-gray-400">
          <SearchIcon />
        </span>
        <Input
          type="search"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar pelo número da patente"
          aria-label="Buscar patentes"
          className="pl-12"
        />
      </div>

      {/* Erro numa atualização automática não derruba a tela já carregada. */}
      {error && (
        <Alert variant="warning" title="Falha ao atualizar" message={error} />
      )}

      <PatentesTable
        title={active.label}
        total={data.total}
        filtrada={aba !== "todas" || buscaAplicada !== ""}
        alertas={data.contagens.alerta}
        rows={data.itens}
        emAndamento={emAndamento}
        onDelete={setDeleting}
        onRevisar={setRevisando}
      />

      {totalPages > 1 && (
        <div className="flex justify-end">
          <Pagination page={data.page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      <DeletePatenteDialog
        patente={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={load}
      />

      <RevisaoPatenteDialog
        patente={revisando}
        onClose={() => setRevisando(null)}
        onChanged={load}
      />
    </div>
  );
}

export function PatentesSkeleton() {
  return (
    <div role="status" aria-label="Carregando as patentes" className="space-y-6">
      <div className={TABS_FRAME_CLASS}>
        <div className={TABS_SCROLLER_CLASS}>
          <div className={TABLIST_CLASS}>
            {PATENTE_ABAS.map((item) => (
              <div key={item.key} className="flex h-9 flex-1 items-center justify-center px-3">
                <Skeleton className="h-3.5 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <PatentesTableSkeleton />
    </div>
  );
}
