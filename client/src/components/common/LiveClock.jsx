import { useEffect, useState } from 'react';
import { IconClock } from './Icons';

const formatTime = (date) =>
  new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);

const formatDate = (date) =>
  new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);

const LiveClock = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="live-clock-pill" aria-label="Thời gian thực" title="Thời gian thực hiện tại">
      <span className="live-clock-dot" aria-hidden="true" />
      <IconClock size={15} className="live-clock-icon" />
      <span className="live-clock-time">{formatTime(now)}</span>
      <span className="live-clock-sep" aria-hidden="true">•</span>
      <span className="live-clock-date">{formatDate(now)}</span>
    </div>
  );
};

export default LiveClock;
