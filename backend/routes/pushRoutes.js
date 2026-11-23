const express = require("express");
const push = require("../controllers/pushController");
const { authenticate, authorize, requirePasswordChanged } = require("../middleware/auth");
const { permit } = require("../middleware/permissions");
const clinicScope = require("../middleware/clinicScope");
const validate = require("../middleware/validate");

// /api/v1/push: browser push notifications.
const router = express.Router();
const signedIn = [authenticate, requirePasswordChanged];

router.get("/public-key", signedIn, push.publicKey);
router.post("/subscriptions", signedIn, push.validators.subscribe, validate, push.subscribe);
router.delete("/subscriptions", signedIn, push.validators.unsubscribe, validate, push.unsubscribe);
router.post("/test", signedIn, push.test);

router.get("/settings", signedIn, authorize("super_admin"), push.getSystem);
router.put("/settings", signedIn, authorize("super_admin"), permit("system.settings"), push.validators.config, validate, push.saveSystem);

router.get("/clinic-settings", signedIn, authorize("clinic_admin"), clinicScope, push.getClinic);
router.put("/clinic-settings", signedIn, authorize("clinic_admin"), clinicScope, permit("clinic.profile"), push.validators.config, validate, push.saveClinic);

module.exports = router;
