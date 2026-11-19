// CA-10: complaints and inquiries (triage, thread, internal notes) and the clinic chat list.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider } = require("../services/smsService");
configureSmsProvider(async () => ({ accepted: true }));
const support = require("../controllers/clinicSupportController");
const { flushBackground } = require("../services/notificationService");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_support" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

const seed = async () => {
  const [clinic, other] = await models.Clinic.create([{ name: "Central", code: "CEN" }, { name: "Kandy", code: "KAN" }]);
  const [admin, desk, pat, doc] = await models.User.create([
    { name: "Ada Admin", email: "ada@example.test", role: "clinic_admin" },
    { name: "Desk Kumari", email: "desk@example.test", role: "receptionist" },
    { name: "Pat Silva", mobile: "+94770001111", role: "patient", patientId: "11112222" },
    { name: "Dr Dee", email: "dee@example.test", role: "doctor" },
  ]);
  await models.ClinicStaff.create([
    { userId: admin._id, clinicId: clinic._id, role: "clinic_admin" },
    { userId: desk._id, clinicId: clinic._id, role: "receptionist" },
    { userId: doc._id, clinicId: clinic._id, role: "doctor" },
  ]);
  const [complaint, inquiry, done] = await models.SupportTicket.create([
    { createdBy: pat._id, clinicId: clinic._id, subject: "Long wait", description: "Waited 2 hours", type: "complaint", priority: "high" },
    { createdBy: pat._id, clinicId: clinic._id, subject: "Parking", description: "Where can I park?" },
    { createdBy: pat._id, clinicId: clinic._id, subject: "Thanks", description: "Great care", type: "feedback", status: "resolved", feedback: { rating: 5 } },
  ]);
  await models.SupportTicket.create({ createdBy: pat._id, clinicId: other._id, subject: "Other clinic", description: "x" });
  return { clinic, admin, desk, pat, doc, complaint, inquiry, done };
};
const as = (s, extra) => ({ user: s.admin, clinicId: s.clinic._id, ...extra });

test("list: this clinic only, open work by priority, counts and feedback summary", async () => {
  const s = await seed();
  assert.match(s.complaint.reference, /^T-[A-Z2-9]{6}$/);
  const { res } = await invoke(support.listTickets, as(s));
  const data = res.body.data;
  assert.deepEqual(data.items.map((t) => t.subject), ["Long wait", "Parking"], "open view, high priority first");
  assert.deepEqual(data.counts, { open: 2, in_progress: 0, waiting: 0, resolved: 1, closed: 0 });
  assert.equal(data.feedback.average, 5);
  assert.deepEqual(data.assignees.map((a) => a.name).sort(), ["Ada Admin", "Desk Kumari"], "doctors aren't assignees");
  assert.equal((await invoke(support.listTickets, as(s, { query: { view: "all", search: "11112222" } }))).res.body.data.pagination.total, 3);
});

test("thread: a note stays internal, a reply moves the request on and tells the patient; triage and resolve", async () => {
  const s = await seed();
  const id = String(s.complaint._id);
  await invoke(support.replyTicket, as(s, { params: { id }, body: { body: "Check the queue log", internal: true } }));
  assert.equal(await models.Notification.countDocuments({ userId: s.pat._id }), 0, "notes don't notify");
  const reply = await invoke(support.replyTicket, as(s, { params: { id }, body: { body: "Sorry for the wait. We're adding a second doctor." } }));
  assert.equal(reply.res.body.data.status, "in_progress");
  assert.deepEqual(reply.res.body.data.messages.map((m) => m.internal), [true, false]);
  assert.equal(await models.Notification.countDocuments({ userId: s.pat._id, type: "support.reply" }), 1);

  const bad = await invoke(support.updateTicket, as(s, { params: { id }, body: { assignedTo: String(s.doc._id) } }));
  assert.equal(bad.error.code, "INVALID_ASSIGNEE");
  const triaged = await invoke(support.updateTicket, as(s, { params: { id }, body: { assignedTo: String(s.desk._id), priority: "urgent", status: "resolved" } }));
  assert.equal(triaged.res.body.data.assignedTo.name, "Desk Kumari");
  assert.ok(triaged.res.body.data.resolvedAt);
  assert.equal(await models.Notification.countDocuments({ userId: s.desk._id, type: "support.assigned" }), 1);
  assert.equal(await models.Notification.countDocuments({ userId: s.pat._id, type: "support.resolved" }), 1);

  const other = await models.SupportTicket.findOne({ subject: "Other clinic" });
  assert.equal((await invoke(support.ticketDetail, as(s, { params: { id: String(other._id) } }))).error.statusCode, 404);
});

test("chat list: names, last message and unread count for me", async () => {
  const s = await seed();
  const convo = await models.Conversation.create({ participants: [s.admin._id, s.desk._id], clinicId: s.clinic._id, type: "admin_staff", lastMessageAt: new Date() });
  await models.Message.create([
    { conversationId: convo._id, senderId: s.admin._id, body: "Morning! Can you cover Saturday?" },
    { conversationId: convo._id, senderId: s.desk._id, body: "Yes, I can." },
  ]);
  const { res } = await invoke(support.listConversations, as(s));
  const item = res.body.data.items[0];
  assert.equal(item.title, "Desk Kumari");
  assert.equal(item.unread, 1);
  assert.equal(item.lastMessage.body, "Yes, I can.");
  assert.equal(item.lastMessage.fromMe, false);
});
