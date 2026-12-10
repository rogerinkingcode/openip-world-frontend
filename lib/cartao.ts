// Regras do cartão de crédito no navegador: bandeira pelo número, máscara,
// validação e a troca do cartão por um token antes de qualquer envio.
//
// O número e o código de segurança NUNCA vão para o nosso backend. Saem daqui
// só o token, a bandeira, os 4 últimos dígitos, a validade e o nome impresso —
// é o modelo dos gateways reais (o SDK deles gera o token no navegador) e o que
// a norma PCI exige de quem não é certificado para guardar cartão.

export type Bandeira =
  | "visa"
  | "mastercard"
  | "elo"
  | "amex"
  | "hipercard"
  | "diners"
  | "discover"
  | "jcb";

interface RegraDaBandeira {
  id: Bandeira;
  nome: string;
  prefixo: RegExp;
  // Quantidade de dígitos aceita.
  tamanhos: number[];
  cvv: number;
  // Posições dos espaços na máscara (Amex é 4-6-5).
  grupos: number[];
  // Gradiente do cartão desenhado.
  cor: string;
}

// A ordem importa: Elo e Hipercard usam faixas que começam como Visa, Discover
// e Diners, então são testados antes.
const REGRAS: RegraDaBandeira[] = [
  {
    id: "elo",
    nome: "Elo",
    prefixo:
      /^(4011(78|79)|43(1274|8935)|45(1416|7393|763[12])|50(4175|6699|67[0-7]\d|9000)|627780|63(6297|6368)|650(03[^4]|04\d|05[01]|4(0[5-9]|3\d|8[5-9]|9\d)|5([0-2]\d|3[0-8])|9([2-6]\d|7[0-8])|541|700|720|901)|651652|655000|655021)/,
    tamanhos: [16],
    cvv: 3,
    grupos: [4, 4, 4, 4],
    cor: "from-[#1c1c1c] via-[#2d2d2d] to-[#00a4e0]",
  },
  {
    id: "hipercard",
    nome: "Hipercard",
    prefixo: /^(606282|3841)/,
    tamanhos: [13, 16, 19],
    cvv: 3,
    grupos: [4, 4, 4, 4, 3],
    cor: "from-[#8c0a12] via-[#b3131b] to-[#e8414a]",
  },
  {
    id: "amex",
    nome: "American Express",
    prefixo: /^3[47]/,
    tamanhos: [15],
    cvv: 4,
    grupos: [4, 6, 5],
    cor: "from-[#0b5c8c] via-[#1683bd] to-[#5bc0de]",
  },
  {
    id: "diners",
    nome: "Diners Club",
    prefixo: /^3(0[0-5]|[689])/,
    tamanhos: [14, 16],
    cvv: 3,
    grupos: [4, 6, 4],
    cor: "from-[#1f3f6e] via-[#2c5a96] to-[#7fa6d8]",
  },
  {
    id: "jcb",
    nome: "JCB",
    prefixo: /^35(2[89]|[3-8])/,
    tamanhos: [16, 19],
    cvv: 3,
    grupos: [4, 4, 4, 4, 3],
    cor: "from-[#0e4c2f] via-[#147a4a] to-[#3fb67a]",
  },
  {
    id: "discover",
    nome: "Discover",
    prefixo: /^6(011|4[4-9]|5)/,
    tamanhos: [16, 19],
    cvv: 3,
    grupos: [4, 4, 4, 4, 3],
    cor: "from-[#7a3b00] via-[#c25e00] to-[#ff9a1f]",
  },
  {
    id: "mastercard",
    nome: "Mastercard",
    prefixo: /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/,
    tamanhos: [16],
    cvv: 3,
    grupos: [4, 4, 4, 4],
    cor: "from-[#16161d] via-[#3a2a45] to-[#eb001b]",
  },
  {
    id: "visa",
    nome: "Visa",
    prefixo: /^4/,
    tamanhos: [13, 16, 19],
    cvv: 3,
    grupos: [4, 4, 4, 4, 3],
    cor: "from-[#1a1f71] via-[#2b3a9e] to-[#4f6bed]",
  },
];

// Antes de reconhecer a bandeira: cartão neutro e máscara padrão.
const PADRAO = {
  nome: "",
  tamanhos: [16],
  cvv: 3,
  grupos: [4, 4, 4, 4],
  cor: "from-[#465fff] via-[#5f72ff] to-[#9cb9ff]",
};

export function somenteDigitos(texto: string) {
  return texto.replace(/\D/g, "");
}

export function regraDoNumero(numero: string) {
  const digitos = somenteDigitos(numero);
  return REGRAS.find((regra) => regra.prefixo.test(digitos)) ?? null;
}

