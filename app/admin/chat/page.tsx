import type { Metadata } from "next";
import { ChatView } from "@/components/clinic/views/chat-view";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Chat - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ChatPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ChatView searchParams={searchParams} />;
}
