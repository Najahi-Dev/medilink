import type { Metadata } from "next";
import { BookingFlow } from "@/components/booking/booking-flow";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Book an appointment - MediLink",
};

export default function BookPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <BookingFlow />
      </main>
    </>
  );
}
