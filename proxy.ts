import { NextRequest, NextResponse } from "next/server";
import { caminhoDoDestino, loginPara } from "@/lib/destino";

// Em Next.js 16 o antigo middleware.ts passou a se chamar proxy.ts
// (mesma ideia: roda antes da requisição chegar na página/rota).
// Aqui ele funciona como guarda de rotas: quem não tem o cookie de sessão
// ("token", emitido pelo módulo de login do backend) é mandado para /login.

// Rotas públicas (não exigem sessão).
const PUBLIC_ROUTES = ["/login", "/cadastro"];

// O pagamento abre com e sem sessão no mesmo endereço: sem ela, quem responde é a
// página pública, que mora em outro caminho só porque o layout é outro.
const PAGAMENTO = "/pagamento";
const PAGAMENTO_PUBLICO = "/checkout";

export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  // O backend grava o JWT no cookie httpOnly "token".
  const token = request.cookies.get("token")?.value;
  const isPublic = PUBLIC_ROUTES.includes(pathname);

  if (pathname === PAGAMENTO_PUBLICO) return NextResponse.redirect(new URL(PAGAMENTO, request.url));
  if (!token && pathname === PAGAMENTO) return NextResponse.rewrite(new URL(PAGAMENTO_PUBLICO, request.url));

  // Sem sessão tentando acessar rota protegida -> vai para o login.
  if (!token && !isPublic) {
    const loginUrl = new URL(loginPara(pathname + search), request.url);
    return NextResponse.redirect(loginUrl);
  }

  // Já logado tentando abrir o /login ou o /cadastro -> manda para o dashboard, ou
  // para onde o link queria levar.
  if (token && isPublic) {
    return NextResponse.redirect(new URL(caminhoDoDestino(searchParams.get("destino")), request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Roda em tudo, menos assets estáticos e as chamadas de API (que são
  // proxeadas para o backend via rewrites no next.config.ts).
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg).*)"],
};
