import type { ReactNode } from "react";
import Badge from "@/components/ui/badge/Badge";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DocsIcon, TimeIcon } from "@/icons";
import { patenteDownloadPath, rotuloArquivoPatente } from "@/lib/patentes";
import { formatBytes } from "@/lib/rpi";
import type { PatenteArquivo, PatenteArquivos } from "@/lib/types";
import { formatDateTime } from "@/lib/updates";
import AvisoIcone from "../rpi/aviso-icone";

const COLUMNS = [
  "Patente",
  "Arquivos",
  // Download vem antes da leitura, por isso fica à esquerda da Situação.
  "Download",
  "Situação",
  "Pedida em",
  "Verificada em",
  "",
];

// Mesmo visual da tabela da RPI (rpi-table.tsx).
const HEAD_CELL =
  "px-5 py-3 font-medium text-gray-500 text-start text-theme-xs whitespace-nowrap dark:text-gray-400";
const CELL = "px-5 py-4 text-start whitespace-nowrap";
const MUTED_CELL = `${CELL} text-theme-sm text-gray-500 dark:text-gray-400`;
const FILE_LINK =
  "inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-theme-xs font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200";
const FILE_UNAVAILABLE =
  "inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-2.5 py-1.5 text-theme-xs font-medium text-gray-400 dark:border-gray-700 dark:text-gray-500";
const NEUTRAL_BUTTON =
  "inline-flex items-center whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 py-2 text-theme-xs font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03]";
const WARNING_BUTTON =
  "inline-flex items-center whitespace-nowrap rounded-lg border border-warning-300 bg-warning-25 px-3 py-2 text-theme-xs font-medium text-warning-700 shadow-theme-xs hover:bg-warning-50 dark:border-warning-500/40 dark:bg-warning-500/[0.08] dark:text-warning-400 dark:hover:bg-warning-500/15";
const DANGER_BUTTON =
  "inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-theme-xs font-medium text-error-600 shadow-theme-xs hover:bg-error-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-error-500 dark:hover:bg-error-500/15";

function TableCard({
  title,
  description,
  aside,
  children,
}: {
  title: ReactNode;
  description: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex flex-col gap-3 px-5 py-4 sm:px-6 sm:py-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {title}
          </h3>
          {description}
        </div>
        {aside}
      </div>
      {children}
    </div>
  );
}

