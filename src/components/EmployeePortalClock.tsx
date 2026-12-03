'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export default function EmployeePortalClock() {
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    const updateTime = () => setCurrentTime(new Date());
    updateTime();
    const interval = window.setInterval(updateTime, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div role="timer" aria-label="Current local time" className="ml-3 flex shrink-0 items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
      <Clock size={18} className="text-signal" aria-hidden="true" />
      <div className="text-right">
        <time
          dateTime={currentTime?.toISOString()}
          className="block font-display text-base font-semibold leading-5 text-chalk"
        >
          {currentTime
            ? currentTime.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })
            : '--:--'}
        </time>
        <p className="mt-0.5 text-[11px] leading-4 text-mist">
          {currentTime
            ? currentTime.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })
            : 'Local time'}
        </p>
      </div>
    </div>
  );
}
