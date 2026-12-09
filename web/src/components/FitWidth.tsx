import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Scales a fixed-width child down to the available width, so wide hardware panels
 * fit the column instead of scrolling. Uses CSS zoom, which keeps layout height honest.
 */
export function FitWidth({ natural, children }: { natural: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setZoom(Math.min(1, el.clientWidth / natural));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [natural]);

  return (
    <div ref={ref} className="tj-fit">
      <div style={{ zoom }}>{children}</div>
    </div>
  );
}
