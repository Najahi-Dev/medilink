import { redirect } from "next/navigation";

// "Book an appointment" from the public site: booking happens in the patient area (PT-3), which asks
// a signed-out visitor to sign in with their Patient ID first and then comes back.
export default function BookPage() {
  redirect("/patient/doctors");
}
