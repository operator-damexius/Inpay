'use client';

import { useEffect, useState } from 'react';

function manilaTime() {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(new Date());
}

export default function LiveClock() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const update = () => {
      if (!cancelled) setTime(manilaTime());
    };
    const timer = window.setInterval(update, 1000);
    void Promise.resolve().then(update);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <p className="whitespace-nowrap font-display text-4xl font-medium tabular-nums tracking-tight text-chalk lg:text-5xl" aria-live="off">
      {time ?? '--:--:-- --'}
    </p>
  );
}
