"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Copy the Patient ID (P16). */
export function CopyId({ value }: { value: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Patient ID copied");
    } catch {
      toast.error("Couldn't copy. Please write the number down.");
    }
  };
  return (
    <Button variant="outline" onClick={copy}>
      <Copy aria-hidden />
      Copy
    </Button>
  );
}
