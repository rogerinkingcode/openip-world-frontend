import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TokensSectionSkeleton } from "../tokens/tokens-section";
import { AppDownloadSkeleton } from "./app-download";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="Credenciais do MCP" />
      <div className="space-y-6">
        <AppDownloadSkeleton />
        <TokensSectionSkeleton tipo="mcp" />
      </div>
    </>
  );
}
