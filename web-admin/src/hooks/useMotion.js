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
        { opacity: 0, y: 18, scale: 0.992 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.62,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    }, ref);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function useCountUp(target, duration = 0.75) {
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

export function useTilt3D(ref, strength = 6, deps = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || window.matchMedia('(pointer: coarse)').matches) return;
    const rx = gsap.quickTo(el, 'rotateX', { duration: 0.35, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotateY', { duration: 0.35, ease: 'power3.out' });
    const tz = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' });

    const onMove = (event) => {
      const rect = el.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      rx(-py * strength);
      ry(px * strength);
      tz(-2);
    };
    const onLeave = () => {
      rx(0);
      ry(0);
      tz(0);
    };

    el.style.transformPerspective = '900px';
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      gsap.set(el, { clearProps: 'transform' });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, strength, ...deps]);
}

/** Hiệu ứng ánh sáng viền mềm theo con trỏ chuột (không re-render React) */
export function useSpotlight(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || window.matchMedia('(pointer: coarse)').matches) return;

    const onMove = (event) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
      el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
    };
    el.addEventListener('pointermove', onMove);
    return () => el.removeEventListener('pointermove', onMove);
  }, [ref]);
}
