"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SalvarCartao } from "@/app/(admin)/pagamento/adicionar-cartao-dialog";
import CampoDoPais from "@/app/(admin)/pagamento/campo-do-pais";
import { PagamentoSkeleton } from "@/app/(admin)/pagamento/comum";
import Contratar, { type Compra, type RespostaDaCompra } from "@/app/(admin)/pagamento/contratar";
import FormasDePagamento, { type RemoverCartao } from "@/app/(admin)/pagamento/formas-de-pagamento";
import { contrata } from "@/app/(admin)/pagamento/pagamento-view";
import Alert from "@/components/ui/alert/Alert";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import type { CartaoTokenizado } from "@/lib/cartao";
import { apagaEscolha, guardaEscolha, leEscolha } from "@/lib/escolha";
import type { CartaoSalvo, Catalogo, Moeda } from "@/lib/types";
import SeusDados, { DADOS_VAZIOS, focaCampo, validaDados, type DadosDaConta, type ErrosDaConta } from "./seus-dados";

interface Publico {
  pais: string;
  catalogos: Record<Moeda, Catalogo>;
}

const ERROS_DO_CADASTRO: Record<number, string> = {
  409: "Já existe uma conta com este e-mail. Entre com ela para pagar, ou use outro e-mail.",
  429: "Muitos cadastros feitos a partir desta rede. Tente novamente mais tarde.",
};

export default function CheckoutView() {
  const router = useRouter();
  const toast = useToast();
  const [publico, setPublico] = useState<Publico | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pais, setPais] = useState("");
  // Só na memória da página, e já sem número nem código: o cartão vai para a conta
  // quando ela passa a existir, ao finalizar.
  const [cartoes, setCartoes] = useState<(CartaoSalvo & { tokenizado: CartaoTokenizado })[]>([]);
  const [dados, setDados] = useState<DadosDaConta>(DADOS_VAZIOS);
  const [erros, setErros] = useState<ErrosDaConta>({});
  const [erroDaConta, setErroDaConta] = useState<string | null>(null);
  // Conta criada e compra não: tentar de novo não pode cadastrar outra vez.
  const contaCriada = useRef(false);

  const carrega = useCallback(async () => {
    try {
      const body = await (await backendFetch("/pagamento/publico")).json();
      if (body?.status !== 200) throw new Error();
      setPublico({ pais: body.pais, catalogos: body.catalogos });
      // Recarregar os preços não desfaz o país que a pessoa escolheu.
      setPais((atual) => atual || body.pais);
      setErro(null);
    } catch {
      setErro("Verifique sua conexão e recarregue a página.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial vinda da API
    void carrega();
  }, [carrega]);

  const salvarCartao: SalvarCartao = async (tokenizado) => {
    const { tokenDoCartao, ...exibicao } = tokenizado;
    const cartao = { ...exibicao, id: tokenDoCartao, createdAt: new Date().toISOString() };
    setCartoes((atuais) => [{ ...cartao, tokenizado }, ...atuais]);
    return { status: 200, cartao };
  };

  const removerCartao: RemoverCartao = async (id) => {
    setCartoes((atuais) => atuais.filter((c) => c.id !== id));
    return { status: 200 };
  };

  function alteraDados(novos: DadosDaConta) {
    setDados(novos);
    // Depois da primeira tentativa, os erros acompanham a digitação.
    if (Object.keys(erros).length > 0) setErros(validaDados(novos));
  }

  async function criaConta(): Promise<boolean> {
    const encontrados = validaDados(dados);
    setErros(encontrados);
    setErroDaConta(null);
    if (Object.keys(encontrados).length > 0) {
      toast.error("Confira os seus dados para finalizar.");
      focaCampo(Object.keys(encontrados)[0]);
      return false;
    }
    const body = await (
      await backendFetch("/cadastro", {
        method: "POST",
        body: JSON.stringify({
          firstName: dados.nome.trim(),
          lastName: dados.sobrenome.trim(),
          email: dados.email.trim(),
          password: dados.senha,
          pais,
        }),
      })
    ).json();
    // A resposta já traz o cookie de sessão.
    if (body?.status === 201) return true;
    setErroDaConta(ERROS_DO_CADASTRO[body?.status] ?? "Não foi possível criar a conta. Tente novamente.");
    if (body?.status === 409) focaCampo("email");
    return false;
  }

  async function comprar(compra: Compra): Promise<RespostaDaCompra> {
    if (!contaCriada.current) {
      if (!(await criaConta())) return null;
      contaCriada.current = true;
    }
    // Daqui em diante há conta e sessão: dando certo ou não, a página vira a da
    // conta, com a mesma escolha pronta para tentar de novo.
    const escolha = { servicoId: leEscolha().servicoId ?? "", planoId: compra.planoId, periodicidadeId: compra.periodicidadeId };
    guardaEscolha({ ...escolha, idempotencia: compra.idempotencia });
    try {
      const escolhido = cartoes.find((c) => c.id === compra.cartao.id);
      const salvo = await (
        await backendFetch("/pagamento/cartoes", { method: "POST", body: JSON.stringify(escolhido?.tokenizado) })
      ).json();
      const body = salvo?.status === 200 ? await contrata({ ...compra, cartao: salvo.cartao }) : salvo;
      // Com resposta, a próxima tentativa é outra cobrança. Sem resposta, a mesma
      // chave segue com a escolha e repetir não cobra duas vezes.
      if (body?.status === 200) apagaEscolha();
      else guardaEscolha(escolha);
      return body;
    } finally {
      router.refresh();
    }
  }

  if (!publico) {
    return erro ? <Alert variant="error" title="Não foi possível carregar os planos" message={erro} /> : <PagamentoSkeleton />;
  }

  return (
    <div className="space-y-6">
      <Contratar
        catalogo={publico.catalogos[pais === "BR" ? "BRL" : "USD"]}
        cartoes={cartoes}
        conta={null}
        salvarCartao={salvarCartao}
        comprar={comprar}
        onMudou={carrega}
        pais={<CampoDoPais pais={pais} onChange={setPais} />}
      >
        <SeusDados dados={dados} erros={erros} erro={erroDaConta} onChange={alteraDados} />
      </Contratar>
      <FormasDePagamento
        cartoes={cartoes}
        descricao="O cartão só é salvo na sua conta ao finalizar a compra. Guardamos só a bandeira, o final e a validade."
        salvar={salvarCartao}
        remover={removerCartao}
        onMudou={() => {}}
      />
    </div>
  );
}
