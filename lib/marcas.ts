import type { MarcaAba, MarcaArquivos } from "./types";

// As abas da tela, na ordem. A chave é contrato com a API (ABAS em
// MarcaArquivosPainelServices): mudar aqui exige mudar lá.
export const MARCA_ABAS: { key: MarcaAba; label: string }[] = [
  { key: "todas", label: "Todas" },
  { key: "alerta", label: "Com alerta" },
  { key: "conferidas", label: "Conferidas" },
  { key: "aguardando", label: "Aguardando" },
  { key: "falhas", label: "Falhas" },
];

// Link que a API transforma em redirecionamento para o bucket, como na RPI.
export function marcaDownloadPath(id: string, arquivoId: string) {
  return `/api/backend/marcas-arquivos/${id}/arquivos/${arquivoId}/download`;
}

// Abre o PDF na página do dado. O "#page" sobrevive ao redirecionamento.
export function marcaPdfNaPagina(id: string, arquivoId: string, pagina: number) {
  return `${marcaDownloadPath(id, arquivoId)}?ver=1#page=${pagina}`;
}

// Na fila ou baixando: a tela se atualiza sozinha enquanto houver alguma.
export function marcaEmAndamento(marca: MarcaArquivos) {
  return marca.status_download === "pendente" || marca.status_download === "baixando";
}

// O certificado vira "Certificado"; o inteiro teor, o código do despacho
// ("IPAS029") ou, sem ele, a RPI.
export function rotuloArquivoMarca(arquivo: MarcaArquivos["arquivos"][number]) {
  if (arquivo.origem === "certificado") return "Certificado";
  return arquivo.codigo_despacho ?? (arquivo.numero_rpi ? `RPI ${arquivo.numero_rpi}` : `PDF ${arquivo.sequencia}`);
}
