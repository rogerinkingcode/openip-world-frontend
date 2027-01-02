"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import MoneyInput from "@/components/form/input/MoneyInput";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { useToast } from "@/context/ToastContext";
import { useUser } from "@/context/UserContext";
import Switch from "@/components/form/switch/Switch";
import { backendFetch } from "@/lib/api";
import {
  conexoesDoPlano,
  MAX_REQUISICOES_POR_MES,
  MAX_REQUISICOES_POR_MINUTO,
  MIN_REQUISICOES_POR_MINUTO,
} from "@/lib/planos";
import type { Periodicidade, Plano } from "@/lib/types";

const CARD_CLASS =
  "overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]";
const PLANO_CLASS =
  "flex flex-col rounded-xl border border-gray-200 p-5 dark:border-gray-800";

function CardHeader() {
  return (
    <div className="px-5 py-4 sm:px-6 sm:py-5">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
        Planos
      </h3>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Preço mensal e limites de uso de cada plano. Os limites valem para a
        conta inteira, somando todos os tokens dela, e mudam na hora para todos
        os clientes do plano. O preço vale para as próximas compras.
        Administradores não são limitados nem cobrados.
      </p>
      <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
        Cada plano tem dois preços: em <strong className="font-semibold">real</strong>, para
        clientes do Brasil, e em <strong className="font-semibold">dólar</strong>, para clientes
        de qualquer outro país. O sistema escolhe pelo país do cliente, sem converter um no
        outro. Os descontos por periodicidade valem para os dois.
      </p>
    </div>
  );
}

