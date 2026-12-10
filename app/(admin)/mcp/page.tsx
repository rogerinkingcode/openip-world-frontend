import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import TokensSection from "../tokens/tokens-section";

export const metadata: Metadata = {
  title: "Credenciais do MCP",
};

// Mesma tela dos tokens da API, filtrada nas credenciais do app do MCP.
export default function McpPage() {
  return (
    <>
      <PageBreadcrumb pageTitle="Credenciais do MCP" />
      <TokensSection tipo="mcp" />
    </>
  );
}
