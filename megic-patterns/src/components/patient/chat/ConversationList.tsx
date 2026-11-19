import React from 'react';
import { Link } from 'react-router-dom';
import type { Conversation } from '../../../types/medilink';
import { cn } from '../../../utils/cn';

export function ConversationList({ conversations, activeId }: {conversations: Conversation[];activeId?: string;}) {
  return (
    <ul className="divide-y divide-line">
      {conversations.map((c) => {
        const last = c.messages[c.messages.length - 1];
        const active = c.id === activeId;
        return (
          <li key={c.id}>
            <Link
              to={`/app/chat/${c.id}`}
              aria-current={active ? 'page' : undefined}
              className={cn('flex gap-3 px-4 py-4 transition-colors duration-150', active ? 'bg-primary-50' : 'hover:bg-canvas')}>
              
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-100 text-sm font-semibold text-primary-800" aria-hidden>
                {c.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className={cn('truncate text-sm text-ink-900', c.unread ? 'font-semibold' : 'font-medium')}>{c.title}</span>
                  <span className="shrink-0 text-xs text-ink-500">{last?.day === 'Today' ? last.time : last?.day}</span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                  <span className={cn('truncate text-sm', c.unread ? 'text-ink-800' : 'text-ink-500')}>
                    {last?.from === 'patient' ? 'You: ' : ''}
                    {last?.text}
                  </span>
                  {c.unread > 0 &&
                  <span className="grid h-5 min-w-[20px] shrink-0 place-items-center rounded-full bg-primary-600 px-1.5 text-[11px] font-semibold text-white">
                      {c.unread}
                      <span className="sr-only"> unread</span>
                    </span>
                  }
                </span>
              </span>
            </Link>
          </li>);

      })}
    </ul>);

}