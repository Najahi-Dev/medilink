"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, ImageUp, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { UserAvatar } from "@/components/account/user-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { avatarUrl } from "@/lib/avatar";
import { PhotoCropper } from "./photo-cropper";

// Profile photo (every role). Choosing a photo opens the cropper (photo-cropper.tsx), where the
// person positions and zooms it; only the cropped 256 px square is uploaded, so it's quick on a slow
// connection and small enough to keep in the database. The server checks the type and size again.

const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp";

export function AvatarUpload({ initials, version }: { initials: string; version: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(avatarUrl(version));
  const [pending, setPending] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);

  function choose(file: File | undefined) {
    if (input.current) input.current.value = ""; // choosing the same file again still opens the cropper
    if (!file) return;
    setError(null);
    if (!ACCEPT.split(",").includes(file.type)) return setError("Choose a JPG, PNG or WebP photo.");
    if (file.size > MAX_SOURCE_BYTES) return setError("That photo is over 15 MB. Choose a smaller one.");
    setCropFile(file);
  }

  /** Called by the cropper with the cropped square. */
  async function upload(image: string) {
    setPending("upload");
    try {
      await apiFetch("/api/v1/auth/avatar", { method: "PUT", json: { image } });
      setPreview(image);
      setCropFile(null);
      toast.success("Profile photo updated");
      router.refresh(); // the top bar picks up the new photo
    } catch (err) {
      setCropFile(null);
      setError(err instanceof ApiError || err instanceof Error ? err.message : "We couldn't save your photo. Please try again.");
    } finally {
      setPending(null);
    }
  }

  async function remove() {
    setError(null);
    setPending("remove");
    try {
      await apiFetch("/api/v1/auth/avatar", { method: "DELETE" });
      setPreview(null);
      toast.success("Profile photo removed");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't remove your photo. Please try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-5">
        <UserAvatar src={preview} initials={initials} size="lg" className="border-2 border-border" />
        <div className="min-w-0 flex-1 space-y-3">
          <p className="max-w-[45ch] text-sm text-muted-foreground">
            A clear photo of your face helps colleagues and patients recognise you. JPG, PNG or WebP; you can crop and zoom it before saving.
          </p>
          <div className="flex flex-wrap gap-2">
            {/* A real file input inside a label: keyboard and screen readers work without extra code. */}
            <label
              className={cn(
                buttonVariants({ variant: "outline" }),
                "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                pending && "pointer-events-none opacity-60",
              )}
            >
              <input
                ref={input}
                type="file"
                accept={ACCEPT}
                className="sr-only"
                disabled={pending !== null}
                onChange={(e) => choose(e.currentTarget.files?.[0])}
                aria-describedby={error ? "avatar-error" : undefined}
              />
              {pending === "upload" ? <Loader size="sm" label="Uploading" className="text-current" /> : <ImageUp aria-hidden />}
              {pending === "upload" ? "Uploading…" : preview ? "Change photo" : "Upload photo"}
            </label>
            {preview && (
              <Button type="button" variant="ghost" onClick={remove} disabled={pending !== null}>
                {pending === "remove" ? <Loader size="sm" label="Removing" className="text-current" /> : <Trash2 aria-hidden />}
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      <PhotoCropper file={cropFile} onCancel={() => setCropFile(null)} onSave={upload} />
      <div aria-live="polite">
        {error && (
          <p id="avatar-error" className="flex items-start gap-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
