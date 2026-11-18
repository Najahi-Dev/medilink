// Clinic settings catalog (screen C14), edited by the clinic admin for their own clinic.
//
// A value comes from, in order: this clinic (saved on the clinic settings screen), the system
// setting of the same key (super admin, S8) where `system` is true, then `default`. The keys
// bookingWindowDays, cancellationCutoffHours, reminder24h and reminder2h are the ones the booking
// service, slot generation and reminder job already read per clinic.
//
// Message templates may use these placeholders: {patient} {doctor} {clinic} {date} {time} {reason}.

const PLACEHOLDERS = ["patient", "doctor", "clinic", "date", "time", "reason"];

const SECTIONS = [
  {
    id: "booking",
    label: "Booking rules",
    description: "How far ahead patients can book, when they can still cancel, and whether online bookings need confirming.",
    fields: [
      { key: "bookingWindowDays", label: "Patients can book up to", type: "int", min: 1, max: 90, default: 30, unit: "days ahead", system: true },
      { key: "cancellationCutoffHours", label: "Patients can cancel up to", type: "int", min: 0, max: 168, default: 24, unit: "hours before", system: true, help: "After this, patients ask the clinic to cancel." },
      { key: "autoConfirm", label: "Confirm online bookings straight away", type: "bool", default: true, help: "When off, online bookings wait for reception or the doctor to confirm them." },
    ],
  },
  {
    id: "reminders",
    label: "Reminders",
    description: "Messages patients get before their appointment, by notification, email and SMS (as they've chosen).",
    fields: [
      { key: "reminder24h", label: "Remind patients the day before (24 hours)", type: "bool", default: true },
      { key: "reminder2h", label: "Remind patients 2 hours before", type: "bool", default: true },
    ],
  },
  {
    id: "messages",
    label: "Message templates",
    description: "The words patients receive. Use {patient}, {doctor}, {clinic}, {date} and {time}; cancellations can also use {reason}.",
    fields: [
      { key: "template.booked", label: "Booking confirmed", type: "text", maxLength: 300, default: "Hi {patient}, your appointment with {doctor} at {clinic} is on {date} at {time}." },
      { key: "template.rescheduled", label: "Appointment moved", type: "text", maxLength: 300, default: "Hi {patient}, your appointment with {doctor} at {clinic} has moved to {date} at {time}." },
      { key: "template.cancelled", label: "Appointment cancelled", type: "text", maxLength: 300, default: "Hi {patient}, your appointment with {doctor} on {date} at {time} was cancelled. Reason: {reason}" },
      { key: "template.reminder", label: "Reminder", type: "text", maxLength: 300, default: "Reminder: {patient}, you're seeing {doctor} at {clinic} on {date} at {time}." },
    ],
  },
];

const FIELDS = SECTIONS.flatMap((s) => s.fields.map((f) => ({ ...f, section: s.id })));
const BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));
const SECTION_BY_ID = new Map(SECTIONS.map((s) => [s.id, s]));

module.exports = { SECTIONS, FIELDS, BY_KEY, SECTION_BY_ID, PLACEHOLDERS };
