const cron = require("node-cron");
const { ensureRollingSlots } = require("../services/slotService");

// Keeps every active doctor's bookable slots filled to the end of the clinic's booking window
// (setting `bookingWindowDays`, default 30). Runs once shortly after start-up, then daily.
// Generation is idempotent, so overlapping runs or several instances only cost time.

let running = false;
const run = async () => {
  if (running) return;
  running = true;
  try {
    const created = await ensureRollingSlots();
    if (created) console.info(`[slots] generated ${created} new slots`);
  } catch (error) {
    console.error("Slot generation job failed:", error);
  } finally {
    running = false;
  }
};

const startSlotJob = () => {
  const startup = setTimeout(run, 5_000);
  startup.unref();
  const task = cron.schedule(process.env.SLOT_JOB_CRON || "15 0 * * *", run);
  return { stop: () => { clearTimeout(startup); task.stop(); } };
};

module.exports = { startSlotJob, runSlotJob: run };
