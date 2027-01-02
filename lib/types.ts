// Tipos espelhando o que o backend retorna.

// Registro completo do usuário (GET /user).
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  profilePhoto: string | null;
  role: string;
  isBlocked: boolean;
  createdAt: string;
}

// Conta na tela de gestão de usuários (GET /users), só para admin.
export interface ManagedUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  profilePhoto: string | null;
  role: string;
  isBlocked: boolean;
  createdAt: string;
  // Quantidade de tokens da conta: total, de API e credenciais do MCP.
  tokens: number;
  tokensApi: number;
  tokensMcp: number;
  plano: { id: string; nome: string };
  // Até quando a conta pode usar a API e o MCP (null: nunca contratou).
  acessoAte: string | null;
  // O acesso atual é o período de teste.
  emTeste: boolean;
  // ISO 3166-1, duas letras. Define a moeda da conta.
  pais: string;
}

// Cota de requisições do ciclo mensal em andamento. O ciclo conta do dia em que
// o plano começou, não do mês do calendário.
export interface CotaDoCiclo {
  limite: number;
  // null: contador indisponível no momento.
  usadas: number | null;
  cicloInicio: string;
  renovaEm: string;
}

// Uso da API por uma conta num dia (GET /users/:id/uso-api), lido do registro de
// uso da API. Os picos contam só o que foi atendido; as recusadas não rodaram.
export interface UsoDoDia {
  dia: string;
  requisicoes: number;
  recusadasSimultaneas: number;
  recusadasMinuto: number;
  // Recusadas porque a cota do ciclo mensal acabou.
  recusadasMensal: number;
  erros: number;
  picoPorMinuto: number;
  picoSimultaneas: number;
}

export interface UsoDaApi {
  dias: number;
  // false: a API está sem o registro de uso em arquivo neste ambiente.
  disponivel: boolean;
  // Admin não passa pelos limites do plano.
  isenta: boolean;
  plano: {
    nome: string;
    requisicoesPorMinuto: number;
    requisicoesPorMes: number;
    conexoesSimultaneas: number;
  };
  // null: admin, ou conta sem plano em dia.
  cota: CotaDoCiclo | null;
  uso: Omit<UsoDoDia, "dia"> & {
    // Recusadas por conexões com a conta longe do limite por minuto.
    recusadasComFolga: number;
    conexoesApertadas: boolean;
    tetoDoPlano: boolean;
    porDia: UsoDoDia[];
  };
}

// Plano de uso da API (GET /planos), só para admin. As conexões simultâneas vêm
// calculadas pelo backend a partir das requisições por minuto.
// Real para contas do Brasil, dólar para as demais (pelo país da conta).
export type Moeda = "BRL" | "USD";

export interface Plano {
  id: string;
  nome: string;
  requisicoesPorMinuto: number;
  // Cota de requisições por ciclo mensal da conta.
  requisicoesPorMes: number;
  // Preço de um mês no Brasil, em centavos de real.
  precoCentavos: number;
  // O mesmo fora do Brasil, em centavos de dólar. 0: não é vendido lá.
  precoDolarCentavos: number;
  conexoesSimultaneas: number;
  ordem: number;
  updatedAt: string;
  // Contas neste plano.
  usuarios: number;
}

export interface UsersPage {
  items: ManagedUser[];
  total: number;
  page: number;
  pageSize: number;
}

// read: só endpoints de leitura. write: leitura e escrita (apenas admin emite).
export type TokenScope = "read" | "write";

// api: sistemas do cliente. mcp: app desktop do MCP, uma credencial por
// funcionário. Por baixo é o mesmo par de chaves.
export type TokenTipo = "api" | "mcp";

// Token de API (GET /authorizations). O backend não devolve segredos: só o final
// do refresh token vigente, para o dono identificar qual é.
export interface AuthorizationToken {
  id: string;
  name: string | null;
  scope: TokenScope;
  tipo: TokenTipo;
  refreshTokenHint: string;
  accessExpiresAt: string;
  // Prazo para renovar; cada renovação o estende.
  refreshExpiresAt: string;
  revokedAt: string | null;
  // manual: o dono revogou. refresh_token_reuse: o backend revogou porque um
  // refresh token já usado foi reapresentado (possível vazamento).
  revokedReason: "manual" | "refresh_token_reuse" | null;
  createdAt: string;
  updatedAt: string;
}

