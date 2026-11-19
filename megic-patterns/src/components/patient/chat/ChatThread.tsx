import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeftIcon, PaperclipIcon, SendHorizontalIcon, XIcon } from 'lucide-react';
import { usePatientData } from '../../../contexts/PatientDataContext';
import type { Conversation } from '../../../types/medilink';
import { cn } from '../../../utils/cn';

const replies = [
'Thanks for your message. Let me check that for you now.',
'Noted. I’ve passed this to the team and will update you shortly.',
'You’re welcome! Anything else we can help with?'];


export function ChatThread({ conversation }: {conversation: Conversation;}) {
  const { sendMessage, markConversationRead } = usePatientData();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replyIndex = useRef(0);

  useEffect(() => {
    markConversationRead(conversation.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [conversation.messages.length, typing]);

  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    const body = [text.trim(), file ? `Attached: ${file.name}` : ''].filter(Boolean).join('\n');
    if (!body) return;
    sendMessage(conversation.id, body);
    setText('');
    setFile(null);
    setTyping(true);
    const staffName = [...conversation.messages].reverse().find((m) => m.from === 'staff')?.author ?? conversation.title;
    window.setTimeout(() => {
      sendMessage(conversation.id, replies[replyIndex.current % replies.length], 'staff', staffName);
      replyIndex.current += 1;
      setTyping(false);
    }, 1600);
  };

  let lastDay = '';

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-white px-2 sm:px-4">
        <Link to="/app/chat" className="grid h-11 w-11 place-items-center rounded-lg text-ink-700 hover:bg-canvas md:hidden" aria-label="Back to conversations">
          <ChevronLeftIcon className="h-5 w-5" />
        </Link>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-100 text-sm font-semibold text-primary-800" aria-hidden>
          {conversation.initials}
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-ink-900">{conversation.title}</h2>
          <p className="truncate text-xs text-ink-500">{conversation.subtitle} · Usually replies within 15 min</p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5" role="log" aria-live="polite" aria-label={`Messages with ${conversation.title}`}>
        {conversation.messages.map((m) => {
          const showDay = m.day !== lastDay;
          lastDay = m.day;
          const mine = m.from === 'patient';
          return (
            <React.Fragment key={m.id}>
              {showDay &&
              <p className="py-2 text-center text-xs font-medium text-ink-500">
                  <span className="rounded-full bg-white px-3 py-1 shadow-card">{m.day}</span>
                </p>
              }
              <div className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
                {!mine && <span className="mb-1 px-1 text-xs font-medium text-ink-500">{m.author}</span>}
                <div
                  className={cn(
                    'max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[70%]',
                    mine ? 'rounded-br-md bg-primary-600 text-white' : 'rounded-bl-md border border-line bg-white text-ink-900'
                  )}>
                  
                  {m.text}
                </div>
                <span className="mt-1 px-1 text-[11px] tabular-nums text-ink-500">{m.time}</span>
              </div>
            </React.Fragment>);

        })}
        {typing &&
        <div className="flex items-center gap-1 self-start rounded-2xl rounded-bl-md border border-line bg-white px-4 py-3" aria-label="Staff is typing">
            {[0, 1, 2].map((i) =>
          <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-400" style={{ animationDelay: `${i * 150}ms` }} />
          )}
          </div>
        }
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="shrink-0 border-t border-line bg-white p-3">
        {file &&
        <div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-line bg-canvas py-1 pl-3 pr-1 text-sm text-ink-800">
            <PaperclipIcon className="h-3.5 w-3.5 text-ink-500" aria-hidden />
            <span className="max-w-[200px] truncate">{file.name}</span>
            <button type="button" onClick={() => setFile(null)} aria-label="Remove attachment" className="grid h-7 w-7 place-items-center rounded-md hover:bg-white">
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        }
        <div className="flex items-end gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-600 hover:bg-canvas" aria-label="Attach a file">
            <PaperclipIcon className="h-5 w-5" />
          </button>
          <input ref={fileRef} type="file" className="sr-only" tabIndex={-1} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <textarea
            id="chat-input"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Type a message"
            className="max-h-32 min-h-[44px] flex-1 resize-none rounded-lg border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15" />
          
          <button
            type="submit"
            disabled={!text.trim() && !file}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-primary-600 text-white transition-colors duration-150 hover:bg-primary-700 disabled:opacity-40"
            aria-label="Send message">
            
            <SendHorizontalIcon className="h-5 w-5" />
          </button>
        </div>
      </form>
    </div>);

}