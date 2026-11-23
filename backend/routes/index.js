const express = require("express");
const authRoutes = require("./authRoutes");
const masterRoutes = require("./masterRoutes");
const appointmentRoutes = require("./appointmentRoutes");
const workflowRoutes = require("./workflowRoutes");
const patientRoutes = require("./patientRoutes");
const pushRoutes = require("./pushRoutes");

const { maintenance } = require("../middleware/maintenance");

const router = express.Router();
// Keeps the settings snapshot fresh and blocks everyone but super admins in maintenance mode.
router.use(maintenance);
router.use("/auth", authRoutes);
router.use("/push", pushRoutes);
router.use("/", masterRoutes);
router.use("/", appointmentRoutes);
router.use("/", workflowRoutes);
router.use("/", patientRoutes);

module.exports = router;
