import type { Metadata } from "next";
import CadastroForm from "./cadastro-form";

export const metadata: Metadata = {
  title: "Criar conta",
};

export default async function CadastroPage({ searchParams }: PageProps<"/cadastro">) {
  const { destino } = await searchParams;
  return <CadastroForm destino={destino} />;
}