// Resposta de POST /authorization. É a única vez que o par de tokens volta
// completo do backend, então a UI mostra o valor inteiro só nesse momento.
export interface CreatedAuthorization {
  status: number;
  message: string;
  token_type: "Bearer";
  access_token: string;
  // Validade do access token em segundos.
  expires_in: number;
  expires_at: string;
  refresh_token: string;
  refresh_expires_at: string;
  scope: TokenScope;
}

// Um arquivo do INPI acompanhado pelo controle de atualizações.
// created_at e last_update não vêm do backend: a tela não os exibe.
export interface UpdateRecord {
  id: string;
  source: string;
  url: string;
  table: string;
  file_size: string;
  file_type: string;
  download_link: string;
  // true = já estamos em dia com o INPI; false = atualiza nas próximas 24h.
  update_status: boolean;
  // true = o arquivo do INPI já está baixado e conferido no servidor.
  // É a etapa anterior ao update_status: primeiro o arquivo chega, depois os
  // dados dele entram no banco.
  download_status: boolean;
  // Por que ainda está pendente, quando o subsistema soube dizer. Só aparece
  // enquanto update_status for false.
  status_detail?: string | null;
  // Data da última atualização do arquivo no INPI.
  date_update: string;
  // Quando o sistema checou por atualização (roda todo dia, tendo mudado ou não).
  updated_at: string;
}

// Resposta de GET /list-all-updates: uma lista por tabela de controle.
export interface UpdatesOverview {
  marcas_atualizacoes: UpdateRecord[];
  patentes_atualizacoes: UpdateRecord[];
  programas_computador_atualizacoes: UpdateRecord[];
  contratos_transferencia_tecnologia_atualizacoes: UpdateRecord[];
  desenhos_industriais_atualizacoes: UpdateRecord[];
}

// Uma linha que a carga deixou de fora (quarentena) por não conseguir ligá-la
// a um processo com certeza. O banco segue com a versão anterior do processo.
export interface CargaPendencia {
  // BigInt no banco; chega como texto.
  id: string;
  source: string;
  table: string;
  // Publicação do INPI de onde a linha veio (DATE puro, como em UpdateRecord).
  date_update: string | null;
  carga_id: string;
  motivo: string;
  numero_inpi: string | null;
  codigo: string | null;
  // A linha como veio do CSV, já limpa. Aparece no modal de resolver.
  linha: Record<string, unknown>;
  created_at: string;
}

// Resposta de GET /list-pendencias. A lista tem teto (as mais recentes); o
// total conta todas.
export interface CargaPendencias {
  total: number;
  pendencias: CargaPendencia[];
}

// Um processo que a carga removeu da base por ter saído do INPI. A cópia fica
// guardada (lixeira) até expira_em. A linha inteira do processo não vem do
// backend: só um nome curto, quando a categoria tem um.
export interface ProcessoRemovido {
  // BigInt no banco; chega como texto.
  id: string;
  // Tabela principal de onde o processo saiu.
  table: string;
  // O id que o processo tinha na tabela principal (BigInt; chega como texto).
  processo_id: string;
  numero_inpi: string | null;
  codigo: string | null;
  // Elemento nominativo da marca ou título do programa. Patentes, desenhos e
  // contratos não têm um campo assim e vêm com null.
  rotulo: string | null;
  carga_id: string;
  removido_em: string;
  expira_em: string;
}

// Resposta de GET /list-removidos: só o que ainda não venceu. A lista tem teto
// (os mais recentes); o total conta todos.
export interface ProcessosRemovidos {
  total: number;
  removidos: ProcessoRemovido[];
}

// Resposta de POST /liberar-freio, no sucesso (HTTP 202) e no erro (400, 403,
// 409, 502, 503). A mensagem é da API, em inglês.
export interface LiberacaoDoFreio {
  status: number;
  message: string;
}

// Um processo que pode ser o dono de uma linha em quarentena: está na mesma
// tabela principal e tem o mesmo número do INPI.
export interface CandidatoDaPendencia {
  // O id numérico (BigInt; chega como texto). É o que volta em
  // POST /resolver-pendencia.
  processo_id: string;
  // O mesmo id no formato público da API: "id_123".
  id: string;
  codigo: string | null;
  numero_inpi: string | null;
  rotulo: string | null;
  // Colunas de data preenchidas do processo ("data_deposito": "2020-02-01").
  datas: Record<string, string>;
}

