import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CalendarX2,
  CircleAlert,
  ClipboardList,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from "lucide-react";
import { cn } from "cn";
import { AppointmentCard, AppointmentStatusBadge } from "@/components/appointment-card";
import { NavLinks } from "@/components/app-shell/nav-links";
import { DoctorHeader } from "@/components/booking/doctor-header";
import { EmptyState, PageHeader, Section as PageSection, StatTile } from "@/components/page-parts";
import {
  DateSlotDemo,
  DetailsFormDemo,
  OtpDemo,
  RadioCardsDemo,
  ReviewDemo,
  SkeletonsDemo,
  StepperDemo,
} from "@/components/preview/interactive-demos";
import {
  AlertDemos,
  ConfirmDemos,
  ConfirmFailureNote,
  FormDialogDemo,
  ToastDemos,
} from "@/components/preview/overlay-demos";
import { ThemeScope } from "@/components/preview/theme-scope";
import { SheetDemo, TypeToConfirmDemo } from "@/components/preview/admin-demos";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader, PageLoader } from "@/components/ui/loader";
import { Separator } from "@/components/ui/separator";
import { doctor } from "@/lib/clinic-data";
import type { AppointmentView } from "@/lib/services/appointments";
import { APPOINTMENT_STATUSES } from "@/lib/types";

// Internal catalogue of every UI component in the repo, in light and dark. Not linked from the app.
export const metadata: Metadata = {
  title: "Components preview — MediLink",
  robots: { index: false, follow: false },
};

const SECTIONS = [
  ["buttons", "Buttons"],
  ["badges", "Badges & status"],
  ["forms", "Form controls"],
  ["cards", "Cards"],
  ["page-parts", "Page parts"],
  ["appointments", "Appointments"],
  ["navigation", "Navigation"],
  ["booking", "Booking"],
  ["admin", "Admin building blocks"],
  ["overlays", "Dialogs, toasts & alerts"],
  ["feedback", "Loading"],
] as const;

const BUTTON_VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"] as const;

const SAMPLE_CLINICS = [
  { name: "Central Clinic", code: "CEN", city: "Colombo", doctors: 12, active: true },
  { name: "Kandy Branch", code: "KDY", city: "Kandy", doctors: 7, active: true },
  { name: "Galle Branch", code: "GAL", city: "Galle", doctors: 0, active: false },
];

// Fixed sample data (no clock reads during render).
const sample = (over: Partial<AppointmentView>): AppointmentView => ({
  id: "pv",
  reference: "APT-8492-X",
  clinicId: "cl-colombo",
  doctorId: "dr-reyes",
  patientId: "pt-1",
  consultationType: "clinic",
  startsAt: "2026-11-05T05:00:00.000Z",
  durationMin: 30,
  status: "confirmed",
  channel: "online",
  payment: "unpaid",
  history: [],
  doctorName: "Dr. Elena Reyes",
  specialization: "Cardiology",
  patientName: "Dilani Rajapaksha",
  clinicName: "MediLink Colombo",
  ...over,
});

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-5">
      <div className="border-b pb-3">
        <h2 id={`${id}-title`} className="text-[1.375rem] font-semibold tracking-[-0.015em]">
          {title}
        </h2>
        {description && <p className="mt-1 max-w-[65ch] text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Demo({
  title,
  source,
  children,
  className,
}: {
  title: string;
  source: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b bg-surface-subtle px-4 py-2.5">
        <h3 className="text-base font-semibold">{title}</h3>
        <code className="font-mono text-xs break-all text-muted-foreground">{source}</code>
      </div>
      <div className={cn("p-4 sm:p-6", className)}>{children}</div>
    </div>
  );
}

