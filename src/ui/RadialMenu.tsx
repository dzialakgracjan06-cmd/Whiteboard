import type { CSSProperties } from 'react';
import type { BoardTheme } from '../types';

export type RadialMenuProps = {
  open: boolean;
  theme: BoardTheme;
  anchor: { x: number; y: number };
  color: string;
  palette: string[];
  isEraser: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onSelectPen: () => void;
  onSelectEraser: () => void;
  onSelectColor: (c: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClose: () => void;
};

export function RadialMenu({
  open,
  theme,
  anchor,
  color,
  palette,
  isEraser,
  canUndo,
  canRedo,
  onSelectPen,
  onSelectEraser,
  onSelectColor,
  onUndo,
  onRedo,
  onClose,
}: RadialMenuProps) {
  if (!open) return null;

  // Kolory zależne od motywu. W jasnym motywie wartości są takie same jak wcześniej.
  const isDark = theme === 'dark';
  const surfaceBg = isDark ? '#2a2b30' : '#ffffff';
  const activeBg = isDark ? '#3a3c42' : '#f1f5f9';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.09)';
  const borderActive = isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(15, 23, 42, 0.22)';
  const iconCol = isDark ? '#a1a1aa' : '#475569';
  const iconActive = isDark ? '#f4f4f5' : '#0f172a';
  const iconDisabled = isDark ? '#52525b' : '#cbd5e1';

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

  const radius = 108;
  const padX = radius + 34;
  const padY = radius + 38;

  // Bezpieczny środek, żeby żaden przycisk na łuku nie wyszedł poza krawędź ekranu
  const cx = Math.min(Math.max(anchor.x, padX), vw - padX);
  const cy = Math.min(Math.max(anchor.y, 110), vh - 95);

  // Jeśli jesteśmy wysoko przy górnym pasku, otwieramy półkole w dół; w przeciwnym razie w górę
  const openDown = cy < padY + 45;
  const startDeg = openDown ? 15 : -165;
  const endDeg = openDown ? 165 : -15;

  type Item = {
    key: string;
    label: string;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
    render: () => React.ReactNode;
  };

  const items: Item[] = [
    {
      key: 'undo',
      label: 'Cofnij',
      disabled: !canUndo,
      onClick: () => {
        onUndo();
        onClose();
      },
      render: () => (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
        </svg>
      ),
    },
    {
      key: 'pen',
      label: 'Pióro',
      active: !isEraser,
      onClick: () => {
        onSelectPen();
        onClose();
      },
      render: () => (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
        </svg>
      ),
    },
    ...palette.map((c) => ({
      key: `col-${c}`,
      label: `Kolor ${c}`,
      active: !isEraser && color.toLowerCase() === c.toLowerCase(),
      onClick: () => {
        onSelectColor(c);
        onClose();
      },
      render: () => (
        <span
          style={{
            width: 18,
            height: 18,
            borderRadius: '50%',
            background: c,
            display: 'block',
            boxShadow:
              !isEraser && color.toLowerCase() === c.toLowerCase()
                ? `0 0 0 2px ${surfaceBg}, 0 0 0 3.5px ${c}`
                : 'none',
          }}
        />
      ),
    })),
    {
      key: 'eraser',
      label: 'Gumka',
      active: isEraser,
      onClick: () => {
        onSelectEraser();
        onClose();
      },
      render: () => (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
          <path d="M22 21H7" />
          <path d="m5 11 9 9" />
        </svg>
      ),
    },
    {
      key: 'redo',
      label: 'Ponów',
      disabled: !canRedo,
      onClick: () => {
        onRedo();
        onClose();
      },
      render: () => (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
        </svg>
      ),
    },
  ];

  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const ax0 = cx + Math.cos(startRad) * radius;
  const ay0 = cy + Math.sin(startRad) * radius;
  const ax1 = cx + Math.cos(endRad) * radius;
  const ay1 = cy + Math.sin(endRad) * radius;
  const sweepFlag = 1;

  const btnBase: CSSProperties = {
    position: 'fixed',
    width: 38,
    height: 38,
    borderRadius: '50%',
    background: surfaceBg,
    border: `1px solid ${borderCol}`,
    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.12), 0 1px 2px rgba(15, 23, 42, 0.06)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    zIndex: 61,
  };

  return (
    <>
      {/* Przezroczyste tło: kliknięcie obok zamyka paletę bez rysowania na tablicy */}
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          onClose();
        }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 60,
          background: 'transparent',
          touchAction: 'none',
        }}
      />

      {/* Subtelny łuk łączący przyciski półkola + punkt kotwiczenia rysika */}
      <svg
        width={vw}
        height={vh}
        viewBox={`0 0 ${vw} ${vh}`}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
          zIndex: 60,
        }}
      >
        <path
          d={`M ${ax0} ${ay0} A ${radius} ${radius} 0 0 ${sweepFlag} ${ax1} ${ay1}`}
          fill="none"
          stroke={isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 23, 42, 0.08)'}
          strokeWidth={46}
          strokeLinecap="round"
        />
        <path
          d={`M ${ax0} ${ay0} A ${radius} ${radius} 0 0 ${sweepFlag} ${ax1} ${ay1}`}
          fill="none"
          stroke={isDark ? 'rgba(42, 43, 48, 0.94)' : 'rgba(255, 255, 255, 0.94)'}
          strokeWidth={44}
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={4} fill={isDark ? 'rgba(244, 244, 245, 0.35)' : 'rgba(15, 23, 42, 0.25)'} />
      </svg>

      {/* Przyciski rozłożone po łuku półkola */}
      {items.map((item, i) => {
        const t = items.length === 1 ? 0.5 : i / (items.length - 1);
        const deg = startDeg + t * (endDeg - startDeg);
        const rad = (deg * Math.PI) / 180;
        const bx = cx + Math.cos(rad) * radius - 19;
        const by = cy + Math.sin(rad) * radius - 19;

        return (
          <button
            key={item.key}
            type="button"
            aria-label={item.label}
            title={item.label}
            disabled={item.disabled}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (!item.disabled) item.onClick();
            }}
            style={{
              ...btnBase,
              left: bx,
              top: by,
              background: item.active ? activeBg : surfaceBg,
              color: item.disabled ? iconDisabled : item.active ? iconActive : iconCol,
              cursor: item.disabled ? 'default' : 'pointer',
              borderColor: item.active ? borderActive : borderCol,
            }}
          >
            {item.render()}
          </button>
        );
      })}
    </>
  );
}