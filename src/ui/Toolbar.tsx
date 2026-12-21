import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { ActiveTool } from '../board/usePointerInput';
import { SHAPE_PRESETS, type ShapePresetId } from '../board/shapePresets';
import type { BoardTheme, LineStyle, Stroke } from '../types';

export type SavedSnippet = {
  id: string;
  name: string;
  strokes: Stroke[];
};

type ToolbarProps = {
  status: string;
  boardTitle: string;
  boardTheme: BoardTheme;
  isStudent: boolean;
  linkCopied: boolean;
  activeTool: ActiveTool;
  isTextMode: boolean;
  color: string;
  palette: string[];
  width: number;
  lineStyle: LineStyle;
  stabilization: number;
  shapeSnap: boolean;
  highlighterColor: string;
  highlighterWidth: number;
  eraserRadius: number;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  hasClipboard: boolean;
  snippets: SavedSnippet[];
  onBackToDashboard: () => void;
  onCopyStudentLink: () => void;
  onSelectPen: () => void;
  onSelectHighlighter: () => void;
  onSelectEraser: () => void;
  onSelectLasso: () => void;
  onToggleTextMode: () => void;
  onInsertShape: (preset: ShapePresetId) => void;
  onSaveSnippet: (name: string) => void;
  onInsertSnippet: (snippet: SavedSnippet) => void;
  onDeleteSnippet: (id: string) => void;
  onUploadImageFile: (file: File) => void;
  onSelectColor: (c: string, keepTool?: boolean) => void;
  onUpdatePaletteSlot: (index: number, newColor: string) => void;
  onResetPalette: () => void;
  onSelectWidth: (w: number) => void;
  onSelectLineStyle: (s: LineStyle) => void;
  onSelectStabilization: (val: number) => void;
  onToggleShapeSnap: () => void;
  onSelectHighlighterColor: (c: string) => void;
  onSelectHighlighterWidth: (w: number) => void;
  onSelectEraserRadius: (r: number) => void;
  onPaste: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearBoard: () => void;
};

const WIDTHS = [2, 4, 8];
const HIGHLIGHTER_PALETTE = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#fb923c'];
const HIGHLIGHTER_WIDTHS = [14, 22, 32];
const ERASER_SIZES = [8, 16, 28];

const LINE_STYLES: { id: LineStyle; label: string; dash?: string }[] = [
  { id: 'solid', label: 'Ciągła' },
  { id: 'dashed', label: 'Przerywana', dash: '5 3.5' },
  { id: 'dotted', label: 'Kropkowana', dash: '1.5 4' },
];

type CleanSliderProps = {
  value: number;
  min: number;
  max: number;
  step?: number;
  isDark: boolean;
  ariaLabel: string;
  onChange: (val: number) => void;
};

