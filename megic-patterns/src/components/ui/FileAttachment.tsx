import React, { useId, useRef, useState } from 'react';
import { FileIcon, PaperclipIcon, XIcon } from 'lucide-react';

interface FileAttachmentProps {
  label: string;
  files: File[];
  onChange: (files: File[]) => void;
  hint?: string;
  maxFiles?: number;
}

const MAX_BYTES = 10 * 1024 * 1024;
const formatSize = (b: number) => b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

export function FileAttachment({ label, files, onChange, hint = 'PDF, JPG or PNG, up to 10 MB each.', maxFiles = 3 }: FileAttachmentProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const add = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    const tooBig = incoming.find((f) => f.size > MAX_BYTES);
    if (tooBig) {
      setError(`${tooBig.name} is larger than 10 MB.`);
      return;
    }
    setError('');
    onChange([...files, ...incoming].slice(0, maxFiles));
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium text-ink-800">
        {label}
      </span>
      <label
        htmlFor={id}
        className="flex min-h-[64px] cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line-strong bg-canvas px-4 py-3 transition-colors duration-150 hover:border-primary-500 hover:bg-primary-50 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary-500/25">
        
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-primary-600" aria-hidden>
          <PaperclipIcon className="h-4 w-4" />
        </span>
        <span className="text-sm">
          <span className="font-semibold text-primary-700">Choose a file</span> <span className="text-ink-600">or drop it here</span>
          <span className="block text-xs text-ink-500">{hint}</span>
        </span>
        <input
          id={id}
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png"
          aria-labelledby={`${id}-label`}
          className="sr-only"
          disabled={files.length >= maxFiles}
          onChange={(e) => add(e.target.files)} />
        
      </label>
      {error && <p className="text-xs font-medium text-danger-700">{error}</p>}
      {files.length > 0 &&
      <ul className="mt-1 space-y-2">
          {files.map((f, i) =>
        <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-lg border border-line bg-white px-3 py-2">
              <FileIcon className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm text-ink-800">{f.name}</span>
              <span className="text-xs tabular-nums text-ink-500">{formatSize(f.size)}</span>
              <button
            type="button"
            aria-label={`Remove ${f.name}`}
            onClick={() => onChange(files.filter((_, j) => j !== i))}
            className="grid h-8 w-8 place-items-center rounded-md text-ink-500 hover:bg-canvas hover:text-ink-900">
            
                <XIcon className="h-4 w-4" />
              </button>
            </li>
        )}
        </ul>
      }
    </div>);

}