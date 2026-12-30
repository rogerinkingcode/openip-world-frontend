"use client";

import { useEffect, useState } from "react";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { CopyIcon, DownloadIcon } from "@/icons";
import { backendFetch } from "@/lib/api";
import { BASE_URL } from "@/lib/api-docs";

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

export default function AppDownload() {
  const [situacao, setSituacao] = useState<Situacao>({ tipo: "carregando" });

  useEffect(() => {
    let ativo = true;
    (async () => {
      let nova: Situacao = { tipo: "indisponivel" };
      try {
        // Pelo proxy (mesma origem): evita CORS. O comando do TI usa o endereço absoluto.
        const res = await backendFetch(`/app-mcp/versao/${SISTEMA}`);
        if (res.ok) nova = { tipo: "publicada", ...(await res.json()) };
      } catch {
        // Sem conexão ou sem versão publicada: o card avisa e o resto da tela segue.
      }
      if (ativo) setSituacao(nova);
    })();
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-gray-200 bg-white px-5 py-4 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6 sm:py-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            App do MCP
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Instale no computador de cada funcionário, escolha a IA e cole a credencial criada abaixo.
          </p>
        </div>
        <div className="shrink-0 sm:text-right">
          {situacao.tipo === "carregando" && (
            <>
              <Skeleton className="h-11 w-[186px] rounded-lg" />
              <Skeleton className="mt-2 h-4 w-32 sm:ml-auto" />
            </>
          )}
          {situacao.tipo === "publicada" && (
            <>
              {/* Link, e não fetch: a API redireciona para o bucket, e quem baixa é o navegador. */}
              <a
                href={`/api/backend/app-mcp/download/${SISTEMA}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
              >
                <DownloadIcon className="size-4" />
                Baixar para Windows
              </a>
              <p className="mt-2 text-theme-xs text-gray-500 dark:text-gray-400">
                Versão {situacao.versao} ·{" "}
                {(situacao.tamanho / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB
              </p>
            </>
          )}
          {situacao.tipo === "indisponivel" && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Download indisponível no momento.
            </p>
          )}
        </div>
      </div>

      {situacao.tipo === "publicada" && <ComandoTI />}
    </section>
  );
}

// Opção para quem instala em várias máquinas de uma vez. Fica recolhida, para não
// pesar para quem só quer o botão.
function ComandoTI() {
  const [aberto, setAberto] = useState(false);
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
    <div className="border-t border-gray-100 pt-4 dark:border-gray-800">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className="flex items-center gap-1.5 text-sm font-medium text-gray-600 transition hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
      >
        <svg
          className={`size-4 transition-transform ${aberto ? "rotate-90" : ""}`}
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path d="M7.5 5l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Instalar por linha de comando (para o TI)
      </button>

      {aberto && (
        <div className="mt-3">
          <p className="mb-2 text-theme-xs text-gray-500 dark:text-gray-400">
            Para instalar em várias máquinas: abra o PowerShell e cole o comando. Ele baixa o app,
            confere a integridade e inicia a instalação.
          </p>
          <div className="relative rounded-lg border border-gray-200 bg-gray-50 p-3 pr-12 dark:border-gray-800 dark:bg-gray-900">
            <code className="block overflow-x-auto whitespace-pre font-mono text-theme-xs text-gray-700 dark:text-gray-300">
              {COMANDO}
            </code>
            <button
              type="button"
              onClick={copiar}
              className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-theme-xs font-medium text-gray-600 shadow-theme-xs ring-1 ring-inset ring-gray-200 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-gray-700"
            >
              <CopyIcon className="size-3.5" />
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
