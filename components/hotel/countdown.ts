import { useEffect, useState } from "react";

// Deadline in local milliseconds, computed from the server's "seconds left"
// when the response arrives, so device clock differences do not matter.
export function deadlineFrom(expiresInSeconds: number) {
  return Date.now() + expiresInSeconds * 1000;
}

// Seconds left until the deadline, updated every second; 0 once it passes.
export function useCountdown(deadline: number | null) {
  const left = () =>
    deadline === null
      ? 0
      : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  const [remaining, setRemaining] = useState(left);
  useEffect(() => {
    setRemaining(left());
    if (deadline === null) return;
    const timer = window.setInterval(() => setRemaining(left()), 1000);
    return () => window.clearInterval(timer);
    // left() only depends on deadline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);
  return remaining;
}

export function formatRemaining(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
