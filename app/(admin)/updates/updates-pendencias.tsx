"use client";

import { useEffect, useState } from "react";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { TableCell, TableRow } from "@/components/ui/table";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import type {
  AcaoDaCarga,
  CandidatoDaPendencia,
  CandidatosDaPendencia,
  CargaPendencia,
  CargaPendencias,
} from "@/lib/types";
import {
  formatDate,
  formatDatasDoProcesso,
  formatDateTime,
} from "@/lib/updates";
import {
  BlockEmpty,
  BlockError,
  BlockLoading,
  CELL,
  MUTED_CELL,
  TableCard,
  TableFrame,
} from "./updates-table";

const COLUMNS = [
  "Tabela",
  "Publicação no INPI",
  "Número",
  "Código",
  "Motivo",
  "Registrada em",
  "Ação",
];

// O motivo é uma frase (até 500 caracteres): quebra em linhas em vez de
// empurrar a tabela para o lado, ao contrário das outras células.
const MOTIVO_CELL =
  "px-5 py-4 text-start text-theme-sm text-gray-700 dark:text-gray-300 min-w-[320px] max-w-[520px] whitespace-normal break-words";

// Quarentena da carga. O bloco é fixo: aparece mesmo sem nenhuma linha, para o
// admin ver que a proteção existe e que hoje não segurou nada — antes ele só
// surgia quando havia pendência, e a ausência não dizia se estava tudo certo ou
// se a lista não tinha carregado.
export default function UpdatesPendencias({
  data,
  failed,
  onChanged,
}: {
  // null enquanto carrega (ou quando falhou).
  data: CargaPendencias | null;
  failed: boolean;
  // Avisa o pai para buscar a lista de novo depois de uma linha ser resolvida.
  onChanged: () => void;
}) {
  // Linha aguardando a escolha no modal.
  const [pending, setPending] = useState<CargaPendencia | null>(null);
  // Linhas resolvidas nesta visita. A lista é recarregada em seguida, mas até a
  // resposta chegar a linha ainda estaria na tela, com um botão que só daria
  // "não existe mais".
  const [resolved, setResolved] = useState<string[]>([]);

  const pendencias = (data?.pendencias ?? []).filter(
    (pendencia) => !resolved.includes(pendencia.id),
  );
  // O total vem do servidor; desconta o que saiu daqui e a recarga ainda não
  // trouxe de volta.
  const hidden = (data?.pendencias.length ?? 0) - pendencias.length;
  const total = Math.max((data?.total ?? 0) - hidden, 0);

  return (
    <TableCard
      title="Quarentena"
      description={
        <>
          <p className="mt-1 max-w-3xl text-sm text-gray-500 dark:text-gray-400">
            Linhas do arquivo do INPI que a carga deixou de fora por não
            conseguir dizer com certeza de qual processo elas são. O processo
            continua como estava, e a linha sai daqui sozinha quando o INPI
            corrigir numa publicação seguinte — ou quando você disser, em
            Resolver, de qual processo ela é.
          </p>
          {total > 0 && (
            <p className="mt-1 text-theme-xs font-medium text-warning-600 dark:text-orange-400">
              {total} {total === 1 ? "linha" : "linhas"} em quarentena
              {total > pendencias.length &&
                ` — mostrando as ${pendencias.length} mais recentes`}
              .
            </p>
          )}
        </>
      }
    >
      {failed ? (
        <BlockError what="a quarentena" />
      ) : !data ? (
        <BlockLoading label="Carregando a quarentena" />
      ) : pendencias.length === 0 ? (
        <BlockEmpty>Nenhuma linha em quarentena.</BlockEmpty>
      ) : (
        <TableFrame columns={COLUMNS} minWidthClass="min-w-[1020px]">
          {pendencias.map((pendencia) => (
            <TableRow key={pendencia.id}>
              <TableCell
                className={`${CELL} font-mono text-theme-xs text-gray-800 dark:text-white/90`}
              >
                {pendencia.table}
              </TableCell>
              <TableCell className={MUTED_CELL}>
                {formatDate(pendencia.date_update)}
              </TableCell>
              <TableCell className={MUTED_CELL}>
                {pendencia.numero_inpi || "—"}
              </TableCell>
              <TableCell className={MUTED_CELL}>
                {pendencia.codigo || "—"}
              </TableCell>
              <TableCell className={MOTIVO_CELL}>{pendencia.motivo}</TableCell>
              <TableCell className={MUTED_CELL}>
                {formatDateTime(pendencia.created_at)}
              </TableCell>
              <TableCell className={CELL}>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPending(pendencia)}
                >
                  Resolver
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableFrame>
      )}

      {/* Sempre montado: o <dialog> precisa continuar no DOM durante a animação
          de saída. Fechado, ele é `display: none` e não renderiza nada. */}
      <ResolverPendenciaDialog
        pending={pending}
        onClose={() => setPending(null)}
        onResolved={(id) => {
          setResolved((prev) => [...prev, id]);
          onChanged();
        }}
      />
    </TableCard>
  );
}

// Valor do rádio "É um processo novo". Os outros valores são ids numéricos de
// processo, então não há como colidir.
const NOVO = "novo";

const CHOICE_LABEL =
  "flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 px-4 py-3 text-sm text-gray-700 has-checked:border-brand-500 has-checked:bg-brand-50 dark:border-gray-800 dark:text-gray-300 dark:has-checked:bg-brand-500/[0.12]";
const SECTION_TITLE =
  "mb-2 text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400";

// O que a busca dos candidatos devolveu: nada ainda, a resposta ou o erro.
type Candidatos =
  | { status: "loading" }
  | { status: "ready"; data: CandidatosDaPendencia }
  | { status: "error"; message: string };

// Escolha manual do dono de uma linha em quarentena. A carga não soube decidir
// sozinha, então a tela mostra a linha e os processos possíveis lado a lado e
// só grava depois de uma escolha explícita.
function ResolverPendenciaDialog({
  pending,
  onClose,
  onResolved,
}: {
  pending: CargaPendencia | null;
  onClose: () => void;
  onResolved: (id: string) => void;
}) {
  const toast = useToast();
  const [candidatos, setCandidatos] = useState<Candidatos>({
    status: "loading",
  });
  const [choice, setChoice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Guarda a última linha para o conteúdo não sumir durante a animação de saída
  // (o pai zera `pending` assim que o modal começa a fechar). A troca de linha
  // limpa a escolha, o erro e os candidatos, que eram da linha anterior.
  const [shown, setShown] = useState<CargaPendencia | null>(pending);
  if (pending && pending !== shown) {
    setShown(pending);
    setCandidatos({ status: "loading" });
    setChoice(null);
    setError(null);
  }

  // Busca a cada abertura, e não uma vez por linha: entre uma abertura e outra
  // uma carga pode ter rodado e mudado quem são os candidatos.
  useEffect(() => {
    if (!pending) return;
    let active = true;

    (async () => {
      try {
        const res = await backendFetch(`/pendencias/${pending.id}/candidatos`);
        const body = await res.json().catch(() => null);
        if (!active) return;

        if (res.ok && Array.isArray(body?.candidatos)) {
          setCandidatos({ status: "ready", data: body as CandidatosDaPendencia });
        } else {
          // A mensagem da API fica em inglês, como ela sai.
          setCandidatos({
            status: "error",
            message: body?.message ?? `A API respondeu HTTP ${res.status}.`,
          });
        }
      } catch {
        if (active) {
          setCandidatos({
            status: "error",
            message: "Erro de conexão com o servidor.",
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [pending]);

  async function handleConfirm() {
    if (!shown || !choice) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await backendFetch("/resolver-pendencia", {
        method: "POST",
        body: JSON.stringify(
          choice === NOVO
            ? { id: shown.id, novo: true }
            : { id: shown.id, processo_id: choice },
        ),
      });
      // Esta rota responde com o código HTTP de verdade (200, 400, 404, 409,
      // 502...), ao contrário das listagens da tela.
      const body = (await res.json().catch(() => null)) as AcaoDaCarga | null;

      if (res.status === 200 && body?.resultado) {
        toast.success(
          body.resultado === "inserido"
            ? `Linha gravada como processo novo (id_${body.processo_id}).`
            : `Linha gravada no processo id_${body.processo_id}.`,
        );
        onResolved(shown.id);
        onClose();
      } else {
        setError(body?.message ?? `A API respondeu HTTP ${res.status}.`);
      }
    } catch {
      setError("Erro de conexão com o servidor.");
    } finally {
      setSubmitting(false);
    }
  }

  // A linha que veio junto com os candidatos é a mais recente; a da lista serve
  // enquanto a busca não volta.
  const pendencia =
    candidatos.status === "ready" ? candidatos.data.pendencia : shown;
  const linha = Object.entries(pendencia?.linha ?? {});

  return (
    <Modal isOpen={pending !== null} onClose={onClose}>
      <h4 className="mb-2 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Resolver linha em quarentena
      </h4>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        A carga não soube dizer de qual processo é esta linha do arquivo do
        INPI. Escolha o processo a que ela pertence, ou diga que é um processo
        novo.
      </p>

      {pendencia && (
        <>
          <p className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-theme-xs text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
            {pendencia.motivo}
          </p>

          <div className="mt-5">
            <p className={SECTION_TITLE}>
              Linha do arquivo{" "}
              <span className="font-mono normal-case">({pendencia.table})</span>
            </p>
            {linha.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                A linha não tem colunas guardadas.
              </p>
            ) : (
              <dl className="custom-scrollbar grid max-h-52 grid-cols-[auto_1fr] gap-x-4 gap-y-1 overflow-y-auto rounded-lg border border-gray-200 px-4 py-3 text-theme-xs dark:border-gray-800">
                {linha.map(([coluna, valor]) => (
                  // `contents`: o par entra direto na grade de duas colunas.
                  <div key={coluna} className="contents">
                    <dt className="font-mono text-gray-500 dark:text-gray-400">
                      {coluna}
                    </dt>
                    <dd className="break-words text-gray-800 dark:text-white/90">
                      {formatValor(valor)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </>
      )}

      <fieldset className="mt-5" disabled={submitting}>
        <legend className={SECTION_TITLE}>De qual processo é esta linha?</legend>

        {candidatos.status === "loading" ? (
          <div role="status" aria-label="Carregando os processos possíveis">
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
        ) : candidatos.status === "error" ? (
          <Alert
            variant="error"
            title="Não foi possível carregar os processos possíveis"
            message={candidatos.message}
          />
        ) : (
          <div className="space-y-2">
            {candidatos.data.candidatos.length === 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Nenhum processo com este número foi encontrado na base.
              </p>
            )}
            {candidatos.data.candidatos.map((candidato) => (
              <label key={candidato.processo_id} className={CHOICE_LABEL}>
                <input
                  type="radio"
                  name="processo-da-pendencia"
                  value={candidato.processo_id}
                  checked={choice === candidato.processo_id}
                  onChange={() => setChoice(candidato.processo_id)}
                  className="mt-0.5 accent-brand-500"
                />
                <span className="break-words">{rotuloDoCandidato(candidato)}</span>
              </label>
            ))}
            <label className={CHOICE_LABEL}>
              <input
                type="radio"
                name="processo-da-pendencia"
                value={NOVO}
                checked={choice === NOVO}
                onChange={() => setChoice(NOVO)}
                className="mt-0.5 accent-brand-500"
              />
              <span>É um processo novo</span>
            </label>
          </div>
        )}
      </fieldset>

      {error && (
        <div className="mt-5">
          <Alert
            variant="error"
            title="Não foi possível resolver a linha"
            message={error}
          />
        </div>
      )}

      <div className="flex items-center gap-3 mt-8 lg:justify-end">
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          size="sm"
          onClick={handleConfirm}
          disabled={submitting || !choice || candidatos.status !== "ready"}
        >
          {submitting ? "Gravando..." : "Confirmar"}
        </Button>
      </div>
    </Modal>
  );
}

// "Processo id_123 — código X — <rótulo> — <datas>", só com o que existir.
function rotuloDoCandidato(candidato: CandidatoDaPendencia): string {
  const datas = formatDatasDoProcesso(candidato.datas);

  return [
    `Processo ${candidato.id}`,
    candidato.codigo ? `código ${candidato.codigo}` : null,
    candidato.rotulo,
    datas || null,
  ]
    .filter(Boolean)
    .join(" — ");
}

// Valor de uma coluna da linha do CSV. Quase sempre texto; o resto (número,
// lista) sai como JSON para não virar "[object Object]".
function formatValor(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  return typeof valor === "string" ? valor : JSON.stringify(valor);
}