function TableFrame({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-full overflow-x-auto custom-scrollbar">
      <Table className="min-w-[1000px]">
        <TableHeader className="border-y border-gray-100 dark:border-gray-800">
          <TableRow>
            {COLUMNS.map((column, i) => (
              <TableCell key={i} isHeader className={HEAD_CELL}>
                {column}
              </TableCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
          {children}
        </TableBody>
      </Table>
    </div>
  );
}

export default function PatentesTable({
  title,
  total,
  filtrada,
  alertas,
  rows,
  emAndamento,
  onDelete,
  onRevisar,
}: {
  title: string;
  total: number;
  filtrada: boolean;
  alertas: number;
  rows: PatenteArquivos[];
  emAndamento: boolean;
  onDelete: (patente: PatenteArquivos) => void;
  onRevisar: (patente: PatenteArquivos) => void;
}) {
  return (
    <TableCard
      title={title}
      description={
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {total === 0 ? (
            filtrada ? (
              "Nenhuma patente nesta situação."
            ) : (
              "Nenhuma patente teve os PDFs pedidos ainda. O pedido é feito pela API."
            )
          ) : (
            <>
              {total} {total === 1 ? "patente" : "patentes"}
              {alertas > 0 && (
                <>
                  {" "}
                  —{" "}
                  <span className="font-medium text-warning-600 dark:text-orange-400">
                    {alertas} com alerta para conferir
                  </span>
                </>
              )}
              .
            </>
          )}
        </p>
      }
      aside={
        emAndamento && (
          <p className="flex items-center gap-1.5 text-theme-xs text-gray-500 whitespace-nowrap dark:text-gray-400">
            <TimeIcon className="size-4" />
            Download em andamento — atualizando sozinha
          </p>
        )
      }
    >
      {rows.length > 0 && (
        <TableFrame>
          {rows.map((row) => (
            <Row key={row.id} row={row} onDelete={onDelete} onRevisar={onRevisar} />
          ))}
        </TableFrame>
      )}
    </TableCard>
  );
}

function Row({
  row,
  onDelete,
  onRevisar,
}: {
  row: PatenteArquivos;
  onDelete: (patente: PatenteArquivos) => void;
  onRevisar: (patente: PatenteArquivos) => void;
}) {
  const comAlerta = row.alertas_pendentes > 0;

  return (
    <TableRow
      className={
        row.status_download === "concluido"
          ? ""
          : "bg-warning-25 shadow-[inset_3px_0_0_0_var(--color-warning-500)] dark:bg-warning-500/[0.04]"
      }
    >
      <TableCell className={CELL}>
        <p className="font-mono text-theme-sm font-medium text-gray-800 dark:text-white/90">
          {row.numero_inpi}
        </p>
        {row.titulo && (
          <p
            className="mt-0.5 max-w-64 truncate text-theme-xs text-gray-500 dark:text-gray-400"
            title={row.titulo}
          >
            {row.titulo}
          </p>
        )}
      </TableCell>
      <TableCell className={CELL}>
        {/* Uma patente passa de 10 arquivos: quebram em linhas. */}
        <div className="flex max-w-md flex-wrap items-center gap-2">
          {row.arquivos.length === 0 ? (
            <span className="text-theme-xs text-gray-400">nenhum arquivo</span>
          ) : (
            row.arquivos.map((arquivo) => (
              <FileChip key={arquivo.id} patenteId={row.id} arquivo={arquivo} />
            ))
          )}
        </div>
      </TableCell>
      <TableCell className={CELL}>
        <DownloadBadge row={row} />
      </TableCell>
      <TableCell className={CELL}>
        <SituacaoBadge row={row} />
      </TableCell>
      <TableCell className={MUTED_CELL}>
        {formatDateTime(row.solicitado_em)}
      </TableCell>
      <TableCell className={MUTED_CELL}>
        {formatDateTime(row.verificado_em)}
      </TableCell>
      <TableCell className={`${CELL} text-end`}>
        <div className="flex items-center justify-end gap-2">
          {row.extraido_em && (
            <button
              type="button"
              onClick={() => onRevisar(row)}
              className={comAlerta ? WARNING_BUTTON : NEUTRAL_BUTTON}
              aria-label={`Revisar a patente ${row.numero_inpi}`}
            >
              {comAlerta
                ? "Revisar alertas"
                : row.status_extracao === "conferido"
                  ? "Ver conferidos"
                  : "Ver dados"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(row)}
            disabled={row.status_download === "baixando"}
            title={row.status_download === "baixando" ? "Aguarde o download terminar" : undefined}
            className={DANGER_BUTTON}
            aria-label={`Excluir os arquivos da patente ${row.numero_inpi}`}
          >
            Excluir
          </button>
        </div>
      </TableCell>
    </TableRow>
  );
}

function FileChip({
  patenteId,
  arquivo,
}: {
  patenteId: string;
  arquivo: PatenteArquivo;
}) {
  const rotulo = rotuloArquivoPatente(arquivo);

  if (!arquivo.in_bucket) {
    return (
      <span className={FILE_UNAVAILABLE} title={`${arquivo.descricao} — ainda não baixado`}>
        <DocsIcon className="size-4" />
        {rotulo}
      </span>
    );
  }

  const tamanho = formatBytes(arquivo.bytes);
  return (
    <a
      href={patenteDownloadPath(patenteId, arquivo.id)}
      title={tamanho ? `${arquivo.descricao} (${tamanho})` : arquivo.descricao}
      aria-label={`Baixar ${arquivo.descricao}`}
      className={FILE_LINK}
    >
      <DocsIcon className="size-4" />
      {rotulo}
    </a>
  );
}

function DownloadBadge({ row }: { row: PatenteArquivos }) {
  if (row.status_download === "concluido") {
    return (
      <Badge size="sm" color="info" title="Todos os arquivos estão no bucket">
        No bucket
      </Badge>
    );
  }

  if (row.status_download === "agendado") {
    return (
      <div className="flex items-center gap-1.5">
        <Badge size="sm" color="light">
          Agendado
        </Badge>
        <AvisoIcone rotulo="Por que está agendado">
          O limite diário de patentes foi atingido. O pedido entra na fila amanhã, às 0h05.
        </AvisoIcone>
      </div>
    );
  }

  const falhou = row.status_download === "falhou";
  const baixados = row.arquivos.filter((arquivo) => arquivo.in_bucket).length;

  return (
    <div className="flex items-center gap-1.5">
      <Badge size="sm" color={falhou ? "error" : "light"}>
        {falhou
          ? "Falhou"
          : row.status_download === "baixando"
            ? row.arquivos.length
              ? `Baixando ${baixados}/${row.arquivos.length}`
              : "Baixando"
            : "Na fila"}
      </Badge>
      {row.status_detail && (
        <AvisoIcone tom={falhou ? "error" : "warning"} rotulo="Motivo">
          {row.status_detail}
        </AvisoIcone>
      )}
    </div>
  );
}

function SituacaoBadge({ row }: { row: PatenteArquivos }) {
  if (row.status_extracao !== "pendente") {
    return (
      <Badge size="sm" color="success">
        Na base
      </Badge>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Badge size="sm" color="warning">
        Aguardando
      </Badge>
      <AvisoIcone rotulo="Por que está aguardando">
        {row.extracao_detalhe
          ? `A leitura falhou: ${row.extracao_detalhe}`
          : row.status_download === "concluido"
            ? "Os PDFs são lidos na verificação diária, às 5h."
            : "A leitura começa depois que todos os PDFs forem baixados."}
      </AvisoIcone>
    </div>
  );
}

export function PatentesTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <TableCard
      title={<Skeleton className="h-5 w-56" />}
      description={
        <div className="mt-1 flex h-5 items-center">
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
      }
    >
      <TableFrame>
        {Array.from({ length: rows }, (_, i) => (
          <TableRow key={i}>
            <TableCell className={CELL}>
              <Skeleton className="h-3.5 w-28" />
            </TableCell>
            <TableCell className={CELL}>
              <div className="flex gap-2">
                <Skeleton className="h-8 w-16 rounded-lg" />
                <Skeleton className="h-8 w-16 rounded-lg" />
              </div>
            </TableCell>
            <TableCell className={CELL}>
              <Skeleton className="h-[22px] w-20 rounded-full" />
            </TableCell>
            <TableCell className={CELL}>
              <Skeleton className="h-[22px] w-20 rounded-full" />
            </TableCell>
            <TableCell className={CELL}>
              <Skeleton className="h-3.5 w-28" />
            </TableCell>
            <TableCell className={CELL}>
              <Skeleton className="h-3.5 w-28" />
            </TableCell>
            <TableCell className={CELL}>
              <Skeleton className="ml-auto h-9 w-[72px] rounded-lg" />
            </TableCell>
          </TableRow>
        ))}
      </TableFrame>
    </TableCard>
  );
}
