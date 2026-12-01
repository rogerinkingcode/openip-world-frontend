import type { PatenteAba, PatenteArquivos } from "./types";

// As abas da tela, na ordem. A chave é contrato com a API (ABAS em
// PatenteArquivosPainelServices): mudar aqui exige mudar lá.
export const PATENTE_ABAS: { key: PatenteAba; label: string }[] = [
  { key: "todas", label: "Todas" },
  { key: "alerta", label: "Com alerta" },
  { key: "conferidas", label: "Conferidas" },
  { key: "aguardando", label: "Aguardando" },
  { key: "falhas", label: "Falhas" },
];

// Link que a API transforma em redirecionamento para o bucket, como na RPI.
export function patenteDownloadPath(id: string, arquivoId: string) {
  return `/api/backend/patentes-arquivos/${id}/arquivos/${arquivoId}/download`;
}

// Abre o PDF na página do dado. O "#page" sobrevive ao redirecionamento.
export function patentePdfNaPagina(id: string, arquivoId: string, pagina: number) {
  return `${patenteDownloadPath(id, arquivoId)}?ver=1#page=${pagina}`;
}

// Na fila ou baixando: a tela se atualiza sozinha enquanto houver alguma.
export function patenteEmAndamento(patente: PatenteArquivos) {
  return patente.status_download === "pendente" || patente.status_download === "baixando";
}

// "RPI 2734 - despacho 8.11" vira "8.11"; o documento publicado, "Publicado 2636".
export function rotuloArquivoPatente(arquivo: PatenteArquivos["arquivos"][number]) {
  if (arquivo.origem === "publicado") {
    return arquivo.numero_rpi ? `Publicado ${arquivo.numero_rpi}` : "Publicado";
  }
  return arquivo.codigo_despacho ?? `PDF ${arquivo.sequencia}`;
}
