// Dinheiro trafega em centavos inteiros (como no backend); só vira reais na tela.
const formato = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function reais(centavos: number) {
  return formato.format(centavos / 100);
}

/** "1.234,56", "1234.5" ou "99" em centavos; null se não for um valor. */
export function centavosDe(texto: string): number | null {
  const limpo = texto.trim().replace(/\s|R\$/g, "");
  if (!limpo) return null;
  // Com vírgula, ela é o decimal e os pontos são milhar; sem vírgula, o ponto é o decimal.
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100);
}

/** Centavos como texto editável ("99,90"). */
export function textoDeCentavos(centavos: number) {
  return (centavos / 100).toFixed(2).replace(".", ",");
}
