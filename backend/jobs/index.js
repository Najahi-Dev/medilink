const { startReminderJob } = require("./reminderJob");
const { startSlotJob } = require("./slotJob");

let reminderTask;
let slotTask;
const startJobs = () => {
  if (!reminderTask) reminderTask = startReminderJob();
  if (!slotTask) slotTask = startSlotJob();
};
const stopJobs = () => {
  reminderTask?.stop();
  reminderTask = undefined;
  slotTask?.stop();
  slotTask = undefined;
};

module.exports = { startJobs, stopJobs };
