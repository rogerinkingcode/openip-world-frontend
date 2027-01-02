import Link from "next/link";
import Logo from "@/components/common/Logo";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { comDestino } from "@/lib/destino";

// Páginas abertas a quem não tem conta: sem menu lateral e sem nada que dependa de sessão.
export default function PublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-app-screen flex-col">
      <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <ThemeToggleButton />
            <Link
              href={comDestino("/login", "pagamento")}
              className="inline-flex h-11 items-center rounded-lg bg-white px-4 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
            >
              Entrar
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">{children}</main>

      {/* Crédito exigido pela licença do IPinfo Lite, que informa o país do visitante. */}
      <footer className="mx-auto w-full max-w-6xl px-4 pb-6 text-theme-xs text-gray-400 dark:text-gray-500 md:px-6">
        IP address data is powered by{" "}
        <a href="https://ipinfo.io" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600 dark:hover:text-gray-300">
          IPinfo
        </a>
      </footer>
    </div>
  );
}
