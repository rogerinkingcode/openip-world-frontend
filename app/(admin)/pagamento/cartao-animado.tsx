"use client";

import type { ReactNode } from "react";
import { corDaBandeira, limitesDoNumero, nomeDaBandeira, regraDoNumero, somenteDigitos } from "@/lib/cartao";

export type CampoDoCartao = "numero" | "nome" | "validade" | "cvv" | null;

// Todas as cores ficam empilhadas e só a da bandeira atual aparece: gradiente
// não anima em CSS, mas opacidade sim, então a troca de bandeira vira um
// esmaecimento suave.
const CORES = ["visa", "mastercard", "elo", "amex", "hipercard", "diners", "discover", "jcb", null];

/** "4111 11" -> "4111 11•• •••• ••••": o que falta digitar aparece como bolinhas. */
function numeroNoCartao(numero: string) {
  const { grupos } = limitesDoNumero(numero);
  const digitos = somenteDigitos(numero);
  let posicao = 0;
  return grupos
    .slice(0, grupos.length === 5 ? 4 : grupos.length)
    .map((tamanho) => {
      let parte = "";
      for (let i = 0; i < tamanho; i++, posicao++) parte += digitos[posicao] ?? "•";
      return parte;
    })
    .join(" ");
}

function Destaque({ ativo, children, className = "" }: { ativo: boolean; children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-md px-1.5 py-0.5 transition-colors duration-300 ${
        ativo ? "bg-white/20 ring-1 ring-white/60" : "ring-1 ring-transparent"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function Chip() {
  return (
    <div className="relative h-8 w-11 overflow-hidden rounded-md bg-gradient-to-br from-[#f5d77a] via-[#d4af37] to-[#a8862b] shadow-inner">
      <div className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
      <div className="absolute inset-y-0 left-1/3 w-px bg-black/25" />
      <div className="absolute inset-y-0 right-1/3 w-px bg-black/25" />
    </div>
  );
}

function SemContato() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="rotate-90 text-white/80">
      <path d="M8.5 16.5a6 6 0 0 1 0-9M12 19a9.5 9.5 0 0 0 0-14M15.5 21.5a13 13 0 0 0 0-19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * O cartão desenhado do cadastro: acompanha a digitação, muda de cor com a
 * bandeira e vira para o verso enquanto o código de segurança está em foco.
 * É só ilustração (aria-hidden): os campos de verdade são o formulário.
 */
export default function CartaoAnimado({
  numero,
  nome,
  validade,
  cvv,
  foco,
}: {
  numero: string;
  nome: string;
  validade: string;
  cvv: string;
  foco: CampoDoCartao;
}) {
  const regra = regraDoNumero(numero);
  const bandeira = regra?.id ?? null;
  const virado = foco === "cvv";

  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-[340px] select-none lg:max-w-[420px] perspective-[1200px]">
      <div className="motion-safe:animate-cartao-flutua">
        <div
          className={`relative aspect-[1.586] w-full transition-transform duration-700 ease-[cubic-bezier(.4,.2,.2,1)] transform-3d ${
            virado ? "rotate-y-180" : ""
          }`}
        >
          {/* Frente */}
          <div className="absolute inset-0 overflow-hidden rounded-2xl text-white shadow-[0_20px_40px_-12px_rgba(16,24,40,0.45)] backface-hidden">
            {CORES.map((cor) => (
              <div
                key={cor ?? "padrao"}
                className={`absolute inset-0 bg-gradient-to-br transition-opacity duration-500 ${corDaBandeira(cor)} ${
                  cor === bandeira ? "opacity-100" : "opacity-0"
                }`}
              />
            ))}
            {/* Círculos decorativos e o brilho que atravessa. */}
            <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10" />
            <div className="absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/5" />
            <div className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/25 to-transparent motion-safe:animate-cartao-brilho" />

            <div className="relative flex h-full flex-col justify-between p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Chip />
                  <SemContato />
                </div>
                <span key={bandeira ?? "nenhuma"} className="text-right text-sm font-bold italic tracking-wide drop-shadow">
                  {bandeira ? nomeDaBandeira(bandeira) : ""}
                </span>
              </div>

              <Destaque ativo={foco === "numero"} className="-mx-1.5 self-start">
                <span className="font-mono text-[1.15rem] tracking-[0.12em] drop-shadow sm:text-xl">
                  {numeroNoCartao(numero)}
                </span>
              </Destaque>

              <div className="flex items-end justify-between gap-3">
                <Destaque ativo={foco === "nome"} className="-mx-1.5 min-w-0 flex-1">
                  <span className="block text-[0.6rem] uppercase tracking-widest text-white/70">Nome do titular</span>
                  <span className="block truncate text-sm font-medium uppercase tracking-wide">
                    {nome.trim() || "Seu nome aqui"}
                  </span>
                </Destaque>
                <Destaque ativo={foco === "validade"} className="-mr-1.5 shrink-0">
                  <span className="block text-[0.6rem] uppercase tracking-widest text-white/70">Validade</span>
                  <span className="block font-mono text-sm font-medium">{validade || "MM/AA"}</span>
                </Destaque>
              </div>
            </div>
          </div>

          {/* Verso */}
          <div className="absolute inset-0 overflow-hidden rounded-2xl text-white shadow-[0_20px_40px_-12px_rgba(16,24,40,0.45)] rotate-y-180 backface-hidden">
            {CORES.map((cor) => (
              <div
                key={cor ?? "padrao"}
                className={`absolute inset-0 bg-gradient-to-bl ${corDaBandeira(cor)} ${cor === bandeira ? "opacity-100" : "opacity-0"}`}
              />
            ))}
            <div className="relative flex h-full flex-col pt-6">
              <div className="h-11 w-full bg-black/80" />
              <div className="mt-5 flex items-center gap-3 px-5">
                <div className="h-9 flex-1 rounded bg-[repeating-linear-gradient(45deg,#fff_0,#fff_6px,#e5e7eb_6px,#e5e7eb_12px)]" />
                <div className="flex h-9 w-16 items-center justify-center rounded bg-white font-mono text-base font-semibold tracking-widest text-gray-800 ring-2 ring-white/70">
                  {somenteDigitos(cvv).replace(/./g, "•") || (regra?.cvv === 4 ? "••••" : "•••")}
                </div>
              </div>
              <p className="mt-2 px-5 text-right text-[0.6rem] uppercase tracking-widest text-white/80">
                Código de segurança
              </p>
              <div className="mt-auto flex justify-end p-5">
                <span className="text-sm font-bold italic tracking-wide drop-shadow">
                  {bandeira ? nomeDaBandeira(bandeira) : ""}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
