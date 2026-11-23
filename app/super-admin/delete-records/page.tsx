import type { Metadata } from "next";
import { TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { DeleteRecords } from "@/components/super-admin/delete-records";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Delete records - MediLink" };

// Super admin: permanently delete single records (appointments, visit notes, tickets, chats,
// unused services and specializations). Users and clinics are deleted from their own screens.
export const instant = false;

export default async function DeleteRecordsPage() {
  await requireRole("super_admin");
  return (
    <div className="space-y-6">
      <PageHeader title="Delete records" description="Permanently remove records created by mistake, duplicates or test data." />
      <Alert variant="warning">
        <TriangleAlert aria-hidden />
        <AlertTitle>Deleting can&apos;t be undone</AlertTitle>
        <AlertDescription>Every deletion is recorded in the audit log with your name. Medical and payment records may have legal keeping periods, so check before you delete them.</AlertDescription>
      </Alert>
      <DeleteRecords />
    </div>
  );
}
