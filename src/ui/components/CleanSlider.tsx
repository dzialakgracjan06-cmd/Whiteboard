import { useRef, type PointerEvent } from 'react';

type CleanSliderProps = {
  value: number;
  min: number;
  max: number;
  step?: number;
  isDark: boolean;
  ariaLabel: string;
  onChange: (val: number) => void;
};

export function CleanSlider({
  value,
  min,
  max,
  step = 1,
  isDark,
  ariaLabel,
  onChange,
}: CleanSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    const raw = min + ratio * (max - min);
    const stepped = Math.round(raw / step) * step;
    const clamped = Math.min(Math.max(stepped, min), max);
    if (clamped !== value) onChange(clamped);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* nic */
    }
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
  };

  const pct = ((value - min) / (max - min)) * 100;
  const accent = isDark ? '#f4f4f5' : '#18181b';

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        position: 'relative',
        flex: 1,
        minWidth: 96,
        height: 28,
        display: 'flex',
        alignItems: 'center',
        cursor: 'pointer',
        touchAction: 'none',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 5,
          borderRadius: 999,
          background: isDark ? '#3f3f46' : '#e2e8f0',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${pct}%`,
            borderRadius: 999,
            background: accent,
          }}
        />
      </div>

      <div
        style={{
          position: 'absolute',
          left: `${pct}%`,
          transform: 'translateX(-50%)',
          width: 16,
          height: 16,
          borderRadius: '50%',
          background: isDark ? '#27272a' : '#ffffff',
          border: `2px solid ${accent}`,
          boxShadow: '0 1px 4px rgba(0, 0, 0, 0.25)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}