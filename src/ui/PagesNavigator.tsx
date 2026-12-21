import { useState } from 'react';
import type { BoardPage, BoardTheme } from '../types';

type PagesNavigatorProps = {
  pages: BoardPage[];
  activePageIndex: number;
  theme: BoardTheme;
  readOnly?: boolean;
  onJumpToPage: (index: number) => void;
  onAddPageBottom: () => void;
  onRenamePage: (index: number, newTitle: string) => void;
};

export function PagesNavigator({
  pages,
  activePageIndex,
  theme,
  readOnly = false,
  onJumpToPage,
  onAddPageBottom,
  onRenamePage,
}: PagesNavigatorProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const isDark = theme === 'dark';
  const currentPage = pages[activePageIndex] ?? pages[0];

  const surfaceBg = isDark ? 'rgba(30, 32, 38, 0.92)' : 'rgba(255, 255, 255, 0.94)';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.1)';
  const textCol = isDark ? '#f4f4f5' : '#0f172a';
  const mutedCol = isDark ? '#a1a1aa' : '#64748b';

  const startRename = (idx: number, title: string) => {
    if (readOnly) return;
    setEditingIdx(idx);
    setDraftTitle(title);
  };

  const commitRename = (idx: number) => {
    const clean = draftTitle.trim();
    if (clean) onRenamePage(idx, clean);
    setEditingIdx(null);
  };

  return (
    <>
      {/* Pływająca pigułka nawigacji w prawym dolnym rogu */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          right: 16,
          bottom: 16,
          zIndex: 35,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: surfaceBg,
          border: `1px solid ${borderCol}`,
          borderRadius: 14,
          padding: '6px 8px',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
          backdropFilter: 'blur(10px)',
          color: textCol,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
        }}
      >
        <button
          type="button"
          disabled={activePageIndex <= 0}
          onClick={() => onJumpToPage(Math.max(0, activePageIndex - 1))}
          title="Poprzednia strona"
          style={navIconBtnStyle(textCol, activePageIndex <= 0)}
        >
          ↑
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          style={{
            border: 'none',
            background: 'transparent',
            color: textCol,
            fontSize: 13,
            fontWeight: 600,
            padding: '4px 8px',
            borderRadius: 8,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span style={{ color: mutedCol, fontWeight: 500 }}>
            {activePageIndex + 1}/{pages.length}
          </span>
          <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentPage?.title ?? `Strona ${activePageIndex + 1}`}
          </span>
          <span style={{ fontSize: 10, color: mutedCol }}>▾</span>
        </button>

        <button
          type="button"
          disabled={activePageIndex >= pages.length - 1}
          onClick={() => onJumpToPage(Math.min(pages.length - 1, activePageIndex + 1))}
          title="Następna strona"
          style={navIconBtnStyle(textCol, activePageIndex >= pages.length - 1)}
        >
          ↓
        </button>

        {!readOnly && (
          <>
            <div style={{ width: 1, height: 18, background: borderCol }} />
            <button
              type="button"
              onClick={onAddPageBottom}
              title="Dodaj kolejną stronę na dole"
              style={{
                height: 30,
                padding: '0 10px',
                borderRadius: 9,
                border: 'none',
                background: isDark ? '#3b82f6' : '#0f172a',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              + Strona
            </button>
          </>
        )}
      </div>

      {/* Wysuwany spis rozdziałów / stron (styl GoodNotes) */}
      {drawerOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            right: 16,
            bottom: 68,
            zIndex: 36,
            width: 270,
            maxHeight: '55vh',
            overflowY: 'auto',
            background: surfaceBg,
            border: `1px solid ${borderCol}`,
            borderRadius: 16,
            padding: 10,
            boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
            backdropFilter: 'blur(12px)',
            color: textCol,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '2px 6px 6px',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: mutedCol,
            }}
          >
            <span>Rozdziały / Strony</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              style={{ border: 'none', background: 'transparent', color: mutedCol, cursor: 'pointer' }}
            >
              ✕
            </button>
          </div>

          {pages.map((p, idx) => {
            const isActive = idx === activePageIndex;
            return (
              <div
                key={p.id}
                onClick={() => {
                  if (editingIdx !== idx) {
                    onJumpToPage(idx);
                    setDrawerOpen(false);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  background: isActive
                    ? isDark
                      ? 'rgba(59, 130, 246, 0.22)'
                      : '#eff6ff'
                    : 'transparent',
                  border: isActive
                    ? '1px solid rgba(59, 130, 246, 0.45)'
                    : '1px solid transparent',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: isActive
                        ? '#2563eb'
                        : isDark
                        ? 'rgba(255,255,255,0.08)'
                        : '#f1f5f9',
                      color: isActive ? '#ffffff' : mutedCol,
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </span>

                  {editingIdx === idx ? (
                    <input
                      autoFocus
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onBlur={() => commitRename(idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(idx);
                        if (e.key === 'Escape') setEditingIdx(null);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        width: '100%',
                        fontSize: 13,
                        padding: '2px 6px',
                        borderRadius: 6,
                        border: '1px solid #3b82f6',
                        background: isDark ? '#18181b' : '#ffffff',
                        color: textCol,
                        outline: 'none',
                      }}
                    />
                  ) : (
                    <span
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        startRename(idx, p.title);
                      }}
                      style={{
                        fontSize: 13,
                        fontWeight: isActive ? 600 : 500,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.title}
                    </span>
                  )}
                </div>

                {!readOnly && editingIdx !== idx && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startRename(idx, p.title);
                    }}
                    title="Zmień nazwę rozdziału"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: mutedCol,
                      fontSize: 12,
                      cursor: 'pointer',
                      padding: '2px 4px',
                    }}
                  >
                    ✎
                  </button>
                )}
              </div>
            );
          })}

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                onAddPageBottom();
                setDrawerOpen(false);
              }}
              style={{
                marginTop: 4,
                height: 36,
                borderRadius: 10,
                border: `1px dashed ${borderCol}`,
                background: 'transparent',
                color: textCol,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              + Dodaj nową stronę na dole
            </button>
          )}
        </div>
      )}
    </>
  );
}

function navIconBtnStyle(color: string, disabled: boolean): React.CSSProperties {
  return {
    width: 28,
    height: 28,
    borderRadius: 8,
    border: 'none',
    background: 'transparent',
    color,
    opacity: disabled ? 0.35 : 1,
    fontSize: 14,
    fontWeight: 700,
    cursor: disabled ? 'default' : 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };
}