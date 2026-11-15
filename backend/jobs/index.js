const { startReminderJob } = require("./reminderJob");

let reminderTask;
const startJobs = () => {
  if (!reminderTask) reminderTask = startReminderJob();
};
const stopJobs = () => {
  reminderTask?.stop();
  reminderTask = undefined;
};

module.exports = { startJobs, stopJobs };
