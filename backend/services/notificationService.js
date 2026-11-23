const { Notification } = require("../models");
const { sendEmail } = require("./emailService");
const { sendSms, smsEnabled } = require("./smsService");
const settings = require("./settingsService");
const { pushToUser } = require("./pushService");

// Notifications never decide whether a request succeeds. The in-app record is written straight
// away; email/SMS go out in the background, and any failure is logged instead of turning an
// already-committed booking/cancellation into an error response.
//
// TODO(scale): move external delivery to a durable queue (e.g. an Outbox collection + worker) so
// messages survive a restart and failed sends are retried.

const pending = new Set();

/** Run a side effect without awaiting it; failures are logged, never thrown. */
const runInBackground = (label, task) => {
  const promise = Promise.resolve()
    .then(task)
    .catch((error) => console.error(`[background:${label}] failed:`, error?.message || error))
    .finally(() => pending.delete(promise));
  pending.add(promise);
  return promise;
};

/** Wait for in-flight background work (graceful shutdown, tests). */
const flushBackground = () => Promise.allSettled([...pending]);

/**
 * Notify a user. Returns the in-app notification, or null if it could not be stored.
 * @param {object} user User document (needs _id, email, mobile, notificationPreferences)
 * @param {{ type: string, title: string, body: string, data?: object }} message
 * @param {{ external?: boolean, sms?: boolean, push?: boolean }} [options]
 *   external=false keeps it in-app (and browser push) only, e.g. chat messages; sms=false never
 *   texts it (complaint/inquiry replies go by push and email instead); push=false skips browser push.
 */
const notifyUser = async (user, { type, title, body, data = {} }, { external = true, sms = true, push = true } = {}) => {
  if (!user?._id) return null;
  let notification;
  try {
    notification = await Notification.create({
      userId: user._id,
      type,
      title,
      body,
      data,
      channels: user.notificationPreferences?.inApp !== false ? ["in_app"] : [],
    });
  } catch (error) {
    console.error(`[notify:${type}] could not store notification:`, error?.message || error);
    return null;
  }

  // System switches (S8 Notifications) first, then the person's own preferences. Browser push has
  // its own switches and templates (pushService), checked when it's sent.
  const wantsEmail = external && settings.get("notifications.emailEnabled") && user.email && user.notificationPreferences?.email !== false;
  const wantsSms = external && sms && settings.get("notifications.smsEnabled") && smsEnabled() && user.mobile && user.notificationPreferences?.sms !== false;
  const wantsPush = push && user.notificationPreferences?.push !== false;
  if (!wantsEmail && !wantsSms && !wantsPush) return notification;

  runInBackground(`notify:${type}`, async () => {
    const delivered = [];
    const attempts = [];
    if (wantsEmail) attempts.push(sendEmail(user.email, title, body).then(() => delivered.push("email")));
    if (wantsSms) attempts.push(sendSms(user.mobile, `${title}: ${body}`).then(() => delivered.push("sms")));
    if (wantsPush) {
      attempts.push(
        pushToUser(user, { type, title, body, data, notificationId: notification._id }).then((devices) => devices && delivered.push("push")),
      );
    }
    const results = await Promise.allSettled(attempts);
    for (const result of results) {
      if (result.status === "rejected") console.error(`[notify:${type}] delivery failed:`, result.reason?.message || result.reason);
    }
    if (delivered.length) {
      await Notification.updateOne(
        { _id: notification._id },
        { $addToSet: { channels: { $each: delivered } }, $set: { sentAt: new Date() } },
      );
    }
  });
  return notification;
};

module.exports = { notifyUser, runInBackground, flushBackground };
