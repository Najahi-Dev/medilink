// Browser push: every notification type MediLink sends, with its default push text. The super
// admin can switch each type off and rewrite its title/body (system-wide); a clinic admin can do
// the same for their own clinic, which overrides the system version. "Reset" removes the override.
//
// Templates can use these placeholders; each is replaced when the push is sent:
//   {title}     the notification's own title, e.g. "Appointment confirmed"
//   {body}      the notification's own text, with the date, doctor, etc.
//   {firstName} the person receiving it
//   {clinic}    the clinic it's about (empty when none)
//   {app}       the system name (General settings), e.g. "MediLink"

const PUSH_TYPES = [
  { type: "appointment.booked", label: "Appointment booked", who: "Patients, doctors", title: "{title}", body: "{body}" },
  { type: "appointment.rescheduled", label: "Appointment moved", who: "Patients, doctors", title: "{title}", body: "{body}" },
  { type: "appointment.cancelled", label: "Appointment cancelled", who: "Patients, doctors", title: "{title}", body: "{body}" },
  { type: "appointment.reminder", label: "Appointment reminder", who: "Patients", title: "{title}", body: "{body}" },
  { type: "appointment.schedule_conflict", label: "Schedule change affects a booking", who: "Patients, staff", title: "{title}", body: "{body}" },
  { type: "support.reply", label: "Reply to a complaint or inquiry", who: "Patients", title: "{title}", body: "{body}" },
  { type: "support.resolved", label: "Complaint or inquiry resolved", who: "Patients", title: "{title}", body: "{body}" },
  { type: "support.assigned", label: "Complaint or inquiry assigned", who: "Staff", title: "{title}", body: "{body}" },
  { type: "chat.message", label: "New chat message", who: "Patients, staff", title: "{title}", body: "{body}" },
  { type: "announcement", label: "Announcement", who: "Everyone", title: "{title}", body: "{body}" },
];

const PLACEHOLDERS = ["title", "body", "firstName", "clinic", "app"];
const BY_TYPE = new Map(PUSH_TYPES.map((t) => [t.type, t]));

module.exports = { PUSH_TYPES, PLACEHOLDERS, BY_TYPE };
