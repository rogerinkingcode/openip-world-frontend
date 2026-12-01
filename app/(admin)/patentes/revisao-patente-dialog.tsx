"use client";

import { useCallback, useEffect, useState } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import { patentePdfNaPagina } from "@/lib/patentes";
import type { PatenteArquivos, PatenteCampoRevisao, PatenteItemRevisao, PatenteRevisao } from "@/lib/types";
import { formatDateTime } from "@/lib/updates";

const TEXTAREA =
  "w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800";
const LINK =
  "inline-flex items-center gap-1.5 text-theme-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400";

type Filtro = "alerta" | "conferido" | "ok";

const FILTROS: { key: Filtro; label: string; vazio: string }[] = [
  { key: "alerta", label: "Pendentes", vazio: "Nenhum documento com alerta nesta patente." },
  { key: "conferido", label: "Conferidos", vazio: "Nenhum documento conferido nesta patente." },
  { key: "ok", label: "Sem alerta", vazio: "Nenhum documento sem alerta nesta patente." },
];

/** A aba que faz sentido abrir: a dos alertas, se houver; senão, onde há documentos. */
function filtroInicial(patente: PatenteArquivos | null): Filtro {
  if (!patente || patente.alertas_pendentes > 0) return "alerta";
  return patente.status_extracao === "conferido" ? "conferido" : "ok";
}

/** O valor do campo como texto no formulário (lista, um por linha; reivindicações, JSON). */
function paraTexto(campo: PatenteCampoRevisao, valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  if (campo.tipo === "json") return JSON.stringify(valor, null, 2);
  if (Array.isArray(valor)) return valor.join("\n");
  return String(valor);
}

/**
 * Revisão dos PDFs de uma patente. Mesma experiência da revisão da RPI: os
 * documentos com alerta, o motivo, o link para o PDF na página, e "Marcar
 * como conferido", com ou sem correções.
 *
 * A diferença é que cada documento tem os próprios campos (uma carta-patente
 * não tem os de um parecer).
 */
export default function RevisaoPatenteDialog({
  patente,
  onClose,
  onChanged,
}: {
  patente: PatenteArquivos | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const toast = useToast();
  const [shown, setShown] = useState<PatenteArquivos | null>(patente);
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial(patente));
  const [dados, setDados] = useState<PatenteRevisao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Vem da própria lista de pendentes: baixa na hora em que um é conferido.
  const [pendentes, setPendentes] = useState<number | null>(null);

  // Guarda a última patente para o conteúdo não sumir durante a animação de
  // saída. Outra patente abre do zero.
  if (patente && patente !== shown) {
    setShown(patente);
    setFiltro(filtroInicial(patente));
    setDados(null);
    setErro(null);
    setPendentes(patente.alertas_pendentes);
  }

  const carrega = useCallback(
    async (signal?: AbortSignal) => {
      if (!shown) return;
      try {
        const res = await backendFetch(`/patentes-arquivos/${shown.id}/revisao?status=${filtro}`, { signal });
        const body = await res.json();
        if (!res.ok) {
          setErro(body?.message ?? "Não foi possível carregar a revisão.");
          return;
        }
        setErro(null);
        setDados(body as PatenteRevisao);
        if (filtro === "alerta") setPendentes((body as PatenteRevisao).itens.length);
      } catch {
        if (!signal?.aborted) setErro("Erro de conexão com o servidor.");
      }
    },
    [shown, filtro],
  );

  useEffect(() => {
    if (!patente) return;
    const controle = new AbortController();
    // O setState acontece depois do await, não no corpo do efeito.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carrega(controle.signal);
    return () => controle.abort();
  }, [patente, carrega]);

  async function aoConferir() {
    await carrega();
    await onChanged();
  }

  return (
    <Modal isOpen={patente !== null} onClose={onClose} className="max-w-[900px]" contentClassName="flex flex-col">
      <h4 className="mb-1 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Revisar patente {shown?.numero_inpi}
      </h4>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        O alerta quer dizer que uma conferência automática não fechou, não que o
        dado esteja errado. Compare com o PDF, corrija se precisar e marque como
        conferido.
      </p>

      {Boolean(pendentes) && (
        <div className="mt-4 rounded-lg bg-warning-25 px-4 py-3 text-theme-sm text-warning-700 dark:bg-warning-500/[0.08] dark:text-warning-400">
          <p className="font-medium">
            {pendentes} {pendentes === 1 ? "documento com alerta" : "documentos com alerta"} para conferir.
          </p>
        </div>
      )}

      <div className="mt-5 flex gap-2">
        {FILTROS.map((opcao) => (
          <button
            key={opcao.key}
            type="button"
            onClick={() => {
              if (opcao.key === filtro) return;
              setFiltro(opcao.key);
              setDados(null);
            }}
            className={`rounded-lg px-3 py-1.5 text-theme-sm font-medium ${
              filtro === opcao.key ? "menu-item-active" : "menu-item-inactive"
            }`}
          >
            {opcao.label}
          </button>
        ))}
      </div>

      {/* Só a lista rola, como na revisão da RPI. */}
      <div className="custom-scrollbar mt-5 min-h-40 flex-1 space-y-5 overflow-y-auto pr-2">
        {erro && <p className="text-sm text-error-600 dark:text-error-500">{erro}</p>}

        {dados && dados.itens.length === 0 && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {FILTROS.find((opcao) => opcao.key === filtro)!.vazio}
          </p>
        )}

        {dados?.itens.map((item) => (
          <ItemRevisao
            key={`${item.id}-${item.conferido_em ?? item.status_extracao}`}
            patenteId={dados.id}
            item={item}
            onConferido={aoConferir}
            notify={toast}
          />
        ))}
      </div>
    </Modal>
  );
}

