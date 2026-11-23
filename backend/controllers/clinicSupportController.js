// CA-10: complaints and inquiries (C11) and admin-staff chat (C12) for the clinic admin's own clinic.
//
// Tickets: a filtered, paged list with counts and the feedback summary; the full thread (with
// internal notes, which patients never see); triage (status, priority, type, assignee); replies.
// Chat: the admin's conversations at this clinic with names, last message and unread counts.
// Sending messages, starting chats, closing them and announcements reuse /conversations/*.
const { body, param, query } = require("express-validator");
const { ClinicStaff, Conversation, Message, SupportTicket, User } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");
const { notifyUser } = require("../services/notificationService");

const OPEN = ["open", "in_progress", "waiting"];
const STATUSES = ["open", "in_progress", "waiting", "resolved", "closed"];
const PRIORITY_ORDER = { urgent: 0, high: 1, normal: 2, low: 3 };
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const person = (u) => (u ? { id: u._id, name: u.name, role: u.role, patientId: u.patientId ?? null } : null);

/** Clinic admins and reception at this clinic: who a ticket can be assigned to. */
const assignees = async (clinicId) => {
  const members = await ClinicStaff.find({ clinicId, isActive: true, role: { $in: ["clinic_admin", "receptionist"] } }).populate("userId", "name role isActive").lean();
  return members.filter((m) => m.userId?.isActive && m.userId.role === m.role).map((m) => ({ id: m.userId._id, name: m.userId.name, role: m.role }));
};

// ---------------------------------------------------------------------------------------------
// Complaints and inquiries (C11)
// ---------------------------------------------------------------------------------------------

exports.listTickets = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const base = { clinicId: req.clinicId };
  const filter = { ...base };
  const view = req.query.view || "open";
  if (view === "open") filter.status = { $in: OPEN };
  else if (view === "done") filter.status = { $in: ["resolved", "closed"] };
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (["complaint", "inquiry", "feedback"].includes(req.query.type)) filter.type = req.query.type;
  if (PRIORITY_ORDER[req.query.priority] !== undefined) filter.priority = req.query.priority;
  if (req.query.assignedTo === "me") filter.assignedTo = req.user._id;
  else if (req.query.assignedTo === "none") filter.assignedTo = null;
  else if (req.query.assignedTo) filter.assignedTo = req.query.assignedTo;
  if (req.query.search?.trim()) {
    const regex = { $regex: escapeRegex(req.query.search.trim()), $options: "i" };
    const people = await User.find({ $or: [{ name: regex }, { patientId: regex }] }).select("_id").limit(300).lean();
    filter.$or = [{ subject: regex }, { reference: regex }, { createdBy: { $in: people.map((p) => p._id) } }];
  }

  const [tickets, total, byStatus, feedback, staff] = await Promise.all([
    SupportTicket.find(filter).populate("createdBy", "name role patientId").populate("assignedTo", "name role").lean(),
    SupportTicket.countDocuments(filter),
    SupportTicket.aggregate([{ $match: base }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    SupportTicket.aggregate([
      { $match: { ...base, "feedback.rating": { $gte: 1 } } },
      { $group: { _id: "$feedback.rating", count: { $sum: 1 } } },
    ]),
    assignees(req.clinicId),
  ]);
  // Open work first by priority then age; closed work newest first.
  tickets.sort((a, b) => {
    const aOpen = OPEN.includes(a.status);
    const bOpen = OPEN.includes(b.status);
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    if (aOpen) return PRIORITY_ORDER[a.priority ?? "normal"] - PRIORITY_ORDER[b.priority ?? "normal"] || new Date(a.createdAt) - new Date(b.createdAt);
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });
  const pageItems = tickets.slice((page - 1) * limit, page * limit);
  const rated = feedback.reduce((n, f) => n + f.count, 0);

  return response(res, 200, "Complaints and inquiries", {
    items: pageItems.map((t) => {
      const last = (t.messages || []).at(-1);
      return {
        id: t._id,
        reference: t.reference ?? null,
        subject: t.subject,
        type: t.type ?? "inquiry",
        priority: t.priority ?? "normal",
        status: t.status,
        createdBy: person(t.createdBy),
        assignedTo: person(t.assignedTo),
        replies: (t.messages || []).filter((m) => !m.internal).length,
        notes: (t.messages || []).filter((m) => m.internal).length,
        lastActivityAt: last?.createdAt ?? t.updatedAt,
        createdAt: t.createdAt,
        rating: t.feedback?.rating ?? null,
      };
    }),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    counts: Object.fromEntries(STATUSES.map((s) => [s, byStatus.find((x) => x._id === s)?.count || 0])),
    feedback: {
      count: rated,
      average: rated ? Math.round((feedback.reduce((n, f) => n + f._id * f.count, 0) / rated) * 10) / 10 : null,
      byRating: [5, 4, 3, 2, 1].map((r) => ({ rating: r, count: feedback.find((f) => f._id === r)?.count || 0 })),
    },
    assignees: staff,
  });
});

