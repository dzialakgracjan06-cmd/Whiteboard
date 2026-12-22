import type { UiThemeTokens } from '../theme';

type ToolbarActionsCornerProps = {
  onShareLink?: () => void;
  onClearBoard: () => void;
  ui: UiThemeTokens;
};

export function ToolbarActionsCorner({
  onShareLink,
  onClearBoard,
  ui,
}: ToolbarActionsCornerProps) {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: 'max(14px, env(safe-area-inset-top))',
        right: 14,
        zIndex: 10,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        pointerEvents: 'auto',
      }}
    >
      {onShareLink && (
        <button
          type="button"
          aria-label="Kopiuj link dla ucznia"
          title="Kopiuj link dla ucznia"
          onClick={onShareLink}
          style={{
            ...ui.surface,
            width: 36,
            height: 36,
            borderRadius: 11,
            outline: 'none',
            color: ui.textMuted,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: 0,
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
        </button>
      )}

      <button
        type="button"
        aria-label="Wyczyść tablicę"
        title="Wyczyść tablicę"
        onClick={onClearBoard}
        style={{
          ...ui.surface,
          width: 36,
          height: 36,
          borderRadius: 11,
          outline: 'none',
          color: ui.textMuted,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          padding: 0,
          touchAction: 'manipulation',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </svg>
      </button>
    </div>
  );
}