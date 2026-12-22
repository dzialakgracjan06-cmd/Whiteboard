import type { UiThemeTokens } from '../theme';

type ToolbarStatusCornerProps = {
  status: string;
  boardTitle?: string;
  onBackToDashboard?: () => void;
  ui: UiThemeTokens;
};

export function ToolbarStatusCorner({
  status,
  boardTitle,
  onBackToDashboard,
  ui,
}: ToolbarStatusCornerProps) {
  const isConnected = status === 'Połączono';

  return (
    <div
      title={status}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        ...ui.surface,
        position: 'fixed',
        top: 'max(14px, env(safe-area-inset-top))',
        left: 14,
        zIndex: 10,
        height: 36,
        padding: onBackToDashboard ? '0 12px 0 6px' : isConnected ? '0 11px' : '0 12px',
        borderRadius: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
        fontSize: 12,
        color: ui.textMuted,
        pointerEvents: 'auto',
      }}
    >
      {onBackToDashboard && (
        <button
          type="button"
          onClick={onBackToDashboard}
          title="Powrót do tablic"
          aria-label="Powrót do tablic"
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            border: 'none',
            background: 'transparent',
            color: ui.textPrimary,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: 0,
            touchAction: 'manipulation',
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
      )}

      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: '50%',
          background: isConnected ? '#22c55e' : '#f59e0b',
          flexShrink: 0,
        }}
      />

      {!isConnected ? (
        <span>{status}</span>
      ) : boardTitle ? (
        <span
          style={{
            color: ui.textPrimary,
            fontWeight: 500,
            maxWidth: 160,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {boardTitle}
        </span>
      ) : null}
    </div>
  );
}