export default function ComponentsPreview() {
  return (
    <>
      <SiteHeader />
      <ThemeScope>
        <main className="mx-auto w-full max-w-screen-2xl flex-1 space-y-14 px-4 py-10 sm:px-6 lg:px-8">
          <header className="space-y-4">
            <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">
              Components preview
            </h1>
            <p className="max-w-[65ch] text-muted-foreground">
              Every reusable component in the app with its variants and states. Use the switch above to check dark
              mode. Colours and type are on the{" "}
              <Link href="/preview/theme" className="font-medium text-primary underline-offset-4 hover:underline">
                theme preview
              </Link>
              .
            </p>
            <nav aria-label="Sections">
              <ul className="flex flex-wrap gap-2">
                {SECTIONS.map(([id, label]) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="flex h-12 items-center rounded-full border border-border-strong bg-card px-4 text-sm font-medium hover:border-brand hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-9"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </header>

          {/* ---------------- Buttons ---------------- */}
          <Section
            id="buttons"
            title="Buttons"
            description="48 px tall on touch; default size compacts to 40 px with a mouse. One filled button per view."
          >
            <Demo title="Variants" source="components/ui/button.tsx">
              <div className="flex flex-wrap gap-2">
                {BUTTON_VARIANTS.map((v) => (
                  <Button key={v} variant={v}>
                    {v === "default" ? "Default" : v[0].toUpperCase() + v.slice(1)}
                  </Button>
                ))}
              </div>
            </Demo>
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Sizes" source='size="lg" | "default" | "icon"'>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="lg">Large</Button>
                  <Button>Default</Button>
                  <Button size="icon" variant="outline" aria-label="Add">
                    <Plus aria-hidden />
                  </Button>
                  <Button size="icon-lg" variant="ghost" aria-label="Search">
                    <Search aria-hidden />
                  </Button>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  <code className="font-mono">xs</code> / <code className="font-mono">sm</code> are for dense
                  desktop admin tables only.
                </p>
              </Demo>
              <Demo title="With icons" source="data-icon / leading svg">
                <div className="flex flex-wrap gap-2">
                  <Button size="lg">
                    <CalendarCheck aria-hidden />
                    Confirm appointment
                  </Button>
                  <Button variant="outline" size="lg">
                    Continue
                    <ArrowRight aria-hidden />
                  </Button>
                  <Button variant="destructive" size="lg">
                    <Trash2 aria-hidden />
                    Cancel appointment
                  </Button>
                </div>
              </Demo>
              <Demo title="States" source="disabled · aria-busy">
                <div className="flex flex-wrap gap-2">
                  <Button size="lg" disabled>
                    Disabled
                  </Button>
                  <Button size="lg" variant="outline" disabled>
                    Disabled outline
                  </Button>
                  <Button size="lg" disabled aria-busy className="disabled:opacity-100">
                    <Loader size="sm" label="Saving" className="text-primary-foreground" />
                    Saving…
                  </Button>
                </div>
              </Demo>
              <Demo title="Links styled as buttons" source="buttonVariants()">
                <div className="flex flex-wrap gap-2">
                  <Link href="#buttons" className={buttonVariants({ size: "lg" })}>
                    <CalendarPlus className="size-5" aria-hidden />
                    Book appointment
                  </Link>
                  <Link href="#buttons" className={buttonVariants({ variant: "link" })}>
                    View all
                  </Link>
                </div>
              </Demo>
            </div>
          </Section>

          {/* ---------------- Badges ---------------- */}
          <Section
            id="badges"
            title="Badges & status"
            description="Status always pairs colour with an icon and/or border style and text."
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Slot status" source="components/status-badge.tsx">
                <div className="flex flex-wrap gap-2">
                  {(["available", "confirmed", "pending", "cancelled", "booked", "video", "completed"] as const).map(
                    (s) => (
                      <StatusBadge key={s} status={s} />
                    ),
                  )}
                </div>
              </Demo>
              <Demo title="Appointment status" source="AppointmentStatusBadge">
                <div className="flex flex-wrap gap-2">
                  {APPOINTMENT_STATUSES.map((s) => (
                    <AppointmentStatusBadge key={s} status={s} />
                  ))}
                </div>
              </Demo>
              <Demo title="Generic badge" source="components/ui/badge.tsx" className="lg:col-span-2">
                <div className="flex flex-wrap gap-2">
                  <Badge>Default</Badge>
                  <Badge variant="secondary">Secondary</Badge>
                  <Badge variant="outline">Outline</Badge>
                  <Badge variant="destructive">Destructive</Badge>
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold tracking-[0.02em] text-primary">
                    Patient
                  </span>
                </div>
              </Demo>
            </div>
          </Section>

          {/* ---------------- Forms ---------------- */}
          <Section
            id="forms"
            title="Form controls"
            description="Visible labels, 16 px text at every size, errors inline with an icon and fix-it copy."
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Text input states" source="components/ui/input.tsx + label.tsx">
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="pv-name">Full name</Label>
                    <Input id="pv-name" autoComplete="off" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="pv-phone">Mobile number</Label>
                    <Input
                      id="pv-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="07X XXX XXXX"
                      aria-describedby="pv-phone-hint"
                    />
                    <p id="pv-phone-hint" className="text-sm text-muted-foreground">
                      We text your booking confirmation here.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="pv-email">
                      Email <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="pv-email"
                      type="email"
                      defaultValue="dilani@"
                      aria-invalid
                      aria-describedby="pv-email-err"
                    />
                    <p
                      id="pv-email-err"
                      className="flex items-start gap-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg"
                    >
                      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                      Enter a full email address, e.g. name@example.com.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="pv-disabled">Clinic</Label>
                    <Input id="pv-disabled" defaultValue="MediLink Colombo" disabled />
                  </div>
                </div>
              </Demo>
              <div className="space-y-5">
                <Demo title="Radio cards (≤ 5 options)" source="native radio + label">
                  <RadioCardsDemo />
                </Demo>
                <Demo title="One-time code" source="components/auth/login-form.tsx">
                  <OtpDemo />
                </Demo>
              </div>
            </div>
          </Section>

          {/* ---------------- Cards ---------------- */}
          <Section id="cards" title="Cards" description="Flat: border plus at most shadow-sm.">
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Card composition" source="components/ui/card.tsx">
                <Card>
                  <CardHeader>
                    <CardTitle>Clinic hours</CardTitle>
                    <CardDescription>MediLink Colombo</CardDescription>
                    <CardAction>
                      <Badge variant="outline">Open</Badge>
                    </CardAction>
                  </CardHeader>
                  <CardContent>
                    <p className="tabular text-base">Mon – Sat · 08:00 – 20:00</p>
                  </CardContent>
                  <CardFooter>
                    <Button variant="outline">Edit hours</Button>
                  </CardFooter>
                </Card>
              </Demo>
              <Demo title="Separator" source="components/ui/separator.tsx">
                <div className="space-y-4 text-base">
                  <p>Consultation fee</p>
                  <Separator />
                  <div className="flex h-6 items-center gap-4 text-sm">
                    <span>Clinic</span>
                    <Separator orientation="vertical" />
                    <span>Video</span>
                    <Separator orientation="vertical" />
                    <span>Phone</span>
                  </div>
                </div>
              </Demo>
            </div>
          </Section>

          {/* ---------------- Page parts ---------------- */}
          <Section
            id="page-parts"
            title="Page parts"
            description="Building blocks every signed-in screen uses (components/page-parts.tsx)."
          >
            <Demo title="PageHeader" source="<PageHeader title description actions />">
              <PageHeader
                title="Clinic schedule"
                description="Today's appointments across all doctors."
                actions={
                  <Button>
                    <CalendarPlus aria-hidden />
                    Book appointment
                  </Button>
                }
              />
            </Demo>
            <Demo title="StatTile" source="<StatTile label value icon hint />">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Today" value={12} icon={CalendarDays} />
                <StatTile label="Arrived" value={7} icon={UserCheck} />
                <StatTile label="Cancellations" value={2} icon={CalendarX2} hint="Last 7 days" />
                <StatTile label="Open tickets" value={1284} icon={ClipboardList} />
              </div>
            </Demo>
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Section" source="<Section title action />">
                <PageSection
                  title="Upcoming appointments"
                  action={
                    <Link href="#page-parts" className={buttonVariants({ variant: "link" })}>
                      View all
                    </Link>
                  }
                >
                  <p className="text-muted-foreground">Section content goes here.</p>
                </PageSection>
              </Demo>
              <Demo title="EmptyState" source="<EmptyState icon title action />">
                <EmptyState
                  icon={CalendarX2}
                  title="You have no upcoming appointments."
                  action={<Button variant="outline">Find a time</Button>}
                />
              </Demo>
            </div>
          </Section>

          {/* ---------------- Appointments ---------------- */}
          <Section
            id="appointments"
            title="Appointments"
            description="Patients see the doctor first; staff see the patient first. Stacks on phones."
          >
            <Demo title="Patient view" source='<AppointmentCard perspective="patient" />'>
              <ul className="space-y-3">
                <li>
                  <AppointmentCard appointment={sample({ consultationType: "video" })} perspective="patient" />
                </li>
                <li>
                  <AppointmentCard
                    appointment={sample({
                      status: "booked",
                      reference: "APT-5207-L",
                      doctorName: "Dr. Ravi Jayasuriya",
                      specialization: "General practice",
                    })}
                    perspective="patient"
                  />
                </li>
              </ul>
            </Demo>
            <Demo title="Staff view — every status" source='<AppointmentCard perspective="staff" showDate={false} />'>
              <ul className="space-y-3">
                {APPOINTMENT_STATUSES.map((status, i) => (
                  <li key={status}>
                    <AppointmentCard
                      appointment={sample({
                        status,
                        startsAt: `2026-11-05T0${3 + i}:30:00.000Z`,
                        reference: `APT-51${i}3-${String.fromCharCode(65 + i)}`,
                      })}
                      perspective="staff"
                      showDate={false}
                    />
                  </li>
                ))}
              </ul>
            </Demo>
          </Section>

          {/* ---------------- Navigation ---------------- */}
          <Section id="navigation" title="Navigation" description="Sidebar on lg+, drawer below. Current page uses brand-soft.">
            <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
              <Demo title="Sidebar links" source="components/app-shell/nav-links.tsx">
                <nav aria-label="Example navigation">
                  <NavLinks role="patient" />
                </nav>
              </Demo>
              <Demo title="Stepper" source="components/booking/stepper.tsx">
                <StepperDemo />
              </Demo>
            </div>
          </Section>

          {/* ---------------- Booking ---------------- */}
          <Section
            id="booking"
            title="Booking"
            description="The patient booking building blocks. Fully interactive here."
          >
            <Demo title="Doctor header" source="components/booking/doctor-header.tsx">
              <DoctorHeader doctor={doctor} />
            </Demo>
            <Demo title="Date strip + slot picker" source="date-strip.tsx · slot-picker.tsx">
              <DateSlotDemo />
            </Demo>
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Patient details form" source="components/booking/step-details.tsx">
                <DetailsFormDemo />
              </Demo>
              <Demo title="Review" source="components/booking/step-review.tsx">
                <ReviewDemo />
              </Demo>
            </div>
          </Section>

          {/* ---------------- Admin (SA-0) ---------------- */}
          <Section
            id="admin"
            title="Admin building blocks"
            description="Used by the Super Admin and Clinic Admin screens. Table state lives in the URL; on phones each row becomes a card."
          >
            <Demo title="Toolbar: search + filters" source="components/admin/table-toolbar.tsx">
              <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
                <TableToolbar
                  searchLabel="Search clinics"
                  searchPlaceholder="Name, code or city"
                  filters={[{ name: "status", label: "Status", allLabel: "All statuses", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }]}
                >
                  <ExportButton path="clinics" query="?format=csv" />
                </TableToolbar>
              </Suspense>
            </Demo>
            <Demo title="Data table + pagination" source="components/admin/data-table.tsx">
              <div className="space-y-4">
                <DataTable
                  caption="Example clinics"
                  rows={SAMPLE_CLINICS}
                  rowKey={(row) => row.code}
                  sort={{ by: "name", order: "asc" }}
                  sortHref={(by, order) => `/preview/components?sortBy=${by}&sortOrder=${order}#admin`}
                  columns={[
                    { key: "name", header: "Clinic", sortKey: "name", primary: true, cell: (row) => row.name },
                    { key: "code", header: "Code", cell: (row) => <span className="font-mono">{row.code}</span> },
                    { key: "city", header: "City", sortKey: "city", cell: (row) => row.city },
                    { key: "doctors", header: "Doctors", align: "right", cell: (row) => <span className="tabular">{row.doctors}</span> },
                    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.active ? "confirmed" : "cancelled"}>{row.active ? "Active" : "Inactive"}</StatusBadge> },
                  ]}
                  actions={(row) => (
                    <Link href="#admin" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label={`Open ${row.name}`}>
                      <ArrowRight aria-hidden />
                    </Link>
                  )}
                  empty={<EmptyState icon={Search} title="No clinics match your filters." />}
                />
                <Pagination page={2} pages={7} total={132} limit={20} pageHref={(page) => `/preview/components?page=${page}#admin`} />
              </div>
            </Demo>
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Side panel" source="components/ui/sheet.tsx">
                <SheetDemo />
              </Demo>
              <Demo title="Type-to-confirm" source='<ConfirmDialog requireText="…" />'>
                <TypeToConfirmDemo />
              </Demo>
            </div>
          </Section>

          {/* ---------------- Overlays ---------------- */}
          <Section
            id="overlays"
            title="Dialogs, toasts & alerts"
            description="Dialogs become bottom sheets on phones. Confirm every destructive action; name buttons by outcome."
          >
            <Demo title="Confirmation dialog" source="components/confirm-dialog.tsx (ui/alert-dialog.tsx)">
              <div className="space-y-3">
                <ConfirmDemos />
                <ConfirmFailureNote />
              </div>
            </Demo>
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Form dialog / bottom sheet" source="components/ui/dialog.tsx">
                <div className="space-y-3">
                  <FormDialogDemo />
                  <p className="text-sm text-muted-foreground">
                    Submit with an empty reason to see the inline error. Escape or the close button dismisses it;
                    focus returns to the trigger.
                  </p>
                </div>
              </Demo>
              <Demo title="Toasts" source='toast.success() from "sonner" · components/ui/sonner.tsx'>
                <div className="space-y-3">
                  <ToastDemos />
                  <p className="text-sm text-muted-foreground">
                    Top-centre, 5 s, pause on hover/focus, announced politely. For results of an action — never for
                    errors the user must fix (use inline errors).
                  </p>
                </div>
              </Demo>
            </div>
            <Demo title="Inline alerts" source="components/ui/alert.tsx">
              <AlertDemos />
            </Demo>
          </Section>

          {/* ---------------- Feedback ---------------- */}
          <Section
            id="feedback"
            title="Loading"
            description="Skeletons match the final layout; loaders always have a screen-reader label."
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <Demo title="Loader sizes" source="components/ui/loader.tsx">
                <div className="flex flex-wrap items-end gap-8">
                  <Loader size="sm" label="Loading, small example" />
                  <Loader size="md" label="Loading, medium example" />
                  <Loader size="lg" label="Loading, large example" />
                </div>
              </Demo>
              <Demo title="Page loader" source="<PageLoader />" className="p-0 sm:p-0">
                <PageLoader label="Loading your appointments" className="min-h-48" />
              </Demo>
            </div>
            <Demo title="Skeletons" source="DateStripSkeleton · SlotPickerSkeleton">
              <SkeletonsDemo />
            </Demo>
          </Section>
        </main>
      </ThemeScope>
    </>
  );
}
