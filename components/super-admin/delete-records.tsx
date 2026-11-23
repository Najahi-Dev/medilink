"use client";

import { useEffect, useState } from "react";
import { CalendarX2, FileX2, MessagesSquare, Search, Tags, TicketX, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DELETE_WORD } from "@/components/super-admin/delete-forever";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatDateTime } from "@/lib/format";

// Super admin "Delete records" (backend: /admin-data/*). Everything here is permanent and audited;
// each delete needs DELETE typed to confirm. Users and clinics are deleted from their own screens.

const message = (err: unknown) => (err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
const del = (url: string) => apiFetch(url, { method: "DELETE", json: { confirm: DELETE_WORD } });

function Section({ id, icon: Icon, title, description, children }: { id: string; icon: typeof Trash2; title: string; description: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div>
        <h2 id={id} className="flex items-center gap-2 text-[1.375rem] font-semibold tracking-[-0.015em]">
          <Icon className="size-5 text-brand" aria-hidden />
          {title}
        </h2>
        <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

function DeleteButton({ label, title, description, onConfirm }: { label: string; title: string; description: string; onConfirm: () => Promise<void> }) {
  return (
    <ConfirmDialog
      tone="destructive"
      icon={Trash2}
      trigger={
        <Button variant="outline" className="border-destructive/40 text-destructive">
          <Trash2 aria-hidden />
          {label}
        </Button>
      }
      title={title}
      description={description}
      confirmLabel={`${label} forever`}
      cancelLabel="Keep it"
      requireText={DELETE_WORD}
      onConfirm={onConfirm}
    />
  );
}

// ---------- Appointment and its visit note ----------

type Appt = {
  id: string; bookingReference: string; startsAt: string; status: string; patient: { name: string; patientId: string | null } | null;
  doctor: string | null; clinic: string | null; service: string | null; payments: number; hasRecord: boolean; hasReview: boolean;
};

function AppointmentFinder() {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Appt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFound(null);
    setPending(true);
    try {
      const r = await apiFetch<{ data: Appt }>(`/api/v1/admin-data/appointments?q=${encodeURIComponent(q.trim())}`);
      setFound(r.data);
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={search} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-64 space-y-1.5">
          <Label htmlFor="ref">Booking reference</Label>
          <Input id="ref" value={q} onChange={(e) => setQ(e.currentTarget.value)} placeholder="e.g. A9298DF4" autoComplete="off" spellCheck={false} className="font-mono" />
        </div>
        <Button type="submit" variant="outline" disabled={pending || q.trim().length < 6}>
          {pending ? <Loader size="sm" label="Searching" className="text-current" /> : <Search aria-hidden />}
          Find appointment
        </Button>
      </form>
      <div aria-live="polite">
        {error && (
          <Alert variant="error">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {found && (
          <div className="space-y-4 rounded-xl border p-4">
            <dl className="tabular grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <dt className="text-muted-foreground">Reference</dt>
              <dd className="font-mono font-semibold">{found.bookingReference.slice(0, 8).toUpperCase()}</dd>
              <dt className="text-muted-foreground">When</dt>
              <dd>{formatDateTime(found.startsAt)} · {found.status.replace("_", " ")}</dd>
              <dt className="text-muted-foreground">Patient</dt>
              <dd>{found.patient?.name ?? "-"}</dd>
              <dt className="text-muted-foreground">Doctor and clinic</dt>
              <dd>{[found.doctor, found.clinic].filter(Boolean).join(" · ") || "-"}</dd>
              <dt className="text-muted-foreground">Linked records</dt>
              <dd>{formatCount(found.payments)} payment(s){found.hasRecord ? ", a visit note" : ""}{found.hasReview ? ", a review" : ""}</dd>
            </dl>
            <div className="flex flex-wrap gap-2">
              <DeleteButton
                label="Delete appointment"
                title="Delete this appointment?"
                description={`The appointment, its ${formatCount(found.payments)} payment record(s)${found.hasRecord ? ", its visit note" : ""}${found.hasReview ? " and its review" : ""} are deleted. A future time slot becomes bookable again. This can't be undone.`}
                onConfirm={async () => {
                  await del(`/api/v1/admin-data/appointments/${found.id}`);
                  toast.success("Appointment deleted");
                  setFound(null);
                }}
              />
              {found.hasRecord && (
                <DeleteButton
                  label="Delete visit note"
                  title="Delete the visit note only?"
                  description="The diagnosis, prescription and notes for this visit are deleted. The appointment and payments stay. This can't be undone."
                  onConfirm={async () => {
                    await del(`/api/v1/admin-data/appointments/${found.id}/record`);
                    toast.success("Visit note deleted");
                    setFound({ ...found, hasRecord: false });
                  }}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Lists: tickets, chats, unused master data ----------

function useList<T>(url: string) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    apiFetch<{ data: T[] }>(url)
      .then((r) => alive && setItems(r.data))
      .catch((err) => alive && setError(message(err)));
    return () => {
      alive = false;
    };
  }, [url]);
  return { items, error, setItems };
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{children}</p>;
}

function RowList({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y rounded-xl border">{children}</ul>;
}

type Ticket = { id: string; reference: string | null; subject: string; status: string; createdAt: string; clinic: string | null; from: string | null; messages: number };

function Tickets() {
  const { items, error, setItems } = useList<Ticket>("/api/v1/admin-data/tickets");
  if (error) return <Alert variant="error"><AlertDescription>{error}</AlertDescription></Alert>;
  if (!items) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  if (!items.length) return <Empty>No complaints or inquiries.</Empty>;
  return (
    <RowList>
      {items.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{t.subject}</p>
            <p className="tabular text-sm text-muted-foreground">{[t.reference, t.from, t.clinic, formatDateTime(t.createdAt), `${formatCount(t.messages)} replies`].filter(Boolean).join(" · ")}</p>
          </div>
          <DeleteButton
            label="Delete"
            title="Delete this request?"
            description="The complaint or inquiry and all its replies are deleted. This can't be undone."
            onConfirm={async () => {
              await del(`/api/v1/admin-data/tickets/${t.id}`);
              toast.success("Request deleted");
              setItems((list) => (list ?? []).filter((x) => x.id !== t.id));
            }}
          />
        </li>
      ))}
    </RowList>
  );
}

type Chat = { id: string; subject: string | null; clinic: string | null; lastMessageAt: string; people: string[]; messages: number };

function Chats() {
  const { items, error, setItems } = useList<Chat>("/api/v1/admin-data/conversations");
  if (error) return <Alert variant="error"><AlertDescription>{error}</AlertDescription></Alert>;
  if (!items) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  if (!items.length) return <Empty>No chat conversations.</Empty>;
  return (
    <RowList>
      {items.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{c.subject || c.people.join(", ") || "Conversation"}</p>
            <p className="tabular text-sm text-muted-foreground">{[c.clinic, `${formatCount(c.messages)} messages`, c.lastMessageAt && `last ${formatDateTime(c.lastMessageAt)}`].filter(Boolean).join(" · ")}</p>
          </div>
          <DeleteButton
            label="Delete"
            title="Delete this conversation?"
            description={`The conversation and its ${formatCount(c.messages)} messages are deleted for everyone in it. This can't be undone.`}
            onConfirm={async () => {
              await del(`/api/v1/admin-data/conversations/${c.id}`);
              toast.success("Conversation deleted");
              setItems((list) => (list ?? []).filter((x) => x.id !== c.id));
            }}
          />
        </li>
      ))}
    </RowList>
  );
}

type Unused = { services: { id: string; name: string; clinic: string | null }[]; specializations: { id: string; name: string }[] };

function UnusedMasterData() {
  const [data, setData] = useState<Unused | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    apiFetch<{ data: Unused }>("/api/v1/admin-data/unused").then((r) => setData(r.data)).catch((err) => setError(message(err)));
  }, []);
  if (error) return <Alert variant="error"><AlertDescription>{error}</AlertDescription></Alert>;
  if (!data) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  const rows = [
    ...data.services.map((s) => ({ key: `s${s.id}`, name: s.name, kind: `Service${s.clinic ? ` · ${s.clinic}` : ""}`, url: `/api/v1/admin-data/services/${s.id}`, id: s.id, type: "services" as const })),
    ...data.specializations.map((s) => ({ key: `p${s.id}`, name: s.name, kind: "Specialization", url: `/api/v1/admin-data/specializations/${s.id}`, id: s.id, type: "specializations" as const })),
  ];
  if (!rows.length) return <Empty>Every service and specialization is in use, so none can be deleted. Deactivate them instead.</Empty>;
  return (
    <RowList>
      {rows.map((r) => (
        <li key={r.key} className="flex flex-wrap items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{r.name}</p>
            <p className="text-sm text-muted-foreground">{r.kind}</p>
          </div>
          <DeleteButton
            label="Delete"
            title={`Delete ${r.name}?`}
            description="Nothing uses it, so nothing else changes. This can't be undone."
            onConfirm={async () => {
              await del(r.url);
              toast.success(`${r.name} deleted`);
              setData((d) => d && { ...d, [r.type]: (d[r.type] as { id: string }[]).filter((x) => x.id !== r.id) });
            }}
          />
        </li>
      ))}
    </RowList>
  );
}

export function DeleteRecords() {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="min-w-0 space-y-6">
        <Section id="appointments" icon={CalendarX2} title="Appointments and visit notes" description="Find an appointment by its booking reference, then delete it with its payments and visit note, or delete only the visit note.">
          <AppointmentFinder />
        </Section>
        <Section id="unused" icon={Tags} title="Unused services and specializations" description="Only items no doctor, time slot or appointment uses are listed. Anything in use can be deactivated instead.">
          <UnusedMasterData />
        </Section>
      </div>
      <div className="min-w-0 space-y-6">
        <Section id="tickets" icon={TicketX} title="Complaints and inquiries" description="The 25 most recent, from every clinic.">
          <Tickets />
        </Section>
        <Section id="chats" icon={MessagesSquare} title="Chat conversations" description="The 25 most recent, from every clinic.">
          <Chats />
        </Section>
      </div>
      <p className="flex items-center gap-2 text-sm text-muted-foreground xl:col-span-2">
        <FileX2 className="size-4 shrink-0" aria-hidden />
        To delete a person or a clinic, open them from Users &amp; roles or Clinics. Audit logs can&apos;t be deleted: they record every deletion.
      </p>
    </div>
  );
}