const loadTicket = async (req) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, clinicId: req.clinicId });
  if (!ticket) throw new AppError("Request not found at this clinic", 404);
  return ticket;
};

const presentThread = async (ticket) => {
  const authorIds = [...new Set([String(ticket.createdBy), ...ticket.messages.map((m) => String(m.authorId)), ticket.assignedTo && String(ticket.assignedTo)].filter(Boolean))];
  const users = await User.find({ _id: { $in: authorIds } }).select("name role patientId mobile email").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const creator = byId.get(String(ticket.createdBy));
  return {
    id: ticket._id,
    reference: ticket.reference ?? null,
    subject: ticket.subject,
    description: ticket.description,
    type: ticket.type ?? "inquiry",
    priority: ticket.priority ?? "normal",
    status: ticket.status,
    createdAt: ticket.createdAt,
    resolvedAt: ticket.resolvedAt ?? null,
    createdBy: creator ? { ...person(creator), mobile: creator.mobile ?? null, email: creator.email ?? null } : null,
    assignedTo: person(byId.get(String(ticket.assignedTo))),
    feedback: ticket.feedback?.rating ? { rating: ticket.feedback.rating, comment: ticket.feedback.comment ?? null } : null,
    messages: ticket.messages.map((m) => ({
      id: m._id,
      body: m.body,
      internal: Boolean(m.internal),
      createdAt: m.createdAt,
      author: person(byId.get(String(m.authorId))),
      fromRequester: String(m.authorId) === String(ticket.createdBy),
    })),
  };
};

exports.ticketDetail = asyncHandler(async (req, res) => {
  const ticket = await loadTicket(req);
  return response(res, 200, "Request", { ...(await presentThread(ticket)), assignees: await assignees(req.clinicId) });
});

exports.updateTicket = asyncHandler(async (req, res) => {
  const ticket = await loadTicket(req);
  const before = { status: ticket.status, priority: ticket.priority, type: ticket.type, assignedTo: ticket.assignedTo };
  if (req.body.assignedTo !== undefined) {
    if (req.body.assignedTo === null) ticket.assignedTo = undefined;
    else {
      const allowed = (await assignees(req.clinicId)).some((a) => String(a.id) === String(req.body.assignedTo));
      if (!allowed) throw new AppError("Assign it to a clinic admin or reception at this clinic", 422, "INVALID_ASSIGNEE");
      ticket.assignedTo = req.body.assignedTo;
    }
  }
  for (const key of ["priority", "type"]) if (req.body[key]) ticket[key] = req.body[key];
  if (req.body.status && req.body.status !== ticket.status) {
    ticket.status = req.body.status;
    ticket.resolvedAt = ["resolved", "closed"].includes(req.body.status) ? new Date() : undefined;
  }
  await ticket.save();
  const after = { status: ticket.status, priority: ticket.priority, type: ticket.type, assignedTo: ticket.assignedTo };
  await writeAudit(req, { action: "support.ticket.updated", entity: "SupportTicket", entityId: ticket._id, clinicId: req.clinicId, before, after });
  if (before.status !== ticket.status && ["resolved", "closed"].includes(ticket.status)) {
    await notifyUser(await User.findById(ticket.createdBy), {
      type: "support.resolved",
      title: ticket.status === "resolved" ? "Your request is resolved" : "Your request is closed",
      body: `${ticket.subject} (${ticket.reference}). You can rate how we handled it.`,
      data: { ticketId: ticket._id },
    }, { external: false });
  }
  if (req.body.assignedTo && String(req.body.assignedTo) !== String(req.user._id) && String(before.assignedTo) !== String(req.body.assignedTo)) {
    await notifyUser(await User.findById(req.body.assignedTo), {
      type: "support.assigned",
      title: "A request was assigned to you",
      body: `${ticket.subject} (${ticket.reference})`,
      data: { ticketId: ticket._id },
    }, { external: false });
  }
  return response(res, 200, "Request updated", await presentThread(ticket));
});

