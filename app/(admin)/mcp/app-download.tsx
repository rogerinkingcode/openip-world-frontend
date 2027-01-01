"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Button from "@/components/ui/button/Button";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { useUser } from "@/context/UserContext";
import { CheckLineIcon, CopyIcon, DownloadIcon, LockIcon, TerminalIcon, WindowsIcon } from "@/icons";
import { backendFetch } from "@/lib/api";
import { BASE_URL } from "@/lib/api-docs";
import type { MinhaConta } from "@/lib/types";

// Só Windows por enquanto; o nome é o mesmo que o app usa ao se atualizar.
const SISTEMA = "windows-amd64";

// Comando para o TI instalar pela linha de comando: baixa o app da API pública,
// confere o hash SHA-256 que a própria API informa e só então executa. Não é um
// "script da internet executado direto" — é um download verificado.
const COMANDO =
  `[Net.ServicePointManager]::SecurityProtocol='Tls12'; ` +
  `$u='${BASE_URL}/app-mcp'; $i=irm "$u/versao/${SISTEMA}"; ` +
  `$f="$env:TEMP\\OpenIP-World-MCP.exe"; iwr "$u/download/${SISTEMA}" -OutFile $f; ` +
  `if((Get-FileHash $f -Algorithm SHA256).Hash -eq $i.sha256){ Start-Process $f } ` +
  `else { Remove-Item $f; throw 'Download corrompido' }`;

type Situacao =
  | { tipo: "carregando" }
  | { tipo: "publicada"; versao: string; tamanho: number }
  | { tipo: "indisponivel" };

type Acesso = "carregando" | "liberado" | "bloqueado" | "erro";

const BOTAO =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600";

async function buscaVersao(): Promise<Situacao> {
  try {
    // Pelo proxy (mesma origem): evita CORS. O comando usa o endereço absoluto.
    const res = await backendFetch(`/app-mcp/versao/${SISTEMA}`);
    if (res.ok) return { tipo: "publicada", ...(await res.json()) };
  } catch {
    // Sem conexão ou sem versão publicada: o card avisa e o resto da tela segue.
  }
  return { tipo: "indisponivel" };
}

async function buscaAcesso(): Promise<Acesso> {
  try {
    const body = await (await backendFetch("/minha-conta")).json();
    if (body?.status !== 200) return "erro";
    const conta = body.conta as MinhaConta;
    return conta.isento || conta.acesso.ativo ? "liberado" : "bloqueado";
  } catch {
    return "erro";
  }
}

// O bloqueio é só desta tela: a rota de download continua pública porque o app
// instalado se atualiza por ela, sem login e mesmo com o plano vencido. Sem plano
// em dia, o app baixado não consulta nada.
export default function AppDownload() {
  const { user } = useUser();
  const [situacao, setSituacao] = useState<Situacao>({ tipo: "carregando" });
  const [acessoDaConta, setAcessoDaConta] = useState<Acesso>("carregando");
  // Admin não depende da consulta do plano: fica aberto mesmo se ela falhar.
  const acesso = user?.role === "admin" ? "liberado" : acessoDaConta;

  const carregaAcesso = useCallback(async () => setAcessoDaConta(await buscaAcesso()), []);

  useEffect(() => {
    (async () => setSituacao(await buscaVersao()))();
    (async () => carregaAcesso())();
  }, [carregaAcesso]);

  if (acesso === "carregando" || situacao.tipo === "carregando") return <AppDownloadSkeleton />;

  const liberado = acesso === "liberado";

  return (
    <Moldura>
      <div className="relative">
        {/* inert tira do clique e do teclado o que está atrás do aviso. */}
        <div inert={!liberado} className={liberado ? "" : "select-none opacity-60 blur-[3px]"}>
          <Opcoes>
            <CardWindows situacao={situacao} liberado={liberado} />
            <CardComando liberado={liberado && situacao.tipo === "publicada"} />
          </Opcoes>
        </div>
        {!liberado && <Bloqueio acesso={acesso} tentaDeNovo={carregaAcesso} />}
      </div>
    </Moldura>
  );
}

