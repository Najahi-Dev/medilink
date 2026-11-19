import { useEffect, useState } from 'react';

export function useCountdown(seconds: number, autoStart = true) {
  const [left, setLeft] = useState(autoStart ? seconds : 0);

  useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left]);

  const label = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return { left, label, restart: () => setLeft(seconds) };
}