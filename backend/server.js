const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
require("dotenv").config();

const app = express();
const connection = require("./config/db");

const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Health check route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MediLink Backend API is running",
  });
});

// Start server after database connection
const startServer = async () => {
  await connection();
  app.listen(PORT, () => {
    console.log(`MediLink API running at http://localhost:${PORT}`);
  });
};

startServer();
