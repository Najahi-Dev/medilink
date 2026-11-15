const { Notification } = require("../models");
const { sendEmail } = require("./emailService");
const { sendSms } = require("./smsService");

const notifyUser = async (user, { type, title, body, data = {} }) => {
  const channels = [];
  if (user.notificationPreferences?.inApp !== false) channels.push("in_app");
  const notification = await Notification.create({ userId: user._id, type, title, body, data, channels });
  const deliveries = [];
  if (user.email && user.notificationPreferences?.email !== false) {
    deliveries.push(sendEmail(user.email, title, body).then(() => channels.push("email")));
  }
  if (user.mobile && user.notificationPreferences?.sms !== false) {
    deliveries.push(sendSms(user.mobile, `${title}: ${body}`).then(() => channels.push("sms")));
  }
  await Promise.all(deliveries);
  if (channels.length) {
    notification.channels = [...new Set(channels)];
    notification.sentAt = new Date();
    await notification.save();
  }
  return notification;
};

module.exports = { notifyUser };