// Resposta de GET /pendencias/:id/candidatos. A lista tem teto de 50.
export interface CandidatosDaPendencia {
  pendencia: CargaPendencia;
  candidatos: CandidatoDaPendencia[];
}

// Resposta de POST /resolver-pendencia e POST /restaurar-removido, no sucesso
// (HTTP 200) e no erro (400, 403, 404, 409, 502, 503). A mensagem é da API, em
// inglês; `resultado` e `processo_id` só vêm no sucesso.
export interface AcaoDaCarga {
  status: number;
  message: string;
  resultado?: "atualizado" | "inserido" | "restaurado";
  // Id numérico do processo gravado ou restaurado (BigInt; chega como texto).
  processo_id?: string;
}

// Um arquivo de uma seção da RPI (o PDF, o ZIP com XML/TXT).
export interface RpiArquivo {
  id: string;
  nome_arquivo: string;
  // Como o INPI anuncia o link: "PDF", "XML", "TXT".
  formato: string;
  // Texto do link na página do INPI ("PDF 1", "PDF 2").
  rotulo: string;
  bytes: number | null;
  download_status: boolean;
  // Por que o envio ao bucket falhou, quando falhou.
  status_detail: string | null;
  // Pode ser baixado pelo painel (está no bucket).
  in_bucket: boolean;
}

// Uma seção de uma edição da RPI: uma linha da tabela.
export interface RpiSecao {
  id: string;
  numero_rpi: number;
  secao: string;
  // Data da edição no INPI (DATE puro, lido em UTC).
  data_publicacao: string;
  // true = todos os arquivos da seção estão no bucket.
  download_status: boolean;
  // true = os dados dos arquivos já estão na base.
  update_status: boolean;
  // Com update_status false, o motivo da falha. Com true (seções em PDF), os
  // despachos gravados com alerta, para conferir com o PDF.
  status_detail: string | null;
  // Quando a página da RPI foi lida com esta edição nela.
  verificado_em: string;
  arquivos: RpiArquivo[];
}

// Resposta de GET /rpi/secoes: uma lista por seção, todas presentes.
export interface RpiOverview {
  secoes: Record<string, RpiSecao[]>;
  monitoramento: RpiMonitoramento;
}

// Um acesso do job da RPI à página do INPI.
export interface RpiAcessoInpi {
  acessado_em: string;
  // "fora_do_ar": 5xx, falha de rede ou sem resposta em 30 s.
  // "resposta_inesperada": a página abriu, mas o formato mudou.
  resultado: "ok" | "fora_do_ar" | "resposta_inesperada";
  http_status: number | null;
  detalhe: string | null;
  // A edição da primeira linha da página, quando deu para ler.
  numero_rpi: number | null;
}

export interface RpiConferencia {
  conferido_em: string;
  numero_rpi: number | null;
  completa: boolean;
  pendencias: { secao: string | null; problema: string }[];
}

// O job da RPI só acessa o INPI enquanto a edição da semana está incompleta.
export interface RpiMonitoramento {
  ultimo_acesso: RpiAcessoInpi | null;
  ultimo_acesso_ok: string | null;
  // Primeira falha da sequência atual de acessos que não deram certo.
  falha_desde: string | null;
  // A conferência de sábado mais recente.
  ultima_conferencia: RpiConferencia | null;
}

// Revisão das seções da RPI publicadas só em PDF (GET /rpi/revisao/:secao).
export type RpiCampoRevisaoTipo = "texto" | "textoLongo" | "data" | "json";

export interface RpiCampoRevisao {
  chave: string;
  rotulo: string;
  tipo: RpiCampoRevisaoTipo;
}

export interface RpiItemRevisao {
  id: string;
  sequencia: number;
  // Uma linha que identifica o registro (processo, nome, código).
  resumo: string;
  // Página do PDF onde o registro começa.
  pagina: number;
  // "alerta" = alguma conferência automática não fechou; "conferido" = revisado.
  status_extracao: "alerta" | "conferido" | "ok";
  extraido_por: string;
  alertas: string[];
  conferido_por: string | null;
  conferido_em: string | null;
  correcoes: Record<string, { antes: string; depois: string }> | null;
  // Valor atual de cada campo editável. Datas em AAAA-MM-DD; tabelas como lista.
  valores: Record<string, unknown>;
}

