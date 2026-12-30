import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import TokensSection from "../tokens/tokens-section";
import AppDownload from "./app-download";

export const metadata: Metadata = {
  title: "Credenciais do MCP",
};

// O download do app e a mesma tela dos tokens da API, filtrada nas credenciais dele.
export default function McpPage() {
  return (
    <>
      <PageBreadcrumb pageTitle="Credenciais do MCP" />
      <div className="space-y-6">
        <AppDownload />
        <TokensSection tipo="mcp" />
      </div>
    </>
  );
}
