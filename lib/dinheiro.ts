import type { Moeda } from "@/lib/types";

// Dinheiro trafega em centavos inteiros (como no backend); só vira texto na tela, na
// escrita de cada moeda: R$ 1.234,56 e US$ 1,234.56.
const MOEDAS: Record<Moeda, { simbolo: string; numero: Intl.NumberFormat }> = {
  BRL: { simbolo: "R$", numero: new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
  USD: { simbolo: "US$", numero: new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
};

export function dinheiro(centavos: number, moeda: Moeda) {
  const { simbolo, numero } = MOEDAS[moeda];
  return `${simbolo}\u00a0${numero.format(centavos / 100)}`;
}
