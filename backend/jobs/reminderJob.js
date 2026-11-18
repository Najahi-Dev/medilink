const cron = require("node-cron");
const { Appointment, Setting, User } = require("../models");
const { notifyUser } = require("../services/notificationService");
const { releaseExpiredHolds } = require("../services/bookingService");
const clinicSettings = require("../services/clinicSettingsService");

// Clinic setting (C14) → older system-wide value → on.
const isEnabled = async (key, clinicId) => (await clinicSettings.get(clinicId, key)) !== false;

const sendReminders = async () => {
  const now = new Date();
  for (const [hours, key] of [[24, "reminder24h"], [2, "reminder2h"]]) {
    const start = new Date(now.getTime() + hours * 3_600_000 - 30_000);
    const end = new Date(now.getTime() + hours * 3_600_000 + 30_000);
    const appointments = await Appointment.find({
      startsAt: { $gte: start, $lt: end },
      status: { $in: ["pending", "confirmed"] },
      remindersSent: { $ne: key },
    }).select("patientId startsAt clinicId");
    for (const appointment of appointments) {
      if (!(await isEnabled(key, appointment.clinicId))) continue;
      const claimed = await Appointment.updateOne(
        { _id: appointment._id, remindersSent: { $ne: key } },
        { $addToSet: { remindersSent: key } },
      );
      if (!claimed.modifiedCount) continue;
      const user = await User.findById(appointment.patientId);
      if (!user || !user.isActive) continue;
      await notifyUser(user, {
        type: "appointment.reminder",
        title: hours === 24 ? "Your appointment is tomorrow" : "Your appointment is in 2 hours",
        body: await clinicSettings.appointmentMessage(appointment._id, "template.reminder"),
        data: { appointmentId: appointment._id, clinicId: appointment.clinicId },
      });
    }
  }
};

const startReminderJob = () => cron.schedule("* * * * *", async () => {
  try {
    await sendReminders();
    await releaseExpiredHolds();
  } catch (error) {
    console.error("Reminder job failed:", error);
  }
});

module.exports = { startReminderJob, sendReminders };
