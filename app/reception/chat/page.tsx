import type { Metadata } from "next";
import { ChatView } from "@/components/clinic/views/chat-view";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Chat - MediLink" };

// Reception chat (RC-6): answer any patient chat at the clinic, talk with colleagues.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionChatPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ChatView searchParams={searchParams} base="/reception" role="reception" />;
}
