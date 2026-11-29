import { useEffect, useRef, useState } from "react";

export const LOADER_DELAY = 1000;
export const LOADER_MIN_DURATION = 600;

export function useDelayedFlag(active: boolean, minDuration = 0) {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (active === visible) return;
    const wait = active
      ? LOADER_DELAY
      : Math.max(0, minDuration - (Date.now() - shownAt.current));
    const timer = setTimeout(() => {
      if (active) shownAt.current = Date.now();
      setVisible(active);
    }, wait);
    return () => clearTimeout(timer);
  }, [active, visible, minDuration]);

  return minDuration > 0 ? visible : visible && active;
}