export interface RpiRevisao {
  secao: string;
  numero_rpi: number;
  // O PDF da seção, para abrir na página do registro.
  pdf: { id: string; nome_arquivo: string } | null;
  campos: RpiCampoRevisao[];
  itens: RpiItemRevisao[];
}

// PDFs das patentes (GET /patentes-arquivos).
export type PatenteAba = "todas" | "alerta" | "conferidas" | "aguardando" | "falhas";

export interface PatenteArquivo {
  id: string;
  // Posição na página da patente no INPI.
  sequencia: number;
  descricao: string;
  // "publicado" = pedido ou patente na íntegra; "despacho" = peça do andamento.
  origem: "publicado" | "despacho";
  numero_rpi: number | null;
  codigo_despacho: string | null;
  nome_arquivo: string;
  bytes: number | null;
  in_bucket: boolean;
}

export interface PatenteArquivos {
  // Id da linha de patentes_arquivos: é a chave das rotas do painel.
  id: string;
  // Id da patente (id_<número>) e o código atual dela no INPI, que muda entre
  // publicações. Nulos quando a patente saiu da base.
  patente_id: string | null;
  codigo_interno: string | null;
  numero_inpi: string;
  titulo: string | null;
  // "agendado" = chegou com o teto do dia atingido; entra na fila às 0h05.
  status_download: "agendado" | "pendente" | "baixando" | "concluido" | "falhou";
  // Motivo da falha ou da nova tentativa.
  status_detail: string | null;
  status_extracao: "pendente" | "ok" | "alerta" | "conferido";
  extracao_detalhe: string | null;
  alertas_pendentes: number;
  solicitado_em: string;
  verificado_em: string | null;
  extraido_em: string | null;
  arquivos: PatenteArquivo[];
}

export interface PatentesPagina {
  total: number;
  page: number;
  pageSize: number;
  contagens: Record<PatenteAba, number>;
  itens: PatenteArquivos[];
}

// Revisão de uma patente (GET /patentes-arquivos/:id/revisao). Cada documento
// traz os próprios campos: uma carta-patente não tem os de um parecer.
export interface PatenteCampoRevisao {
  chave: string;
  rotulo: string;
  tipo: "texto" | "textoLongo" | "data" | "lista" | "json";
}

export interface PatenteItemRevisao {
  id: string;
  sequencia: number;
  resumo: string;
  // Página do PDF a abrir.
  pagina: number;
  status_extracao: "alerta" | "conferido" | "ok";
  extraido_por: string;
  alertas: string[];
  conferido_por: string | null;
  conferido_em: string | null;
  correcoes: Record<string, { antes: string; depois: string }> | null;
  campos: PatenteCampoRevisao[];
  valores: Record<string, unknown>;
}

export interface PatenteRevisao {
  id: string;
  numero_inpi: string;
  itens: PatenteItemRevisao[];
}

// PDFs das marcas (GET /marcas-arquivos).
export type MarcaAba = "todas" | "alerta" | "conferidas" | "aguardando" | "falhas";

export interface MarcaArquivo {
  id: string;
  // Posição na página da marca no INPI.
  sequencia: number;
  descricao: string;
  // "certificado" = certificado de registro; "despacho" = inteiro teor de um despacho.
  origem: "certificado" | "despacho";
  numero_rpi: number | null;
  codigo_despacho: string | null;
  // Despacho como o INPI escreve ("Deferimento do pedido").
  despacho: string | null;
  nome_arquivo: string;
  bytes: number | null;
  in_bucket: boolean;
}

export interface MarcaArquivos {
  // Id da linha de marcas_arquivos: é a chave das rotas do painel.
  id: string;
  // Id da marca (id_<número>) e o código atual dela no INPI, que muda entre
  // publicações. Nulos quando a marca saiu da base.
  marca_id: string | null;
  codigo_interno: string | null;
  numero_inpi: string;
  // Elemento nominativo da marca (nulo nas figurativas).
  titulo: string | null;
  // "agendado" = chegou com o teto do dia atingido; entra na fila às 0h05.
  status_download: "agendado" | "pendente" | "baixando" | "concluido" | "falhou";
  // Motivo da falha ou da nova tentativa.
  status_detail: string | null;
  status_extracao: "pendente" | "ok" | "alerta" | "conferido";
  extracao_detalhe: string | null;
  alertas_pendentes: number;
  solicitado_em: string;
  verificado_em: string | null;
  extraido_em: string | null;
  arquivos: MarcaArquivo[];
}