function ItemRevisao({
  patenteId,
  item,
  onConferido,
  notify,
}: {
  patenteId: string;
  item: PatenteItemRevisao;
  onConferido: () => Promise<void>;
  notify: ReturnType<typeof useToast>;
}) {
  const { campos } = item;
  const inicial = Object.fromEntries(campos.map((campo) => [campo.chave, paraTexto(campo, item.valores[campo.chave])]));
  const [valores, setValores] = useState<Record<string, string>>(inicial);
  const [salvando, setSalvando] = useState(false);

  const alterados = campos.filter((campo) => valores[campo.chave] !== inicial[campo.chave]);

  async function conferir() {
    setSalvando(true);
    try {
      const res = await backendFetch(`/patentes-arquivos/${patenteId}/revisao/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ valores: Object.fromEntries(alterados.map((campo) => [campo.chave, valores[campo.chave]])) }),
      });
      const body = await res.json();

      if (!res.ok) {
        notify.error(body?.message ?? "Não foi possível salvar a revisão.");
        return;
      }

      notify.success(
        alterados.length
          ? `${item.resumo}: ${alterados.length} ${alterados.length === 1 ? "campo corrigido" : "campos corrigidos"} e conferido.`
          : `${item.resumo}: conferido.`,
      );
      await onConferido();
    } catch {
      notify.error("Erro de conexão com o servidor.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 p-5 dark:border-gray-800">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-medium text-gray-800 dark:text-white/90">{item.resumo}</p>
          <p className="mt-0.5 text-theme-xs text-gray-500 dark:text-gray-400">
            Arquivo {item.sequencia} · lido por {item.extraido_por}
          </p>
        </div>
        <a
          href={patentePdfNaPagina(patenteId, item.id, item.pagina)}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
        >
          Abrir o PDF na página {item.pagina} ↗
        </a>
      </div>

      {item.alertas.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-lg bg-warning-25 px-4 py-3 text-theme-sm text-warning-700 dark:bg-warning-500/[0.08] dark:text-warning-400">
          {item.alertas.map((alerta, i) => (
            <li key={i}>• {alerta}</li>
          ))}
        </ul>
      )}

      {item.status_extracao === "conferido" && (
        <div className="mt-3 text-theme-xs text-gray-500 dark:text-gray-400">
          <p>
            <Badge size="sm" color="success">
              Conferido
            </Badge>{" "}
            por {item.conferido_por} em {item.conferido_em ? formatDateTime(item.conferido_em) : "—"}
          </p>
          {item.correcoes && (
            <ul className="mt-2 space-y-0.5">
              {Object.entries(item.correcoes).map(([chave, correcao]) => (
                <li key={chave} className="line-clamp-4">
                  {/* O rótulo do formulário, não o nome do campo. */}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {campos.find((campo) => campo.chave === chave)?.rotulo ?? chave}:
                  </span>{" "}
                  <span className="line-through">{correcao.antes || "vazio"}</span> → {correcao.depois || "vazio"}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {campos.map((campo) => {
          const id = `${item.id}-${campo.chave}`;
          const longo = campo.tipo === "textoLongo" || campo.tipo === "json" || campo.tipo === "lista";
          return (
            <div key={campo.chave} className={longo ? "sm:col-span-2" : ""}>
              <Label htmlFor={id}>
                {campo.rotulo}
                {valores[campo.chave] !== inicial[campo.chave] && (
                  <span className="ml-2 text-theme-xs text-brand-500">alterado</span>
                )}
              </Label>
              {longo ? (
                <textarea
                  id={id}
                  rows={campo.tipo === "json" ? 10 : 3}
                  value={valores[campo.chave]}
                  onChange={(e) => setValores((atual) => ({ ...atual, [campo.chave]: e.target.value }))}
                  className={`${TEXTAREA} ${campo.tipo === "json" ? "font-mono text-theme-xs" : ""}`}
                />
              ) : (
                <Input
                  id={id}
                  type={campo.tipo === "data" ? "date" : "text"}
                  value={valores[campo.chave]}
                  onChange={(e) => setValores((atual) => ({ ...atual, [campo.chave]: e.target.value }))}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-end gap-3">
        {alterados.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setValores(inicial)} disabled={salvando}>
            Desfazer alterações
          </Button>
        )}
        <Button size="sm" onClick={conferir} disabled={salvando}>
          {salvando
            ? "Salvando..."
            : item.status_extracao === "conferido"
              ? alterados.length
                ? "Salvar correções"
                : "Conferir de novo"
              : alterados.length
                ? "Salvar e marcar como conferido"
                : "Marcar como conferido"}
        </Button>
      </div>
    </div>
  );
}
