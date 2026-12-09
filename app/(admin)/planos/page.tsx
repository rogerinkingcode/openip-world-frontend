import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PlanosView from "./planos-view";

export const metadata: Metadata = {
  title: "Planos",
};

export default function PlanosPage() {
  return (
    <>
      <PageBreadcrumb pageTitle="Planos" />
      <PlanosView />
    </>
  );
}
