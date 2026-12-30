// Mesma conta de backend/src/auth/limitesDoPlano.ts (conexoesDoPlano): o painel
// mostra as conexões mudando enquanto o admin digita, sem ida ao servidor. Quem
// vale é o backend — se as duas divergirem, a lista recarregada depois de salvar
// mostra o número real.
//
// Lógica: uma requisição pesada leva até ~2 s. Quem pode fazer N por minuto
// precisa de N/60 × 2 ao mesmo tempo para usar o plano inteiro. Mínimo 3 (o uso
// real vem em rajadas, e com menos um plano pequeno era recusado antes do limite
// por minuto), máximo 10 (um terço das 30 conexões da API com o banco).
const DURACAO_MEDIA_SEGUNDOS = 2;
export const MAX_SIMULTANEAS = 10;
export const MIN_SIMULTANEAS = 3;

export const MIN_REQUISICOES_POR_MINUTO = 1;
export const MAX_REQUISICOES_POR_MINUTO = 10_000;
// O mesmo teto que o backend aceita (PlanoServices).
export const MAX_REQUISICOES_POR_MES = 1_000_000_000;

export function conexoesDoPlano(requisicoesPorMinuto: number) {
  const calculado = Math.ceil((requisicoesPorMinuto / 60) * DURACAO_MEDIA_SEGUNDOS);
  return Math.min(MAX_SIMULTANEAS, Math.max(MIN_SIMULTANEAS, calculado));
}
