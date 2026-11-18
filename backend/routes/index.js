const express = require("express");
const authRoutes = require("./authRoutes");
const masterRoutes = require("./masterRoutes");
const appointmentRoutes = require("./appointmentRoutes");
const workflowRoutes = require("./workflowRoutes");

const router = express.Router();
router.use("/auth", authRoutes);
router.use("/", masterRoutes);
router.use("/", appointmentRoutes);
router.use("/", workflowRoutes);

module.exports = router;
