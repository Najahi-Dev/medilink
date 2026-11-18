// Permission catalog (screen S5 "Roles & permissions").
//
// `roles` lists every role the code can safely serve for this permission: the route's role check
// and the controller's scoping (own clinic, own records) already handle them. Those roles have the
// permission by default. A super admin can switch a permission off for any of these roles (and back
// on), but can never grant it to a role outside this list, because nothing scopes that role's data.
//
// The super admin column is locked: super admins always keep every permission, so nobody can lock
// the whole system out. Route guards use `permit(key)` from middleware/permissions.js.

const PERMISSIONS = [
  { key: "clinics.manage", area: "System", label: "Add, edit and deactivate clinics", roles: ["super_admin"] },
  { key: "users.manage", area: "System", label: "Create clinic admins and change anyone's role", roles: ["super_admin"] },
  { key: "users.security", area: "System", label: "Reset staff passwords and sign accounts out", roles: ["super_admin"] },
  { key: "specializations.manage", area: "System", label: "Manage specializations", roles: ["super_admin"] },
  { key: "system.reports", area: "System", label: "View audit logs and system-wide reports", roles: ["super_admin"] },
  { key: "system.settings", area: "System", label: "Change system settings and maintenance mode", roles: ["super_admin"] },

  { key: "clinic.profile", area: "Clinic", label: "Edit clinic details, opening hours and closures", roles: ["clinic_admin"] },
  { key: "staff.manage", area: "Clinic", label: "Edit, deactivate, reset passwords and sign out clinic staff", roles: ["clinic_admin"] },
  { key: "staff.create", area: "Clinic", label: "Add doctors and reception staff", roles: ["clinic_admin"] },
  { key: "doctors.manage", area: "Clinic", label: "Edit and deactivate doctors", roles: ["super_admin", "clinic_admin"] },
  { key: "services.manage", area: "Clinic", label: "Manage services and prices", roles: ["super_admin", "clinic_admin"] },
  { key: "schedules.manage", area: "Clinic", label: "Set doctor schedules and time off", roles: ["clinic_admin", "doctor"] },
  { key: "reports.reception", area: "Clinic", label: "Daily reception report", roles: ["clinic_admin", "receptionist"] },

  { key: "patients.manage", area: "Patients", label: "Register patients and search records", roles: ["clinic_admin", "receptionist"] },
  { key: "patients.deactivate", area: "Patients", label: "Deactivate a patient account", roles: ["super_admin", "clinic_admin"] },

  { key: "appointments.book", area: "Appointments", label: "Book appointments", roles: ["receptionist", "patient"] },
  { key: "appointments.reschedule", area: "Appointments", label: "Reschedule appointments", roles: ["clinic_admin", "receptionist", "patient"] },
  { key: "appointments.cancel", area: "Appointments", label: "Cancel appointments", roles: ["clinic_admin", "doctor", "receptionist", "patient"] },
  { key: "appointments.status", area: "Appointments", label: "Check in and update visit status", roles: ["clinic_admin", "doctor", "receptionist"] },

  { key: "consultations.write", area: "Care", label: "Write consultation notes", roles: ["doctor"] },
  { key: "records.read", area: "Care", label: "Read medical records", roles: ["patient"] },

  { key: "payments.record", area: "Payments", label: "Record or make payments", roles: ["clinic_admin", "receptionist", "patient"] },
];

const ROLES = ["super_admin", "clinic_admin", "doctor", "receptionist", "patient"];
const LOCKED_ROLES = ["super_admin"];
const BY_KEY = new Map(PERMISSIONS.map((permission) => [permission.key, permission]));

module.exports = { PERMISSIONS, ROLES, LOCKED_ROLES, BY_KEY };