export interface MarcasPagina {
  total: number;
  page: number;
  pageSize: number;
  contagens: Record<MarcaAba, number>;
  itens: MarcaArquivos[];
}

// Revisão de uma marca (GET /marcas-arquivos/:id/revisao). Cada documento
// traz os próprios campos: um certificado não tem os de um parecer.
export interface MarcaCampoRevisao {
  chave: string;
  rotulo: string;
  tipo: "texto" | "textoLongo" | "data" | "lista" | "json";
}

export interface MarcaItemRevisao {
  id: string;
  sequencia: number;
  resumo: string;
  // Página do PDF a abrir.
  pagina: number;
  status_extracao: "alerta" | "conferido" | "ok";
  extraido_por: string;
  alertas: string[];
  conferido_por: string | null;
  conferido_em: string | null;
  correcoes: Record<string, { antes: string; depois: string }> | null;
  campos: MarcaCampoRevisao[];
  valores: Record<string, unknown>;
}

export interface MarcaRevisao {
  id: string;
  numero_inpi: string;
  itens: MarcaItemRevisao[];
}

// Periodicidade de compra (GET /periodicidades, admin). Valor = preço mensal ×
// meses, menos o desconto.
export interface Periodicidade {
  id: string;
  nome: string;
  meses: number;
  descontoPercentual: number;
  disponivel: boolean;
  updatedAt: string;
}

export type TipoDeUso = "api" | "mcp";

export interface UsoDoTipo {
  minuto: number;
  hoje: number;
}

// Situação da conta para o dashboard (GET /minha-conta).
export interface MinhaConta {
  // Admin não é cobrado nem limitado.
  isento: boolean;
  moeda: Moeda;
  plano: {
    id: string;
    nome: string;
    servico: string;
    requisicoesPorMinuto: number;
    requisicoesPorMes: number;
    precoCentavos: number;
  };
  acesso: {
    ativo: boolean;
    validaAte: string | null;
    origem: "pagamento" | "cortesia" | "teste" | null;
    periodicidade: string | null;
    // O período de teste acabou e nada foi contratado depois dele.
    testeEncerrado: boolean;
  };
  // null: contador indisponível no momento.
  uso: Record<TipoDeUso, UsoDoTipo> | null;
  // null: admin, ou conta sem plano em dia.
  cota: CotaDoCiclo | null;
  minutoReiniciaEm: number;
}

// Catálogo de compra (GET /pagamento/catalogo). Os valores vêm calculados.
export interface CatalogoPlano {
  id: string;
  nome: string;
  requisicoesPorMinuto: number;
  requisicoesPorMes: number;
  precoCentavos: number;
  // valorCentavos é o que a compra cobra, já com o crédito da troca de plano
  // abatido (creditoCentavos, zero quando não há). O valor cheio é a soma dos dois.
  precos: {
    periodicidadeId: string;
    valorCentavos: number;
    creditoCentavos: number;
    semDescontoCentavos: number;
  }[];
}

export interface Catalogo {
  // Moeda de todos os preços do catálogo.
  moeda: Moeda;
  periodicidades: { id: string; nome: string; meses: number; descontoPercentual: number }[];
  servicos: { id: string; nome: string; planos: CatalogoPlano[] }[];
}

// Cartão salvo. Nunca o número inteiro: só o que se mostra.
export interface CartaoSalvo {
  id: string;
  bandeira: string;
  ultimos4: string;
  mesValidade: number;
  anoValidade: number;
  nomeImpresso: string;
  createdAt: string;
}

export interface PagamentoFeito {
  id: string;
  valorCentavos: number;
  moeda: Moeda;
  // Abatido pelo tempo não usado do plano anterior, na troca para um plano maior.
  creditoCentavos: number;
  descontoPercentual: number;
  meses: number;
  cartaoBandeira: string;
  cartaoUltimos4: string;
  status: "pendente" | "aprovado" | "recusado";
  motivoRecusa: string | null;
  createdAt: string;
  plano: { nome: string };
  periodicidade: { nome: string };
  assinatura: { validaAte: string } | null;
}
