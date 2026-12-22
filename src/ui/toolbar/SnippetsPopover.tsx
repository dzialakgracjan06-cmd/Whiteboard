import { useState } from 'react';
import type { UiThemeTokens } from '../theme';

export type SnippetSummary = {
  id: string;
  name: string;
};

type SnippetsPopoverProps = {
  snippets: SnippetSummary[];
  hasSelection: boolean;
  onSaveSnippet: (name: string) => void;
  onInsertSnippet: (id: string) => void;
  onDeleteSnippet: (id: string) => void;
  ui: UiThemeTokens;
};

export function SnippetsPopover({
  snippets,
  hasSelection,
  onSaveSnippet,
  onInsertSnippet,
  onDeleteSnippet,
  ui,
}: SnippetsPopoverProps) {
  const [name, setName] = useState('');

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSaveSnippet(trimmed);
    setName('');
  };

  return (
    <div
      style={{
        ...ui.surface,
        pointerEvents: 'auto',
        marginTop: 10,
        padding: 12,
        borderRadius: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        minWidth: 260,
        maxHeight: 300,
        overflowY: 'auto',
      }}
    >
      {hasSelection && (
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
            }}
            placeholder="Nazwa szablonu..."
            style={{
              flex: 1,
              height: 30,
              padding: '0 8px',
              borderRadius: 8,
              border: `1px solid ${ui.borderCol}`,
              background: ui.isDark ? '#18181b' : '#f8fafc',
              color: ui.textPrimary,
              fontSize: 12,
              outline: 'none',
            }}
          />
          <button
            type="button"
            onClick={handleSave}
            style={{
              height: 30,
              padding: '0 10px',
              borderRadius: 8,
              border: 'none',
              background: ui.isDark ? '#3b82f6' : '#0f172a',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Zapisz
          </button>
        </div>
      )}

      {snippets.length === 0 ? (
        <div style={{ fontSize: 12, color: ui.textMuted, textAlign: 'center', padding: '8px 0' }}>
          Brak zapisanych szablonów.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {snippets.map((s) => (
            <div
              key={s.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                padding: '6px 8px',
                borderRadius: 9,
                border: `1px solid ${ui.borderCol}`,
              }}
            >
              <button
                type="button"
                onClick={() => onInsertSnippet(s.id)}
                style={{
                  flex: 1,
                  border: 'none',
                  background: 'transparent',
                  color: ui.textPrimary,
                  fontSize: 12,
                  fontWeight: 500,
                  textAlign: 'left',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                {s.name}
              </button>
              <button
                type="button"
                onClick={() => onDeleteSnippet(s.id)}
                aria-label={`Usuń szablon ${s.name}`}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: ui.textMuted,
                  fontSize: 12,
                  cursor: 'pointer',
                  padding: '0 4px',
                }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}