export function nomeDaBandeira(bandeira: string) {
  return REGRAS.find((regra) => regra.id === bandeira)?.nome ?? bandeira;
}

export function corDaBandeira(bandeira: string | null) {
  return REGRAS.find((regra) => regra.id === bandeira)?.cor ?? PADRAO.cor;
}

export function limitesDoNumero(numero: string) {
  const regra = regraDoNumero(numero) ?? PADRAO;
  return { maximo: Math.max(...regra.tamanhos), cvv: regra.cvv, grupos: regra.grupos };
}

/** "4111111111111111" -> "4111 1111 1111 1111" (Amex: "3782 822463 10005"). */
export function formataNumero(numero: string) {
  const { maximo, grupos } = limitesDoNumero(numero);
  const digitos = somenteDigitos(numero).slice(0, maximo);
  const partes: string[] = [];
  let inicio = 0;
  for (const tamanho of grupos) {
    if (inicio >= digitos.length) break;
    partes.push(digitos.slice(inicio, inicio + tamanho));
    inicio += tamanho;
  }
  return partes.join(" ");
}

/** "0427" -> "04/27", com o mês limitado a 01–12 enquanto se digita. */
export function formataValidade(texto: string) {
  let digitos = somenteDigitos(texto).slice(0, 4);
  // "5" vira "05": nenhum mês começa com dígito maior que 1.
  if (digitos.length === 1 && Number(digitos) > 1) digitos = `0${digitos}`;
  if (digitos.length >= 2 && (Number(digitos.slice(0, 2)) === 0 || Number(digitos.slice(0, 2)) > 12)) {
    digitos = digitos.slice(0, 1);
  }
  return digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2)}` : digitos;
}

/** Dígito verificador (Luhn), que todo número de cartão real tem. */
export function luhnValido(numero: string) {
  const digitos = somenteDigitos(numero);
  let soma = 0;
  for (let i = 0; i < digitos.length; i++) {
    let d = Number(digitos[digitos.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    soma += d;
  }
  return digitos.length > 0 && soma % 10 === 0;
}

export interface DadosDoCartao {
  numero: string;
  nome: string;
  // "MM/AA"
  validade: string;
  cvv: string;
}

export type ErrosDoCartao = Partial<Record<keyof DadosDoCartao, string>>;

export function validaCartao(dados: DadosDoCartao, agora = new Date()): ErrosDoCartao {
  const erros: ErrosDoCartao = {};
  const digitos = somenteDigitos(dados.numero);
  const regra = regraDoNumero(digitos);

  if (!regra) erros.numero = "Bandeira não aceita ou número incompleto.";
  else if (!regra.tamanhos.includes(digitos.length)) erros.numero = "Número incompleto.";
  else if (!luhnValido(digitos)) erros.numero = "Número de cartão inválido.";

  if (dados.nome.trim().length < 2) erros.nome = "Informe o nome impresso no cartão.";

  const [mes, ano] = dados.validade.split("/").map(Number);
  if (!mes || !ano || dados.validade.length !== 5) {
    erros.validade = "Use o formato MM/AA.";
  } else {
    const anoCompleto = 2000 + ano;
    const vencido =
      anoCompleto < agora.getFullYear() ||
      (anoCompleto === agora.getFullYear() && mes < agora.getMonth() + 1);
    if (vencido) erros.validade = "Cartão vencido.";
  }

  const cvvEsperado = regra?.cvv ?? PADRAO.cvv;
  if (somenteDigitos(dados.cvv).length !== cvvEsperado) {
    erros.cvv = `O código tem ${cvvEsperado} dígitos.`;
  }

  return erros;
}

export interface CartaoTokenizado {
  tokenDoCartao: string;
  bandeira: Bandeira;
  ultimos4: string;
  mesValidade: number;
  anoValidade: number;
  nomeImpresso: string;
}

/**
 * Troca o cartão por um token de uso único. Por enquanto o gateway é fictício
 * (backend: PAGAMENTO_GATEWAY=ficticio) e o token é gerado aqui mesmo. Com um
 * gateway real, só esta função muda: ela passa a chamar o SDK dele, e o resto
 * da tela e do backend segue igual.
 */
export async function tokenizaCartao(dados: DadosDoCartao): Promise<CartaoTokenizado> {
  const digitos = somenteDigitos(dados.numero);
  const regra = regraDoNumero(digitos);
  if (!regra) throw new Error("Bandeira não aceita.");
  const [mes, ano] = dados.validade.split("/").map(Number);
  return {
    tokenDoCartao: `tok_ficticio_${crypto.randomUUID()}`,
    bandeira: regra.id,
    ultimos4: digitos.slice(-4),
    mesValidade: mes,
    anoValidade: 2000 + ano,
    nomeImpresso: dados.nome.trim().toUpperCase(),
  };
}
