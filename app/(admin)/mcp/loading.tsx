import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TokensSectionSkeleton } from "../tokens/tokens-section";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="Credenciais do MCP" />
      <TokensSectionSkeleton tipo="mcp" />
    </>
  );
}
