import { SHAPE_PRESETS, type ShapePresetId } from '../../board/shapePresets';
import type { LineStyle } from '../../types';
import type { UiThemeTokens } from '../theme';

type ShapesPopoverProps = {
  onInsertShape: (presetId: ShapePresetId) => void;
  onSelectColor?: (c: string) => void;
  onSelectWidth?: (w: number) => void;
  onSelectLineStyle?: (s: LineStyle) => void;
  ui: UiThemeTokens;
};

export function ShapesPopover({ onInsertShape, ui }: ShapesPopoverProps) {
  return (
    <div
      style={{
        ...ui.surface,
        pointerEvents: 'auto',
        marginTop: 10,
        padding: 12,
        borderRadius: 16,
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: 6,
        minWidth: 280,
      }}
    >
      {SHAPE_PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          title={preset.label}
          onClick={() => onInsertShape(preset.id)}
          style={{
            ...ui.iconBtn(false),
            width: '100%',
            height: 36,
            padding: '0 10px',
            justifyContent: 'flex-start',
            fontSize: 11.5,
            fontWeight: 500,
            border: `1px solid ${ui.borderCol}`,
            borderRadius: 10,
          }}
        >
          <span
            style={{
              color: ui.textPrimary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {preset.label}
          </span>
        </button>
      ))}
    </div>
  );
}