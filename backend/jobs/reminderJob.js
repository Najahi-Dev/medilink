const cron = require("node-cron");
const { Appointment, Setting, User } = require("../models");
const { notifyUser } = require("../services/notificationService");
const { releaseExpiredHolds } = require("../services/bookingService");

const isEnabled = async (key, clinicId, fallback = true) => {
  const setting = await Setting.findOne({ key, $or: [{ clinicId }, { clinicId: null }] })
    .sort({ clinicId: -1 }).lean();
  return setting ? setting.value !== false : fallback;
};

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
        title: `Appointment reminder (${hours}h)`,
        body: `You have an appointment at ${appointment.startsAt.toISOString()}.`,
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
