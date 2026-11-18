const express = require("express");
const authRoutes = require("./authRoutes");
const masterRoutes = require("./masterRoutes");
const appointmentRoutes = require("./appointmentRoutes");
const workflowRoutes = require("./workflowRoutes");

const { maintenance } = require("../middleware/maintenance");

const router = express.Router();
// Keeps the settings snapshot fresh and blocks everyone but super admins in maintenance mode.
router.use(maintenance);
router.use("/auth", authRoutes);
router.use("/", masterRoutes);
router.use("/", appointmentRoutes);
router.use("/", workflowRoutes);

module.exports = router;
