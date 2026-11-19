// Complaints, inquiries and feedback (CA-10, C11), and clinic chat (C12), as the /clinic API returns them.

export type TicketType = "complaint" | "inquiry" | "feedback";
export type TicketPriority = "low" | "normal" | "high" | "urgent";
export type TicketStatus = "open" | "in_progress" | "waiting" | "resolved" | "closed";
export type Person = { id: string; name: string; role: string; patientId: string | null };

export type TicketRow = {
  id: string;
  reference: string | null;
  subject: string;
  type: TicketType;
  priority: TicketPriority;
  status: TicketStatus;
  createdBy: Person | null;
  assignedTo: Person | null;
  replies: number;
  notes: number;
  lastActivityAt: string;
  createdAt: string;
  rating: number | null;
};

export type Assignee = { id: string; name: string; role: string };

export type TicketsResponse = {
  items: TicketRow[];
  pagination: { page: number; limit: number; total: number; pages: number };
  counts: Record<TicketStatus, number>;
  feedback: { count: number; average: number | null; byRating: { rating: number; count: number }[] };
  assignees: Assignee[];
};

export type TicketThread = {
  id: string;
  reference: string | null;
  subject: string;
  description: string;
  type: TicketType;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  resolvedAt: string | null;
  createdBy: (Person & { mobile: string | null; email: string | null }) | null;
  assignedTo: Person | null;
  feedback: { rating: number; comment: string | null } | null;
  messages: { id: string; body: string; internal: boolean; createdAt: string; author: Person | null; fromRequester: boolean }[];
  assignees: Assignee[];
};

export const TYPE_LABEL: Record<TicketType, string> = { complaint: "Complaint", inquiry: "Inquiry", feedback: "Feedback" };
export const PRIORITY_LABEL: Record<TicketPriority, string> = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" };
export const STATUS_LABEL: Record<TicketStatus, string> = { open: "New", in_progress: "In progress", waiting: "Waiting for the patient", resolved: "Resolved", closed: "Closed" };

export type ConversationRow = {
  id: string;
  type: "admin_staff" | "announcement" | "patient_staff";
  subject: string | null;
  status: "open" | "closed";
  participants: { id: string; name: string; role: string; isMe: boolean }[];
  title: string;
  recipientCount: number;
  lastMessage: { body: string; at: string; fromMe: boolean } | null;
  messageCount: number;
  unread: number;
  createdAt: string;
};
