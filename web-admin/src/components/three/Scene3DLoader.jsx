import { Suspense } from 'react';

export default function Scene3DLoader({ label = 'Đang khởi tạo mô phỏng 3D...', children }) {
  return (
    <Suspense
      fallback={
        <section className="bezel-shell">
          <div className="bezel-core sim3d-skeleton" aria-label={label}>
            <div className="sim3d-skeleton-canvas">
              <span>{label}</span>
            </div>
            <div className="sim3d-skeleton-side">
              <i />
              <i />
              <i />
            </div>
          </div>
        </section>
      }
    >
      {children}
    </Suspense>
  );
}
