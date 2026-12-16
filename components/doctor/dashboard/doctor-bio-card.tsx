"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, UserRound } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

// Quick public-bio editor on the doctor dashboard so doctors can review and update their bio
// without leaving Today. Uses PATCH /api/v1/auth/profile ({ biography }).

const MAX_LENGTH = 2000;

export function DoctorBioCard({ initialBio }: { initialBio: string | null }) {
  const router = useRouter();
  const normalizedInitial = (initialBio ?? "").trim();
  const [savedOverride, setSavedOverride] = useState<{ base: string; value: string } | null>(null);
  const savedBio = savedOverride?.base === normalizedInitial ? savedOverride.value : normalizedInitial;
  const [draft, setDraft] = useState(normalizedInitial);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = draft.trim() !== savedBio;

  const startEdit = () => {
    setDraft(savedBio);
    setError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setDraft(savedBio);
    setError(null);
    setEditing(false);
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changed) return;
    setPending(true);
    setError(null);
    const cleaned = draft.trim();
    try {
      await apiFetch("/api/v1/auth/profile", {
        method: "PATCH",
        json: { biography: cleaned },
      });
      setSavedOverride({ base: normalizedInitial, value: cleaned });
      setDraft(cleaned);
      setEditing(false);
      toast.success("Bio updated");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't update your bio. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm" aria-labelledby="doctor-bio-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="doctor-bio-title" className="flex items-center gap-2 text-base font-semibold">
          <UserRound className="size-4 text-brand" aria-hidden />
          Your bio
        </h2>
        {!editing && (
          <Button type="button" variant="outline" size="sm" className="h-12 pointer-fine:h-9" onClick={startEdit}>
            <Pencil aria-hidden />
            {savedBio ? "Edit bio" : "Add bio"}
          </Button>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} noValidate className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="dashboard-doctor-bio">Public biography</Label>
            <textarea
              id="dashboard-doctor-bio"
              rows={4}
              maxLength={MAX_LENGTH}
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              placeholder="Describe your clinical focus, training, and approach to patient care"
              aria-describedby="dashboard-doctor-bio-hint"
              className="w-full min-w-0 resize-y rounded-lg border border-input bg-card px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            />
            <div id="dashboard-doctor-bio-hint" className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Patients see this on your public profile when booking.</span>
              <span className="tabular">
                {formatCount(draft.length)} / {formatCount(MAX_LENGTH)}
              </span>
            </div>
          </div>

          <FormMessage id="dashboard-doctor-bio-message" error={error} />

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={cancelEdit} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !changed}>
              {pending && <Loader size="sm" label="Saving" className="text-current" />}
              {pending ? "Saving…" : "Save bio"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-3 space-y-3">
          {savedBio ? (
            <p className="max-w-[65ch] text-sm whitespace-pre-wrap break-words text-foreground">{savedBio}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              No bio added yet. Share a short introduction so patients know your focus before booking.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Shown to patients on your booking profile.{" "}
            <Link href="/doctor/profile" className="font-medium text-primary underline-offset-4 hover:underline">
              Full profile settings
            </Link>
          </p>
        </div>
      )}
    </section>
  );
}
