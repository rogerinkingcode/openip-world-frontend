// Para onde levar quem precisou entrar antes. O login e o cadastro recebem só o nome
// do destino (/login?destino=nova-credencial), e nunca um endereço: um endereço no
// link deixaria mandar o cliente do nosso login para o site de outra pessoa.
const DESTINOS: Record<string, string> = {
  // Quem clica em "Entrar" na página pública de pagamento volta para ela.
  pagamento: "/pagamento",
  // O botão "Criar credencial" do app do MCP abre este endereço (app.js, mcp-desktop).
  "nova-credencial": "/mcp?nova=credencial",
};

const INICIO = "/dashboard";

type Parametro = string | string[] | null | undefined;

export function caminhoDoDestino(destino: Parametro) {
  return typeof destino === "string" && Object.hasOwn(DESTINOS, destino) ? DESTINOS[destino] : INICIO;
}

/** "/login" ou "/cadastro" levando o destino junto, se for um dos conhecidos. */
export function comDestino(rota: "/login" | "/cadastro", destino: Parametro) {
  return caminhoDoDestino(destino) === INICIO ? rota : `${rota}?destino=${destino}`;
}

/** O login de quem tentou abrir `caminho` (com a query) sem sessão. */
export function loginPara(caminho: string) {
  const destino = Object.keys(DESTINOS).find((nome) => DESTINOS[nome] === caminho);
  return comDestino("/login", destino);
}