function CleanSlider({ value, min, max, step = 1, isDark, ariaLabel, onChange }: CleanSliderProps) {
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

export function Toolbar({
  status,
  boardTitle,
  boardTheme,
  isStudent,
  linkCopied,
  activeTool,
  isTextMode,
  color,
  palette,
  width,
  lineStyle,
  stabilization,
  shapeSnap,
  highlighterColor,
  highlighterWidth,
  eraserRadius,
  canUndo,
  canRedo,
  hasSelection,
  hasClipboard,
  snippets,
  onBackToDashboard,
  onCopyStudentLink,
  onSelectPen,
  onSelectHighlighter,
  onSelectEraser,
  onSelectLasso,
  onToggleTextMode,
  onInsertShape,
  onSaveSnippet,
  onInsertSnippet,
  onDeleteSnippet,
  onUploadImageFile,
  onSelectColor,
  onUpdatePaletteSlot,
  onResetPalette,
  onSelectWidth,
  onSelectLineStyle,
  onSelectStabilization,
  onToggleShapeSnap,
  onSelectHighlighterColor,
  onSelectHighlighterWidth,
  onSelectEraserRadius,
  onPaste,
  onUndo,
  onRedo,
  onClearBoard,
}: ToolbarProps) {
  const [openPopover, setOpenPopover] = useState<'stroke' | 'shapes' | 'snippets' | null>(null);
  const [snippetName, setSnippetName] = useState('');
  const colorInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const heldTriggeredRef = useRef(false);

  const isDark = boardTheme === 'dark';
  const isConnected = status === 'Połączono';
  const isPen = !isTextMode && activeTool === 'pen';
  const isHighlighter = !isTextMode && activeTool === 'highlighter';
  const isEraser = !isTextMode && activeTool === 'eraser';
  const isLasso = !isTextMode && activeTool === 'lasso';

  const surfaceBg = isDark ? '#2a2b30' : '#ffffff';
  const activeBg = isDark ? '#3a3c42' : '#f1f5f9';
  const textPrimary = isDark ? '#f4f4f5' : '#0f172a';
  const textMuted = isDark ? '#a1a1aa' : '#64748b';
  const textDisabled = isDark ? '#52525b' : '#cbd5e1';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.09)';

  const surface: CSSProperties = {
    background: surfaceBg,
    border: `1px solid ${borderCol}`,
    boxShadow: isDark
      ? '0 6px 20px rgba(0, 0, 0, 0.35), 0 1px 3px rgba(0, 0, 0, 0.25)'
      : '0 4px 16px rgba(15, 23, 42, 0.07), 0 1px 3px rgba(15, 23, 42, 0.04)',
    transform: 'translateZ(0)',
  };

  const iconBtn = (active: boolean, disabled = false): CSSProperties => ({
    width: 34,
    height: 34,
    borderRadius: 10,
    border: 'none',
    outline: 'none',
    background: active ? activeBg : 'transparent',
    color: disabled ? textDisabled : active ? textPrimary : textMuted,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'default' : 'pointer',
    padding: 0,
    fontSize: 12,
    fontWeight: active ? 600 : 500,
    flexShrink: 0,
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
  });

  const divider: CSSProperties = {
    width: 1,
    height: 18,
    background: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)',
    margin: '0 3px',
    flexShrink: 0,
  };

  const openSlotColorPicker = (idx: number) => {
    const inp = colorInputRefs.current[idx];
    if (inp) inp.click();
  };

  return (
    <>
      {/* Lewy górny róg: status połączenia, powrót do tablic i nazwa tablicy */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top))',
          left: 14,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          pointerEvents: 'none',
        }}
      >
        {/* Status połączenia */}
        <div
          title={status}
          style={{
            ...surface,
            height: 32,
            padding: isConnected ? '0 11px' : '0 12px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
            fontSize: 12,
            color: textMuted,
            pointerEvents: 'auto',
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: isConnected ? '#22c55e' : '#f59e0b',
              flexShrink: 0,
            }}
          />
          {!isConnected && <span>{status}</span>}
        </div>

        {!isStudent && (
          <button
            type="button"
            aria-label="Wróć do listy tablic"
            title="Wróć do listy tablic"
            onClick={onBackToDashboard}
            style={{
              ...surface,
              pointerEvents: 'auto',
              width: 32,
              height: 32,
              borderRadius: 999,
              outline: 'none',
              color: textMuted,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
              flexShrink: 0,
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        {boardTitle && (
          <div
            title={boardTitle}
            style={{
              ...surface,
              pointerEvents: 'auto',
              height: 32,
              padding: '0 13px',
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              minWidth: 0,
              maxWidth: 'max(0px, min(240px, calc(50vw - 320px)))',
              fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
              fontSize: 12.5,
              fontWeight: 600,
              color: textPrimary,
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {boardTitle}
            </span>
          </div>
        )}
      </div>

      {/* Główny pasek narzędzi */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top))',
          left: '50%',
          transform: 'translate3d(-50%, 0, 0)',
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          pointerEvents: 'none',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
        }}
      >
        <div
          style={{
            ...surface,
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: 5,
            borderRadius: 14,
            maxWidth: 'calc(100vw - 110px)',
            overflowX: 'auto',
            scrollbarWidth: 'none',
          }}
        >
          <button
            type="button"
            aria-label="Cofnij"
            title="Cofnij (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            style={iconBtn(false, !canUndo)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Ponów"
            title="Ponów (Ctrl+Shift+Z)"
            disabled={!canRedo}
            onClick={onRedo}
            style={iconBtn(false, !canRedo)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 14 5-5-5-5" />
              <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
            </svg>
          </button>

          <div style={divider} />

          {/* Pióro */}
          <button
            type="button"
            aria-label="Pióro"
            title="Pióro"
            onClick={() => {
              if (isPen) {
                setOpenPopover((v) => (v === 'stroke' ? null : 'stroke'));
              } else {
                setOpenPopover(null);
                onSelectPen();
              }
            }}
            style={iconBtn(isPen)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
            </svg>
          </button>

          {/* Zakreślacz */}
          <button
            type="button"
            aria-label="Zakreślacz"
            title="Zakreślacz"
            onClick={() => {
              setOpenPopover(null);
              onSelectHighlighter();
            }}
            style={iconBtn(isHighlighter)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 11-6 6v3h9l3-3" />
              <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
            </svg>
          </button>

          {/* Gumka */}
          <button
            type="button"
            aria-label="Gumka"
            title="Gumka"
            onClick={() => {
              onSelectEraser();
              setOpenPopover(null);
            }}
            style={iconBtn(isEraser)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
              <path d="M22 21H7" />
              <path d="m5 11 9 9" />
            </svg>
          </button>

          {/* Lasso */}
          <button
            type="button"
            aria-label="Lasso i edycja kształtów"
            title="Lasso i edycja kształtów"
            onClick={() => {
              onSelectLasso();
              setOpenPopover(null);
            }}
            style={iconBtn(isLasso)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 22a5 5 0 0 1-2-4" />
              <path d="M3.3 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8-4.5 8-10 8a12 12 0 0 1-5-1" />
              <circle cx="5" cy="18" r="2" />
            </svg>
          </button>

          {/* Tekst */}
          <button
            type="button"
            aria-label="Tekst"
            title="Tekst (kliknij tablicę, aby pisać)"
            onClick={() => {
              onToggleTextMode();
              setOpenPopover(null);
            }}
            style={iconBtn(isTextMode)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="4 7 4 4 20 4 20 7" />
              <line x1="9" y1="20" x2="15" y2="20" />
              <line x1="12" y1="4" x2="12" y2="20" />
            </svg>
          </button>

          {/* Kształty i osie współrzędnych */}
          <button
            type="button"
            aria-label="Kształty i osie współrzędnych"
            title="Kształty i osie współrzędnych"
            onClick={() => setOpenPopover((v) => (v === 'shapes' ? null : 'shapes'))}
            style={iconBtn(openPopover === 'shapes')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3 4 7l4 4" />
              <path d="M4 7h16" />
              <circle cx="16.5" cy="16.5" r="4.5" />
            </svg>
          </button>

          {/* Biblioteka wzorów / szablonów */}
          <button
            type="button"
            aria-label="Zapisane wzory i szablony"
            title="Zapisane wzory i szablony"
            onClick={() => setOpenPopover((v) => (v === 'snippets' ? null : 'snippets'))}
            style={iconBtn(openPopover === 'snippets')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
            </svg>
          </button>

          {/* Obraz */}
          <button
            type="button"
            aria-label="Wstaw obraz"
            title="Wstaw obraz (lub wklej Ctrl+V)"
            onClick={() => {
              setOpenPopover(null);
              fileInputRef.current?.click();
            }}
            style={iconBtn(false)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onUploadImageFile(file);
                e.target.value = '';
              }
            }}
          />

          <div style={divider} />

          {/* Prawa sekcja zależna od aktywnego narzędzia */}
          {isLasso ? (
            <button
              type="button"
              aria-label="Wklej"
              title="Wklej ze schowka (Ctrl+V)"
              disabled={!hasClipboard}
              onClick={onPaste}
              style={{
                ...iconBtn(false, !hasClipboard),
                width: 'auto',
                padding: '0 10px',
                gap: 5,
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              </svg>
              <span>Wklej</span>
            </button>
          ) : isHighlighter ? (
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
                      background: active ? activeBg : 'transparent',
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
                        border: isDark
                          ? '1px solid rgba(255,255,255,0.2)'
                          : '1px solid rgba(15,23,42,0.12)',
                        boxShadow: active ? `0 0 0 2px ${surfaceBg}, 0 0 0 3.5px ${c}` : 'none',
                        display: 'block',
                      }}
                    />
                  </button>
                );
              })}

              <div style={divider} />

              {HIGHLIGHTER_WIDTHS.map((w, idx) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onSelectHighlighterWidth(w)}
                  style={iconBtn(highlighterWidth === w)}
                >
                  {idx === 0 ? 'S' : idx === 1 ? 'M' : 'L'}
                </button>
              ))}
            </>
          ) : isEraser ? (
            ERASER_SIZES.map((r, idx) => {
              const active = eraserRadius === r;
              const dot = 7 + idx * 4.5;
              return (
                <button
                  key={r}
                  type="button"
                  aria-label={`Rozmiar gumki ${r}`}
                  onClick={() => onSelectEraserRadius(r)}
                  style={iconBtn(active)}
                >
                  <span
                    style={{
                      width: dot,
                      height: dot,
                      borderRadius: '50%',
                      border: `1.5px solid ${active ? textPrimary : textMuted}`,
                      background: active
                        ? isDark
                          ? 'rgba(255, 255, 255, 0.14)'
                          : 'rgba(15, 23, 42, 0.08)'
                        : 'transparent',
                      display: 'block',
                    }}
                  />
                </button>
              );
            })
          ) : (
            <>
              <button
                type="button"
                aria-label="Ustawienia linii i stabilizacji"
                title="Ustawienia linii i stabilizacji"
                onClick={() => setOpenPopover((v) => (v === 'stroke' ? null : 'stroke'))}
                style={{
                  ...iconBtn(openPopover === 'stroke'),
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

              <div style={divider} />

              {/* 5 edytowalnych slotów kolorów zapamiętywanych per tablica */}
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
                      aria-label={`Kolor ${idx + 1}: ${c} (kliknij ponownie lub przytrzymaj, aby zmienić)`}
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
                        background: active ? activeBg : 'transparent',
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
                          border: isDark
                            ? '1px solid rgba(255,255,255,0.2)'
                            : '1px solid rgba(15,23,42,0.12)',
                          boxShadow: active ? `0 0 0 2px ${surfaceBg}, 0 0 0 3.5px ${c}` : 'none',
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
          )}
        </div>

        {/* Popover 1: Ustawienia pióra + dociąganie kształtów + reset palety */}
        {isPen && openPopover === 'stroke' && (
          <div
            style={{
              ...surface,
              pointerEvents: 'auto',
              marginTop: 10,
              padding: '16px 18px',
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              minWidth: 285,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                  color: textMuted,
                }}
              >
                <span>Grubość</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: textPrimary, fontWeight: 500 }}>
                  {width} px
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {WIDTHS.map((w) => {
                    const active = width === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        aria-label={`Grubość ${w}px`}
                        onClick={() => onSelectWidth(w)}
                        style={{
                          ...iconBtn(active),
                          width: 34,
                          height: 34,
                        }}
                      >
                        <span
                          style={{
                            width: Math.min(w + 2, 13),
                            height: Math.min(w + 2, 13),
                            borderRadius: '50%',
                            background: active ? textPrimary : textMuted,
                            display: 'block',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>

                <CleanSlider
                  value={width}
                  min={1}
                  max={24}
                  step={1}
                  isDark={isDark}
                  ariaLabel="Grubość linii"
                  onChange={onSelectWidth}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              {LINE_STYLES.map((st) => {
                const active = lineStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-label={st.label}
                    onClick={() => onSelectLineStyle(st.id)}
                    style={{
                      ...iconBtn(active),
                      flex: 1,
                      height: 34,
                    }}
                  >
                    <svg width="32" height="6" viewBox="0 0 32 6">
                      <line
                        x1="2"
                        y1="3"
                        x2="30"
                        y2="3"
                        stroke={active ? textPrimary : textMuted}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray={st.dash}
                      />
                    </svg>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                borderTop: `1px solid ${borderCol}`,
                paddingTop: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                  color: textMuted,
                }}
              >
                <span>Stabilizacja</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: textPrimary, fontWeight: 500 }}>
                  {stabilization}%
                </span>
              </div>
              <CleanSlider
                value={stabilization}
                min={0}
                max={100}
                step={5}
                isDark={isDark}
                ariaLabel="Stabilizacja"
                onChange={onSelectStabilization}
              />
            </div>

            {/* Przełącznik automatycznego rozpoznawania kształtów przy przytrzymaniu */}
            <div
              style={{
                borderTop: `1px solid ${borderCol}`,
                paddingTop: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 12,
                color: textPrimary,
              }}
            >
              <span>Dociągaj kształty przy przytrzymaniu</span>
              <button
                type="button"
                onClick={onToggleShapeSnap}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: 'none',
                  background: shapeSnap ? '#2563eb' : activeBg,
                  color: shapeSnap ? '#ffffff' : textMuted,
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {shapeSnap ? 'Wł.' : 'Wył.'}
              </button>
            </div>

            <div
              style={{
                borderTop: `1px solid ${borderCol}`,
                paddingTop: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 11,
                color: textMuted,
              }}
            >
              <span>Kliknij aktywny kolor, aby go zmienić</span>
              <button
                type="button"
                onClick={onResetPalette}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: textPrimary,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '2px 4px',
                }}
              >
                Resetuj kolory
              </button>
            </div>
          </div>
        )}

        {/* Popover 2: Gotowe kształty i osie współrzędnych */}
        {openPopover === 'shapes' && (
          <div
            style={{
              ...surface,
              pointerEvents: 'auto',
              marginTop: 10,
              padding: 10,
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              width: 270,
              color: textPrimary,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, color: textMuted, padding: '2px 8px' }}>
              Styl nowego kształtu
            </div>

            {/* Kolor kształtu */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 8px',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                {palette.map((c) => {
                  const active = color.toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Kolor kształtu ${c}`}
                      onClick={() => onSelectColor(c, true)}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: c,
                        border: isDark
                          ? '1px solid rgba(255,255,255,0.22)'
                          : '1px solid rgba(15,23,42,0.15)',
                        boxShadow: active ? `0 0 0 2px ${surfaceBg}, 0 0 0 3.5px ${c}` : 'none',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  );
                })}
              </div>

              <input
                type="color"
                value={color}
                onChange={(e) => onSelectColor(e.target.value, true)}
                title="Wybierz dowolny kolor kształtu"
                style={{
                  width: 22,
                  height: 22,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            </div>

            {/* Grubość i typ linii kształtu */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '2px 6px 6px',
                gap: 6,
                borderBottom: `1px solid ${borderCol}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {WIDTHS.map((w) => {
                  const active = width === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      title={`Grubość: ${w}px`}
                      onClick={() => onSelectWidth(w)}
                      style={{
                        ...iconBtn(active),
                        width: 28,
                        height: 28,
                      }}
                    >
                      <span
                        style={{
                          width: Math.min(w + 2, 12),
                          height: Math.min(w + 2, 12),
                          borderRadius: '50%',
                          background: active ? textPrimary : textMuted,
                          display: 'block',
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {LINE_STYLES.map((st) => {
                  const active = lineStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      title={st.label}
                      onClick={() => onSelectLineStyle(st.id)}
                      style={{
                        ...iconBtn(active),
                        width: 34,
                        height: 28,
                      }}
                    >
                      <svg width="24" height="6" viewBox="0 0 24 6">
                        <line
                          x1="2"
                          y1="3"
                          x2="22"
                          y2="3"
                          stroke={active ? textPrimary : textMuted}
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeDasharray={st.dash}
                        />
                      </svg>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ fontSize: 11, fontWeight: 600, color: textMuted, padding: '4px 8px 2px' }}>
              Wstaw na środek ekranu
            </div>
            {SHAPE_PRESETS.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => {
                  onInsertShape(sh.id);
                  setOpenPopover(null);
                }}
                style={{
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 9,
                  border: 'none',
                  background: 'transparent',
                  color: 'inherit',
                  textAlign: 'left',
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                {sh.label}
              </button>
            ))}
          </div>
        )}

        {/* Popover 3: Biblioteka wzorów / szablonów (Snippets) */}
        {openPopover === 'snippets' && (
          <div
            style={{
              ...surface,
              pointerEvents: 'auto',
              marginTop: 10,
              padding: 10,
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              width: 270,
              color: textPrimary,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, color: textMuted, padding: '2px 4px' }}>
              Biblioteka wzorów i szablonów
            </div>

            {hasSelection ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = snippetName.trim() || `Wzór #${snippets.length + 1}`;
                  onSaveSnippet(clean);
                  setSnippetName('');
                }}
                style={{ display: 'flex', gap: 6 }}
              >
                <input
                  type="text"
                  placeholder="Nazwa wzoru (np. Delta)..."
                  value={snippetName}
                  onChange={(e) => setSnippetName(e.target.value)}
                  style={{
                    flex: 1,
                    height: 32,
                    padding: '0 10px',
                    borderRadius: 9,
                    border: `1px solid ${borderCol}`,
                    background: isDark ? '#18181b' : '#f8fafc',
                    color: 'inherit',
                    fontSize: 12,
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    height: 32,
                    padding: '0 11px',
                    borderRadius: 9,
                    border: 'none',
                    background: isDark ? '#f4f4f5' : '#0f172a',
                    color: isDark ? '#0f172a' : '#ffffff',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Zapisz
                </button>
              </form>
            ) : (
              <div style={{ fontSize: 11.5, color: textMuted, padding: '2px 4px' }}>
                Zaznacz fragment lassem, aby zapisać go jako gotowy wzór.
              </div>
            )}

            <div style={{ height: 1, background: borderCol, margin: '2px 0' }} />

            {snippets.length === 0 ? (
              <div style={{ fontSize: 12, color: textMuted, padding: '8px 4px', textAlign: 'center' }}>
                Brak zapisanych szablonów
              </div>
            ) : (
              snippets.map((sn) => (
                <div
                  key={sn.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onInsertSnippet(sn);
                      setOpenPopover(null);
                    }}
                    style={{
                      flex: 1,
                      height: 32,
                      padding: '0 8px',
                      borderRadius: 8,
                      border: 'none',
                      background: 'transparent',
                      color: 'inherit',
                      textAlign: 'left',
                      fontSize: 12.5,
                      cursor: 'pointer',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {sn.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSnippet(sn.id)}
                    title="Usuń szablon"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      border: 'none',
                      background: 'transparent',
                      color: '#ef4444',
                      cursor: 'pointer',
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Kopiowanie linku dla ucznia */}
      {!isStudent && (
        <button
          type="button"
          aria-label="Skopiuj link dla ucznia"
          title={linkCopied ? 'Skopiowano link' : 'Skopiuj link dla ucznia'}
          onClick={onCopyStudentLink}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            ...surface,
            position: 'fixed',
            top: 'max(14px, env(safe-area-inset-top))',
            right: 58,
            zIndex: 10,
            width: 36,
            height: 36,
            borderRadius: 11,
            outline: 'none',
            color: linkCopied ? '#22c55e' : textMuted,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: 0,
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          {linkCopied ? (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          ) : (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          )}
        </button>
      )}

      {/* Przycisk wyczyszczenia tablicy */}
      <button
        type="button"
        aria-label="Wyczyść tablicę"
        title="Wyczyść tablicę"
        onClick={onClearBoard}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          ...surface,
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top))',
          right: 14,
          zIndex: 10,
          width: 36,
          height: 36,
          borderRadius: 11,
          outline: 'none',
          color: textMuted,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          padding: 0,
          touchAction: 'manipulation',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </svg>
      </button>
    </>
  );
}