export function PlanosSkeleton() {
  return (
    <div role="status" aria-label="Carregando planos" className={CARD_CLASS}>
      <CardHeader />
      <div className="grid gap-4 border-t border-gray-100 p-5 dark:border-gray-800 sm:p-6 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={PLANO_CLASS}>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="mt-6 h-11 w-full rounded-lg" />
            <Skeleton className="mt-5 h-11 w-full rounded-lg" />
            <Skeleton className="mt-5 h-11 w-full rounded-lg" />
            <Skeleton className="mt-5 h-16 w-full rounded-lg" />
            <Skeleton className="mt-5 h-9 w-24 self-end rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

// A página é só de admin. Esconder no menu é conforto; quem garante é a API, que
// recusa não-admin mesmo que alguém digite a URL.
export default function PlanosView() {
  const { user, error } = useUser();

  if (!user && !error) return <PlanosSkeleton />;

  if (user?.role !== "admin") {
    return (
      <Alert
        variant="error"
        title="Acesso restrito"
        message="Esta página é exclusiva para administradores."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PlanosManager />
      <PeriodicidadesManager />
    </div>
  );
}

function PlanosManager() {
  const [planos, setPlanos] = useState<Plano[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await backendFetch("/planos");
      const body = await res.json();
      if (body?.status !== 200) {
        setError(body?.message ?? "Não foi possível carregar os planos.");
        return;
      }
      setPlanos(body.items as Plano[]);
      setError(null);
    } catch {
      setError("Erro de conexão com o servidor.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial vinda da API
    void load();
  }, [load]);

  if (!planos && !error) return <PlanosSkeleton />;

  return (
    <div className={CARD_CLASS}>
      <CardHeader />
      {error && (
        <div className="px-5 pb-5 sm:px-6">
          <Alert
            variant="error"
            title="Não foi possível carregar os planos"
            message={error}
          />
        </div>
      )}
      {planos && (
        <div className="grid gap-4 border-t border-gray-100 p-5 dark:border-gray-800 sm:p-6 lg:grid-cols-3">
          {planos.map((plano) => (
            // A key com updatedAt remonta o cartão com os valores salvos.
            <PlanoCard key={`${plano.id}:${plano.updatedAt}`} plano={plano} onSaved={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function Detalhe({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-theme-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span className="text-sm font-medium text-gray-800 dark:text-white/90">
        {children}
      </span>
    </div>
  );
}

function PlanoCard({ plano, onSaved }: { plano: Plano; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [nome, setNome] = useState(plano.nome);
  const [requisicoes, setRequisicoes] = useState(String(plano.requisicoesPorMinuto));
  const [porMes, setPorMes] = useState(String(plano.requisicoesPorMes));
  const [precoCentavos, setPrecoCentavos] = useState(plano.precoCentavos);
  const [precoDolarCentavos, setPrecoDolarCentavos] = useState(plano.precoDolarCentavos);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valor = Number(requisicoes);
  const valido =
    Number.isInteger(valor) &&
    valor >= MIN_REQUISICOES_POR_MINUTO &&
    valor <= MAX_REQUISICOES_POR_MINUTO;
  const valorPorMes = Number(porMes);
  const porMesValido = Number.isInteger(valorPorMes) && valorPorMes >= 1 && valorPorMes <= MAX_REQUISICOES_POR_MES;
  const precoValido = precoCentavos >= 1;
  const alterado =
    nome.trim() !== plano.nome ||
    valor !== plano.requisicoesPorMinuto ||
    valorPorMes !== plano.requisicoesPorMes ||
    precoCentavos !== plano.precoCentavos ||
    precoDolarCentavos !== plano.precoDolarCentavos;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) {
      setError("Informe o nome do plano.");
      return;
    }
    if (!valido) {
      setError(
        `As requisições por minuto devem ser um número inteiro de ${MIN_REQUISICOES_POR_MINUTO} a ${MAX_REQUISICOES_POR_MINUTO.toLocaleString("pt-BR")}.`,
      );
      return;
    }
    if (!porMesValido) {
      setError("As requisições por mês devem ser um número inteiro maior que zero.");
      return;
    }
    if (!precoValido) {
      setError("Informe o preço mensal no Brasil.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await backendFetch(`/planos/${plano.id}`, {
        method: "PUT",
        body: JSON.stringify({
          nome: nome.trim(),
          requisicoesPorMinuto: valor,
          requisicoesPorMes: valorPorMes,
          precoCentavos,
          precoDolarCentavos,
        }),
      });
      const body = await res.json();
      if (body?.status === 200) {
        toast.success(`Plano ${nome.trim()} atualizado.`);
        await onSaved();
      } else {
        setError(body?.message ?? "Não foi possível salvar o plano.");
      }
    } catch {
      setError("Erro de conexão com o servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className={PLANO_CLASS}>
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-base font-semibold text-gray-800 dark:text-white/90">
          {plano.nome}
        </h4>
        <span className="text-theme-xs text-gray-500 dark:text-gray-400">
          {plano.usuarios} {plano.usuarios === 1 ? "cliente" : "clientes"}
        </span>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <Label htmlFor={`plano-nome-${plano.id}`}>Nome</Label>
          <Input
            id={`plano-nome-${plano.id}`}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={60}
            autoComplete="off"
          />
        </div>
        <div>
          <Label htmlFor={`plano-preco-${plano.id}`}>Preço mensal no Brasil (R$)</Label>
          <MoneyInput
            id={`plano-preco-${plano.id}`}
            moeda="BRL"
            centavos={precoCentavos}
            onCentavos={setPrecoCentavos}
            error={!precoValido}
            hint="Para clientes brasileiros."
          />
        </div>
        <div>
          <Label htmlFor={`plano-preco-dolar-${plano.id}`}>Preço mensal no exterior (US$)</Label>
          <MoneyInput
            id={`plano-preco-dolar-${plano.id}`}
            moeda="USD"
            centavos={precoDolarCentavos}
            onCentavos={setPrecoDolarCentavos}
            hint={
              precoDolarCentavos > 0
                ? "Para clientes de outros países."
                : "Sem preço: este plano não é vendido fora do Brasil."
            }
          />
        </div>
        <div>
          <Label htmlFor={`plano-requisicoes-${plano.id}`}>
            Requisições por minuto
          </Label>
          <Input
            id={`plano-requisicoes-${plano.id}`}
            type="number"
            inputMode="numeric"
            min={MIN_REQUISICOES_POR_MINUTO}
            max={MAX_REQUISICOES_POR_MINUTO}
            step={1}
            value={requisicoes}
            onChange={(e) => setRequisicoes(e.target.value)}
            error={!valido}
          />
        </div>
        <div>
          <Label htmlFor={`plano-por-mes-${plano.id}`}>Requisições por mês</Label>
          <Input
            id={`plano-por-mes-${plano.id}`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_REQUISICOES_POR_MES}
            step={1}
            value={porMes}
            onChange={(e) => setPorMes(e.target.value)}
            error={!porMesValido}
            hint="Cota de cada ciclo mensal da conta. Acabou, o cliente sobe de plano ou espera o ciclo virar."
          />
        </div>
      </div>

      <div className="mt-4 space-y-2 rounded-lg bg-gray-50 p-3 dark:bg-white/[0.03]">
        <Detalhe label="Conexões simultâneas">
          {valido ? conexoesDoPlano(valor) : "—"}
        </Detalhe>
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">
          Calculado das requisições por minuto: quantas o cliente pode ter em
          andamento ao mesmo tempo (no máximo 10).
        </p>
      </div>

      {error && (
        <div className="mt-4">
          <Alert variant="error" title="Não foi possível salvar" message={error} />
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3 pt-1">
        <span className="text-theme-xs text-gray-400 dark:text-gray-500">
          Atualizado em {new Date(plano.updatedAt).toLocaleDateString("pt-BR")}
        </span>
        <Button size="sm" type="submit" disabled={saving || !alterado}>
          {saving ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------ periodicidades

function PeriodicidadesManager() {
  const [itens, setItens] = useState<Periodicidade[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const body = await (await backendFetch("/periodicidades")).json();
      if (body?.status !== 200) {
        setError(body?.message ?? "Não foi possível carregar as periodicidades.");
        return;
      }
      setItens(body.items as Periodicidade[]);
      setError(null);
    } catch {
      setError("Erro de conexão com o servidor.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial vinda da API
    void load();
  }, [load]);

  return (
    <div className={CARD_CLASS}>
      <div className="px-5 py-4 sm:px-6 sm:py-5">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          Periodicidades
        </h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Por quanto tempo o cliente pode comprar o plano e o desconto de cada
          opção, aplicado sobre o total. Só as ligadas aparecem na compra; quem
          já comprou numa periodicidade desligada não é afetado.
        </p>
      </div>
      {error && (
        <div className="px-5 pb-5 sm:px-6">
          <Alert variant="error" title="Não foi possível carregar" message={error} />
        </div>
      )}
      <div className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-800 dark:border-gray-800">
        {itens === null && !error
          ? Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="ml-auto h-11 w-48 rounded-lg" />
              </div>
            ))
          : itens?.map((item) => (
              <PeriodicidadeLinha key={`${item.id}:${item.updatedAt}`} item={item} onSaved={load} />
            ))}
      </div>
    </div>
  );
}

function PeriodicidadeLinha({ item, onSaved }: { item: Periodicidade; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [desconto, setDesconto] = useState(String(item.descontoPercentual));
  const [saving, setSaving] = useState(false);

  const valor = Number(desconto);
  const valido = desconto !== "" && Number.isInteger(valor) && valor >= 0 && valor <= 90;

  async function envia(dados: { descontoPercentual?: number; disponivel?: boolean }, sucesso: string) {
    setSaving(true);
    try {
      const body = await (
        await backendFetch(`/periodicidades/${item.id}`, { method: "PUT", body: JSON.stringify(dados) })
      ).json();
      if (body?.status === 200) {
        toast.success(sucesso);
        await onSaved();
      } else {
        toast.error(body?.message ?? "Não foi possível salvar.");
      }
    } catch {
      toast.error("Erro de conexão com o servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (valido) void envia({ descontoPercentual: valor }, `Desconto da periodicidade ${item.nome.toLowerCase()} atualizado.`);
      }}
      className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6"
    >
      <div className="min-w-0 flex-1">
        <Switch
          label={item.nome}
          description={`${item.meses} ${item.meses === 1 ? "mês" : "meses"} · ${item.disponivel ? "à venda" : "fora da venda"}`}
          checked={item.disponivel}
          disabled={saving}
          onChange={(disponivel) =>
            void envia(
              { disponivel },
              disponivel ? `${item.nome} liberada para compra.` : `${item.nome} retirada da compra.`,
            )
          }
        />
      </div>
      <div className="flex items-center gap-3">
        <Label htmlFor={`desconto-${item.id}`} className="mb-0 whitespace-nowrap">
          Desconto (%)
        </Label>
        <Input
          id={`desconto-${item.id}`}
          type="number"
          inputMode="numeric"
          min={0}
          max={90}
          step={1}
          value={desconto}
          onChange={(e) => setDesconto(e.target.value)}
          error={!valido}
          className="w-24"
        />
        <Button size="sm" type="submit" disabled={saving || !valido || valor === item.descontoPercentual}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
