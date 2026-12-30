import Image, { type StaticImageData } from "next/image";
import logo from "@/public/images/logo/logo.png";
import logoClara from "@/public/images/logo/logo-clara.png";
import simbolo from "@/public/images/logo/simbolo.png";
import simboloClaro from "@/public/images/logo/simbolo-claro.png";

interface LogoProps {
  // Só o símbolo, para a sidebar recolhida.
  iconOnly?: boolean;
  size?: "md" | "lg";
  // "light" força a versão clara (painel azul da tela de login).
  tone?: "auto" | "light";
}

// A marca é azul-escura e sumiria no tema escuro: lá entra a versão clara, a
// mesma arte com o azul em branco. As duas vão no HTML e o CSS escolhe, para a
// errada não piscar antes da hidratação.
//
// Importadas, e não por "/images/...": o proxy.ts manda para o /login qualquer
// arquivo de public/ pedido sem sessão, e o logo aparece justamente no login.
export default function Logo({
  iconOnly = false,
  size = "md",
  tone = "auto",
}: LogoProps) {
  const altura = size === "lg" ? 64 : 36;
  const escura = iconOnly ? simbolo : logo;
  const clara = iconOnly ? simboloClaro : logoClara;

  if (tone === "light") return <Marca imagem={clara} altura={altura} />;

  return (
    <>
      <Marca imagem={escura} altura={altura} className="dark:hidden" />
      <Marca imagem={clara} altura={altura} className="hidden dark:block" />
    </>
  );
}

function Marca({
  imagem,
  altura,
  className = "",
}: {
  imagem: StaticImageData;
  altura: number;
  className?: string;
}) {
  return (
    <Image
      src={imagem}
      alt="OpenIP World"
      height={altura}
      width={Math.round((imagem.width / imagem.height) * altura)}
      loading="eager"
      className={`max-w-none shrink-0 ${className}`}
    />
  );
}