function Moldura({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">App do MCP</h3>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Instale no computador de cada funcionário, escolha a IA e cole a credencial criada abaixo.
      </p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Opcoes({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 lg:grid-cols-2">{children}</div>;
}

function Card({
  icone,
  titulo,
  descricao,
  children,
}: {
  icone: ReactNode;
  titulo: string;
  descricao: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-gray-200 p-5 dark:border-gray-800">
      <div className="flex items-center gap-4">
        {icone}
        <div className="min-w-0">
          <h4 className="text-base font-semibold text-gray-800 dark:text-white/90">{titulo}</h4>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{descricao}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-1 flex-col justify-end">{children}</div>
    </div>
  );
}

function CardWindows({ situacao, liberado }: { situacao: Situacao; liberado: boolean }) {
  return (
    <Card
      icone={
        // O azul é o da própria marca do Windows, igual nos dois temas.
        <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[#0078D4]/10 text-[#0078D4] dark:bg-[#0078D4]/20 dark:text-[#4CC2FF]">
          <WindowsIcon className="size-9" />
        </span>
      }
      titulo="Windows"
      descricao="Baixe, abra o arquivo e siga a tela."
    >
      <p className="mb-3 text-theme-xs text-gray-500 dark:text-gray-400">
        {situacao.tipo === "publicada"
          ? `Versão ${situacao.versao} · ${(situacao.tamanho / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`
          : "Download indisponível no momento."}
      </p>
      {liberado && situacao.tipo === "publicada" ? (
        // Link, e não fetch: a API redireciona para o bucket, e quem baixa é o navegador.
        <a href={`/api/backend/app-mcp/download/${SISTEMA}`} className={BOTAO}>
          <DownloadIcon className="size-4" />
          Baixar para Windows
        </a>
      ) : (
        <button type="button" disabled className={`${BOTAO} cursor-not-allowed opacity-50`}>
          <DownloadIcon className="size-4" />
          Baixar para Windows
        </button>
      )}
    </Card>
  );
}

function CardComando({ liberado }: { liberado: boolean }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(COMANDO);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Navegador sem permissão de área de transferência: o texto segue selecionável.
    }
  }

  return (
    <Card
      icone={
        <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gray-900 text-white dark:bg-gray-800">
          <TerminalIcon className="size-8" />
        </span>
      }
      titulo="Linha de comando"
      descricao="Para desenvolvedores e TI: cole no PowerShell."
    >
      <code className="mb-3 block truncate rounded-lg bg-gray-50 px-3 py-2.5 font-mono text-theme-xs text-gray-700 dark:bg-gray-900 dark:text-gray-300">
        {liberado ? COMANDO : "Comando indisponível no momento."}
      </code>
      <Button
        size="sm"
        variant="outline"
        className="h-11 w-full"
        disabled={!liberado}
        onClick={copiar}
        startIcon={copiado ? <CheckLineIcon className="size-4" /> : <CopyIcon className="size-4" />}
      >
        {copiado ? "Comando copiado" : "Copiar comando"}
      </Button>
    </Card>
  );
}

function Bloqueio({ acesso, tentaDeNovo }: { acesso: Acesso; tentaDeNovo: () => void }) {
  const semPlano = acesso === "bloqueado";

  return (
    <div className="absolute inset-0 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          <LockIcon className="size-5" />
        </span>
        <p className="mt-3 text-base font-semibold text-gray-800 dark:text-white/90">
          {semPlano ? "Disponível com um plano ativo" : "Não foi possível verificar o seu plano"}
        </p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {semPlano ? "Contrate ou renove o plano para baixar o app." : "Confira a conexão e tente de novo."}
        </p>
        {semPlano ? (
          <Link href="/pagamento" className={`${BOTAO} mt-4`}>
            Ver planos
          </Link>
        ) : (
          <Button size="sm" className="mt-4 h-11 w-full" onClick={tentaDeNovo}>
            Tentar de novo
          </Button>
        )}
      </div>
    </div>
  );
}

export function AppDownloadSkeleton() {
  return (
    <Moldura>
      <Opcoes>
        {["windows", "comando"].map((id) => (
          <div key={id} className="rounded-2xl border border-gray-200 p-5 dark:border-gray-800">
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 shrink-0 rounded-2xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-full max-w-56" />
              </div>
            </div>
            <Skeleton className="mt-5 h-[38px] rounded-lg" />
            <Skeleton className="mt-3 h-11 rounded-lg" />
          </div>
        ))}
      </Opcoes>
    </Moldura>
  );
}
