"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog (the slip page hides the app around it when printing). */
export function PrintButton({ label = "Print slip" }: { label?: string }) {
  return (
    <Button size="lg" onClick={() => window.print()} className="w-full sm:w-auto print:hidden">
      <Printer aria-hidden />
      {label}
    </Button>
  );
}