exports.replyTicket = asyncHandler(async (req, res) => {
  const ticket = await loadTicket(req);
  const internal = req.body.internal === true;
  ticket.messages.push({ authorId: req.user._id, body: req.body.body.trim(), internal });
  // A public reply to a new request means someone is on it.
  if (!internal && ticket.status === "open") ticket.status = "in_progress";
  if (!internal && ["resolved", "closed"].includes(ticket.status) && req.body.reopen) {
    ticket.status = "in_progress";
    ticket.resolvedAt = undefined;
  }
  await ticket.save();
  if (!internal) {
    await notifyUser(await User.findById(ticket.createdBy), {
      type: "support.reply",
      title: "The clinic replied to your request",
      body: `${ticket.subject} (${ticket.reference})`,
      data: { ticketId: ticket._id, clinicId: ticket.clinicId, url: `/patient/support/${ticket._id}` },
    }, { sms: false }); // replies go by browser push and email, never SMS
  }
  await writeAudit(req, { action: internal ? "support.ticket.note" : "support.ticket.replied", entity: "SupportTicket", entityId: ticket._id, clinicId: req.clinicId });
  return response(res, 201, internal ? "Note added" : "Reply sent", await presentThread(ticket));
});

// ---------------------------------------------------------------------------------------------
// Chat and announcements (C12)
// ---------------------------------------------------------------------------------------------

exports.listConversations = asyncHandler(async (req, res) => {
  // Everything I'm in, plus every patient chat at the clinic (any front-desk member may answer).
  const filter = { clinicId: req.clinicId, $or: [{ participants: req.user._id }, { type: "patient_staff" }] };
  if (["admin_staff", "announcement", "patient_staff"].includes(req.query.type)) filter.type = req.query.type;
  const conversations = await Conversation.find(filter).sort({ lastMessageAt: -1, updatedAt: -1 }).limit(100).populate("participants", "name role").lean();
  const ids = conversations.map((c) => c._id);
  const [lastMessages, unread] = await Promise.all([
    Message.aggregate([
      { $match: { conversationId: { $in: ids } } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $group: { _id: "$conversationId", body: { $first: "$body" }, senderId: { $first: "$senderId" }, createdAt: { $first: "$createdAt" }, count: { $sum: 1 } } },
    ]),
    Message.aggregate([
      { $match: { conversationId: { $in: ids }, senderId: { $ne: req.user._id }, readBy: { $ne: req.user._id } } },
      { $group: { _id: "$conversationId", count: { $sum: 1 } } },
    ]),
  ]);
  const lastBy = new Map(lastMessages.map((m) => [String(m._id), m]));
  const unreadBy = new Map(unread.map((u) => [String(u._id), u.count]));
  return response(res, 200, "Conversations", {
    items: conversations.map((c) => {
      const last = lastBy.get(String(c._id));
      const others = (c.participants || []).filter((p) => String(p._id) !== String(req.user._id));
      return {
        id: c._id,
        type: c.type,
        subject: c.subject ?? null,
        status: c.status,
        participants: (c.participants || []).map((p) => ({ id: p._id, name: p.name, role: p.role, isMe: String(p._id) === String(req.user._id) })),
        title: c.subject || others.map((p) => p.name).join(", ") || "Conversation",
        recipientCount: others.length,
        lastMessage: last ? { body: last.body.slice(0, 160), at: last.createdAt, fromMe: String(last.senderId) === String(req.user._id) } : null,
        messageCount: last?.count ?? 0,
        unread: unreadBy.get(String(c._id)) || 0,
        createdAt: c.createdAt,
      };
    }),
    me: req.user._id,
  });
});

exports.validators = {
  tickets: [
    query("view").optional().isIn(["open", "done", "all"]),
    query("status").optional().isIn(STATUSES),
    query("type").optional().isIn(["complaint", "inquiry", "feedback"]),
    query("priority").optional().isIn(Object.keys(PRIORITY_ORDER)),
    query("assignedTo").optional().custom((v) => v === "me" || v === "none" || /^[a-f0-9]{24}$/i.test(v)),
    query("search").optional().isString().isLength({ max: 100 }),
    query("page").optional().isInt({ min: 1 }),
  ],
  id: [param("id").isMongoId()],
  update: [
    param("id").isMongoId(),
    body("status").optional().isIn(STATUSES),
    body("priority").optional().isIn(Object.keys(PRIORITY_ORDER)),
    body("type").optional().isIn(["complaint", "inquiry", "feedback"]),
    body("assignedTo").optional({ values: "undefined" }).custom((v) => v === null || /^[a-f0-9]{24}$/i.test(v)),
  ],
  reply: [param("id").isMongoId(), body("body").isString().trim().isLength({ min: 1, max: 5000 }).withMessage("Write a reply or note"), body("internal").optional().isBoolean(), body("reopen").optional().isBoolean()],
  conversations: [query("type").optional().isIn(["admin_staff", "announcement", "patient_staff", "all"])],
};
