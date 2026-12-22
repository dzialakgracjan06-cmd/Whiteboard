import type { LineStyle } from '../../types';
import { CleanSlider } from '../components/CleanSlider';
import type { UiThemeTokens } from '../theme';

const WIDTHS = [2, 4, 8];

const LINE_STYLES: { id: LineStyle; label: string; dash?: string }[] = [
  { id: 'solid', label: 'Ciągła' },
  { id: 'dashed', label: 'Przerywana', dash: '5 3.5' },
  { id: 'dotted', label: 'Kropkowana', dash: '1.5 4' },
];

type StrokePopoverProps = {
  width: number;
  lineStyle: LineStyle;
  stabilization: number;
  shapeSnapEnabled?: boolean;
  onSelectWidth: (w: number) => void;
  onSelectLineStyle: (s: LineStyle) => void;
  onSelectStabilization: (val: number) => void;
  onToggleShapeSnap?: () => void;
  onResetPalette: () => void;
  ui: UiThemeTokens;
};

export function StrokePopover({
  width,
  lineStyle,
  stabilization,
  shapeSnapEnabled = true,
  onSelectWidth,
  onSelectLineStyle,
  onSelectStabilization,
  onToggleShapeSnap,
  onResetPalette,
  ui,
}: StrokePopoverProps) {
  return (
    <div
      style={{
        ...ui.surface,
        pointerEvents: 'auto',
        marginTop: 10,
        padding: '16px 18px',
        borderRadius: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        minWidth: 280,
      }}
    >
      {/* Grubość */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 12,
            color: ui.textMuted,
          }}
        >
          <span>Grubość</span>
          <span
            style={{
              fontVariantNumeric: 'tabular-nums',
              color: ui.textPrimary,
              fontWeight: 500,
            }}
          >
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
                    ...ui.iconBtn(active),
                    width: 34,
                    height: 34,
                  }}
                >
                  <span
                    style={{
                      width: Math.min(w + 2, 13),
                      height: Math.min(w + 2, 13),
                      borderRadius: '50%',
                      background: active ? ui.textPrimary : ui.textMuted,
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
            isDark={ui.isDark}
            ariaLabel="Grubość linii"
            onChange={onSelectWidth}
          />
        </div>
      </div>

      {/* Styl linii */}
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
                ...ui.iconBtn(active),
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
                  stroke={active ? ui.textPrimary : ui.textMuted}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray={st.dash}
                />
              </svg>
            </button>
          );
        })}
      </div>

      {/* Stabilizacja */}
      <div
        style={{
          borderTop: `1px solid ${ui.borderCol}`,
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
            color: ui.textMuted,
          }}
        >
          <span>Stabilizacja</span>
          <span
            style={{
              fontVariantNumeric: 'tabular-nums',
              color: ui.textPrimary,
              fontWeight: 500,
            }}
          >
            {stabilization}%
          </span>
        </div>
        <CleanSlider
          value={stabilization}
          min={0}
          max={100}
          step={5}
          isDark={ui.isDark}
          ariaLabel="Stabilizacja"
          onChange={onSelectStabilization}
        />
      </div>

      {/* Dociąganie kształtów (opcjonalny przełącznik) */}
      {onToggleShapeSnap && (
        <div
          style={{
            borderTop: `1px solid ${ui.borderCol}`,
            paddingTop: 10,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 12,
            color: ui.textMuted,
          }}
        >
          <span>Dociąganie kształtów</span>
          <button
            type="button"
            onClick={onToggleShapeSnap}
            style={{
              ...ui.iconBtn(shapeSnapEnabled),
              width: 'auto',
              height: 26,
              padding: '0 10px',
              fontSize: 11,
              fontWeight: 600,
              border: `1px solid ${ui.borderCol}`,
            }}
          >
            {shapeSnapEnabled ? 'Wł.' : 'Wył.'}
          </button>
        </div>
      )}

      {/* Reset palety */}
      <div
        style={{
          borderTop: `1px solid ${ui.borderCol}`,
          paddingTop: 10,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 11,
          color: ui.textMuted,
        }}
      >
        <span>Kliknij aktywny kolor, aby go zmienić</span>
        <button
          type="button"
          onClick={onResetPalette}
          style={{
            border: 'none',
            background: 'transparent',
            color: ui.textPrimary,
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
  );
}