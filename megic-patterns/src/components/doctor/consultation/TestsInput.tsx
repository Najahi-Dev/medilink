import React, { useState } from 'react';
import { PlusIcon, XIcon } from 'lucide-react';
import { commonTests } from '../../../data/doctorPortal';

export function TestsInput({ value, onChange }: {value: string[];onChange: (v: string[]) => void;}) {
  const [draft, setDraft] = useState('');
  const add = (t: string) => {
    const name = t.trim();
    if (name && !value.some((v) => v.toLowerCase() === name.toLowerCase())) onChange([...value, name]);
    setDraft('');
  };
  const suggestions = commonTests.filter((t) => !value.includes(t)).slice(0, 6);

  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink-900">Tests</legend>
      <p className="text-xs text-ink-500">Orders are sent to the lab and shared with the patient.</p>
      {value.length > 0 &&
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Ordered tests">
          {value.map((t) =>
        <li key={t} className="inline-flex h-8 items-center gap-1 rounded-full bg-primary-50 pl-3 pr-1 text-sm font-medium text-primary-800">
              {t}
              <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="grid h-6 w-6 place-items-center rounded-full hover:bg-primary-100">
                <XIcon className="h-3.5 w-3.5" />
              </button>
            </li>
        )}
        </ul>
      }
      <div className="mt-3 flex gap-2">
        <label htmlFor="test-input" className="sr-only">
          Add a test
        </label>
        <input
          id="test-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
            }
          }}
          placeholder="Type a test and press Enter"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line-strong bg-white px-3.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15" />
        
      </div>
      {suggestions.length > 0 &&
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-500">Common:</span>
          {suggestions.map((t) =>
        <button key={t} type="button" onClick={() => add(t)} className="inline-flex h-8 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-medium text-ink-700 transition-colors duration-150 hover:border-primary-300 hover:bg-primary-50">
              <PlusIcon className="h-3 w-3" aria-hidden />
              {t}
            </button>
        )}
        </div>
      }
    </fieldset>);

}