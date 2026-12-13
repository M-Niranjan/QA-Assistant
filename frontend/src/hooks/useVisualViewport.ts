import { useEffect, useState } from 'react';

export interface VisualViewportMetrics {
  height: number | null;
  keyboardOpen: boolean;
}

export function useVisualViewport(): VisualViewportMetrics {
  const [metrics, setMetrics] = useState<VisualViewportMetrics>({
    height: null,
    keyboardOpen: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) {
      return undefined;
    }

    const vv = window.visualViewport;
    let rafId: number | null = null;

    const update = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const height = Math.round(vv.height);
        const keyboardOpen = window.innerHeight - vv.height > 120;
        setMetrics({ height, keyboardOpen });
      });
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  return metrics;
}
