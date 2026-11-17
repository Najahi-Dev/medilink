const path = require("path");

require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = require("./app");
const connectDB = require("./config/db");
const { startJobs, stopJobs } = require("./jobs");
const { flushBackground } = require("./services/notificationService");
const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    await connectDB();
    startJobs();

    const server = app.listen(PORT, () => {
      console.log(`MediLink API running at http://localhost:${PORT}`);
    });

    server.on("error", (error) => {
      console.error("HTTP server failed:", error.message);
      process.exitCode = 1;
    });
    const shutdown = async () => {
      stopJobs();
      server.close(async () => {
        // Let queued SMS/email deliveries finish (bounded) before exiting.
        await Promise.race([flushBackground(), new Promise((resolve) => setTimeout(resolve, 10_000))]);
        process.exit(0);
      });
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exitCode = 1;
  }
};

startServer();
