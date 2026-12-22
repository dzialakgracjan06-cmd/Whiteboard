import { useRef } from 'react';
import type { LineStyle } from '../../types';
import type { UiThemeTokens } from '../theme';

const HIGHLIGHTER_PALETTE = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#fb923c'];
const ERASER_SIZES = [8, 16, 28];

type ToolOptionsBarProps = {
  isPen: boolean;
  isHighlighter: boolean;
  isEraser: boolean;
  isLasso: boolean;
  strokeMenuOpen: boolean;
  onToggleStrokeMenu: () => void;
  color: string;
  palette: string[];
  width: number;
  lineStyle: LineStyle;
  highlighterColor: string;
  highlighterWidth: number;
  eraserRadius: number;
  hasClipboard: boolean;
  onSelectColor: (c: string) => void;
  onUpdatePaletteSlot: (index: number, newColor: string) => void;
  onSelectHighlighterColor: (c: string) => void;
  onSelectHighlighterWidth: (w: number) => void;
  onSelectEraserRadius: (r: number) => void;
  onPaste: () => void;
  ui: UiThemeTokens;
};

export function ToolOptionsBar({
  isPen,
  isHighlighter,
  isEraser,
  isLasso,
  strokeMenuOpen,
  onToggleStrokeMenu,
  color,
  palette,
  width,
  lineStyle,
  highlighterColor,
  highlighterWidth,
  eraserRadius,
  hasClipboard,
  onSelectColor,
  onUpdatePaletteSlot,
  onSelectHighlighterColor,
  onSelectHighlighterWidth,
  onSelectEraserRadius,
  onPaste,
  ui,
}: ToolOptionsBarProps) {
  const colorInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const holdTimerRef = useRef<number | null>(null);
  const heldTriggeredRef = useRef(false);

  const openSlotColorPicker = (idx: number) => {
    colorInputRefs.current[idx]?.click();
  };

  if (isLasso) {
    return (
      <button
        type="button"
        aria-label="Wklej"
        title="Wklej ze schowka (Ctrl+V)"
        disabled={!hasClipboard}
        onClick={onPaste}
        style={{
          ...ui.iconBtn(false, !hasClipboard),
          width: 'auto',
          padding: '0 10px',
          gap: 5,
          fontSize: 12,
          fontWeight: 500,
        }}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        </svg>
        <span>Wklej</span>
      </button>
    );
  }

  if (isEraser) {
    return (
      <>
        {ERASER_SIZES.map((r, idx) => {
          const active = eraserRadius === r;
          const dot = 7 + idx * 4.5;
          return (
            <button
              key={r}
              type="button"
              aria-label={`Rozmiar gumki ${r}`}
              onClick={() => onSelectEraserRadius(r)}
              style={ui.iconBtn(active)}
            >
              <span
                style={{
                  width: dot,
                  height: dot,
                  borderRadius: '50%',
                  border: `1.5px solid ${active ? ui.textPrimary : ui.textMuted}`,
                  background: active
                    ? ui.isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(15, 23, 42, 0.08)'
                    : 'transparent',
                  display: 'block',
                }}
              />
            </button>
          );
        })}
      </>
    );
  }

  if (isHighlighter) {
    return (
      <>
        {HIGHLIGHTER_PALETTE.map((c) => {
          const active = highlighterColor.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              aria-label={`Kolor zakreślacza ${c}`}
              onClick={() => onSelectHighlighterColor(c)}
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                border: 'none',
                outline: 'none',
                background: active ? ui.activeBg : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <span
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: c,
                  border: '1px solid rgba(15,23,42,0.12)',
                  boxShadow: active ? `0 0 0 2px ${ui.surfaceBg}, 0 0 0 3.5px ${c}` : 'none',
                  display: 'block',
                }}
              />
            </button>
          );
        })}
        <div style={ui.divider} />
        {[14, 22, 32].map((w, idx) => (
          <button
            key={w}
            type="button"
            onClick={() => onSelectHighlighterWidth(w)}
            style={{
              ...ui.iconBtn(highlighterWidth === w),
              fontSize: 11.5,
              fontWeight: 600,
            }}
          >
            {idx === 0 ? 'S' : idx === 1 ? 'M' : 'L'}
          </button>
        ))}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label="Ustawienia linii i stabilizacji"
        title="Ustawienia linii i stabilizacji"
        onClick={onToggleStrokeMenu}
        style={{
          ...ui.iconBtn(strokeMenuOpen),
          width: 38,
        }}
      >
        <svg width="20" height="8" viewBox="0 0 20 8">
          <line
            x1="2"
            y1="4"
            x2="18"
            y2="4"
            stroke={color}
            strokeWidth={Math.min(Math.max(width * 0.55, 1.8), 5)}
            strokeLinecap="round"
            strokeDasharray={
              lineStyle === 'dashed'
                ? '4 3'
                : lineStyle === 'dotted'
                  ? '1 3.5'
                  : undefined
            }
          />
        </svg>
      </button>

      <div style={ui.divider} />

      {palette.map((c, idx) => {
        const active = color.toLowerCase() === c.toLowerCase();
        return (
          <div
            key={idx}
            style={{
              position: 'relative',
              width: 28,
              height: 28,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              aria-label={`Kolor ${idx + 1}: ${c}`}
              title={
                active
                  ? 'Kliknij ponownie, aby zmienić ten kolor na tablicy'
                  : 'Wybierz kolor (przytrzymaj lub PPM, aby podmienić)'
              }
              onContextMenu={(e) => {
                e.preventDefault();
                openSlotColorPicker(idx);
              }}
              onPointerDown={() => {
                heldTriggeredRef.current = false;
                if (holdTimerRef.current !== null) clearTimeout(holdTimerRef.current);
                holdTimerRef.current = window.setTimeout(() => {
                  heldTriggeredRef.current = true;
                  openSlotColorPicker(idx);
                }, 420);
              }}
              onPointerUp={() => {
                if (holdTimerRef.current !== null) {
                  clearTimeout(holdTimerRef.current);
                  holdTimerRef.current = null;
                }
              }}
              onPointerLeave={() => {
                if (holdTimerRef.current !== null) {
                  clearTimeout(holdTimerRef.current);
                  holdTimerRef.current = null;
                }
              }}
              onClick={() => {
                if (heldTriggeredRef.current) {
                  heldTriggeredRef.current = false;
                  return;
                }
                if (active && isPen) {
                  openSlotColorPicker(idx);
                } else {
                  onSelectColor(c);
                }
              }}
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                border: 'none',
                outline: 'none',
                background: active ? ui.activeBg : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                padding: 0,
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <span
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: c,
                  border: ui.isDark
                    ? '1px solid rgba(255,255,255,0.2)'
                    : '1px solid rgba(15,23,42,0.12)',
                  boxShadow: active ? `0 0 0 2px ${ui.surfaceBg}, 0 0 0 3.5px ${c}` : 'none',
                  display: 'block',
                }}
              />
            </button>

            <input
              ref={(el) => {
                colorInputRefs.current[idx] = el;
              }}
              type="color"
              value={c}
              onChange={(e) => onUpdatePaletteSlot(idx, e.target.value)}
              style={{
                position: 'absolute',
                width: 0,
                height: 0,
                opacity: 0,
                pointerEvents: 'none',
              }}
            />
          </div>
        );
      })}
    </>
  );
}