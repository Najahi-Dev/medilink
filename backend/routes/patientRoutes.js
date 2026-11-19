const express = require("express");
const portal = require("../controllers/patientPortalController");
const { authenticate, authorize, requirePasswordChanged } = require("../middleware/auth");
const validate = require("../middleware/validate");
const clinicScope = require("../middleware/clinicScope");
const scan = require("../controllers/scanController");

// Patient portal (PT-0 to PT-8): reads scoped to the signed-in patient, plus starting a clinic chat.
const router = express.Router();
const patient = [authenticate, requirePasswordChanged, authorize("patient")];

router.get("/patient/home", patient, portal.home);
router.get("/patient/doctors", patient, portal.validators.find, validate, portal.findDoctors);
router.get("/patient/doctors/:id", patient, portal.validators.id, validate, portal.doctor);
router.get("/patient/doctors/:id/slots", patient, portal.validators.slots, validate, portal.doctorSlots);
router.get("/patient/appointments", patient, portal.validators.list, validate, portal.appointments);
router.get("/patient/appointments/:id", patient, portal.validators.id, validate, portal.appointment);
router.get("/patient/appointments/:id/qr", patient, portal.validators.id, validate, portal.appointmentQr);
router.get("/patient/appointments/:id/invoice", patient, portal.validators.id, validate, portal.invoice);
router.get("/patient/records", patient, portal.records);
router.get("/patient/clinics", patient, portal.clinics);
router.get("/patient/conversations", patient, portal.conversations);
router.post("/patient/conversations", patient, portal.validators.start, validate, portal.startConversation);
router.get("/patient/conversations/:id", patient, portal.validators.id, validate, portal.conversationMessages);
router.get("/patient/tickets", patient, portal.tickets);
router.get("/patient/tickets/:id", patient, portal.validators.id, validate, portal.ticket);
router.get("/patient/payments/:reference", patient, portal.validators.reference, validate, portal.payment);

// Scanning an appointment QR: the answer depends on the role (see scanController).
const scanners = [authenticate, requirePasswordChanged, authorize("patient", "receptionist", "clinic_admin", "doctor"), (req, res, next) => (req.user.role === "patient" ? next() : clinicScope(req, res, next))];
router.get("/scan/:code", scanners, scan.validators.scan, validate, scan.scan);

module.exports = router;
