import React, { useState, useEffect } from 'react';

/**
 * Animated Count-Up Number Display
 * Animates numbers from 0 to target value with smooth cubic ease-out
 */
export default function CountUp({ end = 0, start = 0, duration = 1200, suffix = "", prefix = "" }) {
  const [count, setCount] = useState(start);
  const target = Math.round(Number(end) || 0);

  useEffect(() => {
    let startTimestamp = null;
    let frameId;
    const startVal = 0;

    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const progress = Math.min(elapsed / duration, 1);
      
      // Quartic ease-out for energetic roll-up then gentle stop
      const easeOut = 1 - Math.pow(1 - progress, 4);
      const current = Math.round(startVal + (target - startVal) * easeOut);
      setCount(current);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      } else {
        setCount(target);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [target, duration]);

  return (
    <span className="inline-block tabular-nums transition-all">
      {prefix}{count.toLocaleString('en-IN')}{suffix}
    </span>
  );
}
