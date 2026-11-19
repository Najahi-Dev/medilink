"use client";

import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** One-time backup codes with Copy and Download (shown once: after MFA setup or regeneration). */
export function BackupCodesList({ codes }: { codes: string[] }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      toast.success("Backup codes copied");
    } catch {
      toast.error("Couldn't copy. Select the codes and copy them manually.");
    }
  };
  const download = () => {
    const blob = new Blob([`MediLink backup codes\n\n${codes.join("\n")}\n\nEach code works once.\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "medilink-backup-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-2 rounded-xl border bg-surface-subtle p-4">
        {codes.map((code) => (
          <li key={code} className="text-center font-mono text-base tracking-wider">
            {code}
          </li>
        ))}
      </ul>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="button" variant="outline" size="lg" onClick={copy}>
          <Copy aria-hidden />
          Copy codes
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={download}>
          <Download aria-hidden />
          Download
        </Button>
      </div>
    </div>
  );
}
