import { useEffect, useState } from 'react';
import gsap from 'gsap';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function usePageEntrance(ref, deps = []) {
  useEffect(() => {
    if (!ref.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const targets = ref.current.querySelectorAll('[data-reveal]');
      if (!targets.length) return;
      gsap.fromTo(
        targets,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.48,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    }, ref);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function useCountUp(target, duration = 0.65) {
  const numeric = Number(target || 0);
  const [display, setDisplay] = useState(numeric);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplay(numeric);
      return;
    }
    const proxy = { value: 0 };
    const tween = gsap.to(proxy, {
      value: numeric,
      duration,
      ease: 'power3.out',
      onUpdate: () => setDisplay(Math.round(proxy.value)),
    });
    return () => tween.kill();
  }, [numeric, duration]);

  return display;
}
