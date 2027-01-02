// O que o visitante escolheu na página pública de pagamento, para não recomeçar
// quando a página vira a da conta dele (depois de entrar ou de criar a conta).
const CHAVE = "openip:escolha-de-plano";

export interface Escolha {
  servicoId: string;
  planoId: string;
  periodicidadeId: string;
  // Da compra que ficou sem resposta: repetir com a mesma não cobra duas vezes.
  idempotencia?: string;
}

export function guardaEscolha(escolha: Escolha) {
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(escolha));
  } catch {
    // Sem storage a pessoa só escolhe de novo.
  }
}

export function leEscolha(): Partial<Escolha> {
  try {
    return (JSON.parse(sessionStorage.getItem(CHAVE) ?? "{}") as Partial<Escolha> | null) ?? {};
  } catch {
    return {};
  }
}

export function apagaEscolha() {
  try {
    sessionStorage.removeItem(CHAVE);
  } catch {
    // Nada guardado, nada a apagar.
  }
}
