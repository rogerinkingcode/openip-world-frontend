import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { DashboardSkeleton } from "./dashboard-view";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="Dashboard" />
      <DashboardSkeleton />
    </>
  );
}
