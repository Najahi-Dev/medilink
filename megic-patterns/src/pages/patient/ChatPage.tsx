import React from 'react';
import { useParams } from 'react-router-dom';
import { MessageCircleIcon } from 'lucide-react';
import { ChatThread } from '../../components/patient/chat/ChatThread';
import { ConversationList } from '../../components/patient/chat/ConversationList';
import { EmptyState } from '../../components/ui/EmptyState';
import { usePatientData } from '../../contexts/PatientDataContext';
import { cn } from '../../utils/cn';

export function ChatPage() {
  const { id } = useParams();
  const { conversations } = usePatientData();
  const active = conversations.find((c) => c.id === id);

  return (
    <div className={cn('mx-auto flex w-full max-w-6xl md:h-[calc(100dvh-4rem)] md:px-6 md:py-6', active ? 'h-[calc(100dvh-4rem)]' : 'h-[calc(100dvh-4rem-60px)]')}>
      <div className="flex w-full overflow-hidden bg-white md:rounded-card md:border md:border-line md:shadow-card">
        <aside className={cn('w-full shrink-0 flex-col border-line md:flex md:w-80 md:border-r', active ? 'hidden' : 'flex')} aria-label="Conversations">
          <div className="border-b border-line px-4 py-4">
            <h1 className="text-xl font-semibold text-ink-900">Chat</h1>
            <p className="text-sm text-ink-500">Message reception, care teams and billing.</p>
          </div>
          <div className="flex-1 overflow-y-auto">
            <ConversationList conversations={conversations} activeId={active?.id} />
          </div>
        </aside>
        <section className={cn('min-w-0 flex-1 flex-col', active ? 'flex' : 'hidden md:flex')}>
          {active ?
          <ChatThread key={active.id} conversation={active} /> :

          <div className="grid flex-1 place-items-center bg-canvas">
              <EmptyState icon={MessageCircleIcon} title="Select a conversation" description="Pick a thread on the left to read and reply. Staff reply 7am–9pm." />
            </div>
          }
        </section>
      </div>
    </div>);

}