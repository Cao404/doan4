import { useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { prefersReducedMotion } from '../hooks/useMotion';

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const content = useRef(null);

  useLayoutEffect(() => {
    if (prefersReducedMotion() || !content.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        content.current,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.48, ease: 'power3.out', clearProps: 'transform,opacity' },
      );
    }, content);
    return () => ctx.revert();
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <div className="ambient-grain" aria-hidden="true" />
      <a className="skip-link" href="#main-content">
        Bỏ qua điều hướng
      </a>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="app-main">
        <Header onMenu={() => setOpen(true)} />
        <main id="main-content" className="page-content" ref={content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
