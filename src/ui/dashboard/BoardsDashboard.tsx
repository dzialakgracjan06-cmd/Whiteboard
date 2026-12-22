import { useEffect, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { newId, type BoardTheme, type PaperPattern, type Point } from '../../types';
import { BoardModal } from './BoardFormModal';
import { BoardThumbnail } from './BoardThumbnail';
import type { BoardRecord, PreviewStroke } from './types';

export type { BoardRecord } from './types';

type BoardsDashboardProps = {
  onOpenBoard: (board: BoardRecord) => void;
};

const dropdownItemStyle: CSSProperties = {
  width: '100%',
  height: 34,
  padding: '0 10px',
  borderRadius: 8,
  border: 'none',
  background: 'transparent',
  color: '#0f172a',
  fontSize: 13,
  fontWeight: 500,
  textAlign: 'left',
  cursor: 'pointer',
};

export function BoardsDashboard({ onOpenBoard }: BoardsDashboardProps) {
  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [previews, setPreviews] = useState<Record<string, PreviewStroke[]>>({});
  const [loading, setLoading] = useState(true);

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [studentName, setStudentName] = useState('');
  const [theme, setTheme] = useState<BoardTheme>('light');
  const [paper, setPaper] = useState<PaperPattern>('grid');
  const [saving, setSaving] = useState(false);

  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadBoardsAndPreviews = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('boards')
      .select('*')
      .order('updated_at', { ascending: false });

    if (!error && data) {
      const list = data as BoardRecord[];
      setBoards(list);

      if (list.length > 0) {
        const ids = list.map((b) => b.id);
        const { data: strokeRows } = await supabase
          .from('strokes')
          .select('room_id, points, color, width')
          .in('room_id', ids)
          .order('id', { ascending: true })
          .limit(2400);

        if (strokeRows) {
          const grouped: Record<string, PreviewStroke[]> = {};
          for (const row of strokeRows) {
            const rid = row.room_id as string;
            if (!grouped[rid]) grouped[rid] = [];
            if (grouped[rid].length < 160 && Array.isArray(row.points) && row.points.length > 0) {
              const pts = row.points as Point[];
              const step = pts.length > 24 ? Math.ceil(pts.length / 24) : 1;
              const sampled =
                step === 1
                  ? pts
                  : pts.filter((_, idx) => idx % step === 0 || idx === pts.length - 1);
              grouped[rid].push({
                points: sampled,
                color: row.color || '#18181b',
                width: row.width || 3,
              });
            }
          }
          setPreviews(grouped);
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadBoardsAndPreviews();
  }, []);

  const openCreateModal = () => {
    setEditingBoardId(null);
    setTitle('');
    setStudentName('');
    setTheme('light');
    setPaper('grid');
    setModalMode('create');
  };

  const openEditModal = (e: MouseEvent, b: BoardRecord) => {
    e.stopPropagation();
    setMenuOpenId(null);
    setEditingBoardId(b.id);
    setTitle(b.title);
    setStudentName(b.student_name || '');
    setTheme(b.theme ?? 'light');
    setPaper(b.paper ?? 'grid');
    setModalMode('edit');
  };

  const handleSaveModal = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || 'Nowa tablica';
    const cleanStudent = studentName.trim();
    setSaving(true);

    if (modalMode === 'create') {
      const id = newId();
      const newBoard: BoardRecord = {
        id,
        title: cleanTitle,
        student_name: cleanStudent,
        theme,
        paper,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase.from('boards').insert({
        id,
        title: cleanTitle,
        student_name: cleanStudent,
        theme,
        paper,
      });
      setSaving(false);
      if (!error) {
        setModalMode(null);
        onOpenBoard(newBoard);
      } else {
        alert(`Błąd tworzenia tablicy: ${error.message}`);
      }
    } else if (modalMode === 'edit' && editingBoardId) {
      const { error } = await supabase
        .from('boards')
        .update({
          title: cleanTitle,
          student_name: cleanStudent,
          theme,
          paper,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingBoardId);
      setSaving(false);
      if (!error) {
        setBoards((prev) =>
          prev.map((b) =>
            b.id === editingBoardId
              ? { ...b, title: cleanTitle, student_name: cleanStudent, theme, paper }
              : b
          )
        );
        setModalMode(null);
      } else {
        alert(`Błąd edycji tablicy: ${error.message}`);
      }
    }
  };

  const handleCopyStudentLink = (e: MouseEvent, boardId: string) => {
    e.stopPropagation();
    setMenuOpenId(null);
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(
      boardId
    )}&role=student`;
    navigator.clipboard.writeText(url);
    setCopiedId(boardId);
    setTimeout(() => setCopiedId((prev) => (prev === boardId ? null : prev)), 1800);
  };

  const handleDeleteBoard = async (e: MouseEvent, board: BoardRecord) => {
    e.stopPropagation();
    setMenuOpenId(null);
    if (!window.confirm(`Usunąć tablicę „${board.title}” wraz ze wszystkimi notatkami?`)) return;
    await supabase.from('strokes').delete().eq('room_id', board.id);
    await supabase.from('boards').delete().eq('id', board.id);
    setBoards((prev) => prev.filter((b) => b.id !== board.id));
  };

  return (
    <div
      onClick={() => setMenuOpenId(null)}
      style={{
        minHeight: '100dvh',
        background: '#f5f6f8',
        color: '#0f172a',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", sans-serif',
        padding: 'clamp(18px, 3.5vw, 44px) clamp(14px, 4vw, 28px) clamp(48px, 8vh, 80px)',
        boxSizing: 'border-box',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      <div style={{ maxWidth: 1020, margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 28,
          }}
        >
          <div>
            <h1
              style={{
                fontSize: 'clamp(22px, 3vw, 28px)',
                fontWeight: 700,
                margin: 0,
                letterSpacing: '-0.025em',
              }}
            >
              Moje tablice
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: '#64748b' }}>
              {boards.length === 0
                ? 'Utwórz pierwszą tablicę dla ucznia'
                : `Zapisane tablice: ${boards.length}`}
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 210px), 1fr))',
            gap: 'clamp(16px, 2.5vw, 28px) clamp(12px, 2vw, 20px)',
          }}
        >
          <div
            onClick={openCreateModal}
            style={{
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                aspectRatio: '1 / 1',
                borderRadius: 20,
                background: '#ffffff',
                border: '1.5px dashed #cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
                transition: 'transform 0.14s ease, border-color 0.14s ease',
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  background: '#f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#0f172a',
                  fontSize: 28,
                  fontWeight: 400,
                }}
              >
                +
              </div>
            </div>
            <div style={{ marginTop: 10, textAlign: 'center' }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>Nowa tablica</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>Utwórz kartkę</div>
            </div>
          </div>

          {!loading &&
            boards.map((b) => {
              const isDark = b.theme === 'dark';
              const boardStrokes = previews[b.id] ?? [];
              return (
                <div
                  key={b.id}
                  onClick={() => onOpenBoard(b)}
                  style={{
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    position: 'relative',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '1 / 1',
                      borderRadius: 20,
                      overflow: 'hidden',
                      position: 'relative',
                      background: isDark ? '#14171f' : '#ffffff',
                      border: isDark
                        ? '1px solid rgba(255, 255, 255, 0.1)'
                        : '1px solid rgba(15, 23, 42, 0.08)',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
                    }}
                  >
                    <BoardThumbnail
                      strokes={boardStrokes}
                      theme={b.theme ?? 'light'}
                      paper={b.paper ?? 'grid'}
                    />

                    {b.student_name && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 10,
                          left: 10,
                          padding: '3px 8px',
                          borderRadius: 8,
                          fontSize: 11,
                          fontWeight: 600,
                          background: isDark
                            ? 'rgba(255, 255, 255, 0.12)'
                            : 'rgba(241, 245, 249, 0.92)',
                          color: isDark ? '#f8fafc' : '#334155',
                          backdropFilter: 'blur(6px)',
                        }}
                      >
                        {b.student_name}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpenId((prev) => (prev === b.id ? null : b.id));
                      }}
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        border: 'none',
                        background: isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : 'rgba(255, 255, 255, 0.9)',
                        color: isDark ? '#f8fafc' : '#334155',
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                      }}
                    >
                      •••
                    </button>

                    {copiedId === b.id && (
                      <div
                        style={{
                          position: 'absolute',
                          bottom: 10,
                          left: '50%',
                          transform: 'translateX(-50%)',
                          background: '#059669',
                          color: '#ffffff',
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '4px 10px',
                          borderRadius: 999,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Skopiowano link!
                      </div>
                    )}
                  </div>

                  {menuOpenId === b.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        position: 'absolute',
                        top: 40,
                        right: 8,
                        zIndex: 30,
                        width: 176,
                        background: '#ffffff',
                        border: '1px solid rgba(15, 23, 42, 0.1)',
                        borderRadius: 12,
                        boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)',
                        padding: 4,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <button
                        type="button"
                        onClick={(e) => handleCopyStudentLink(e, b.id)}
                        style={dropdownItemStyle}
                      >
                        Kopiuj link dla ucznia
                      </button>
                      <button
                        type="button"
                        onClick={(e) => openEditModal(e, b)}
                        style={dropdownItemStyle}
                      >
                        Ustawienia kartki
                      </button>
                      <div style={{ height: 1, background: '#f1f5f9', margin: '2px 0' }} />
                      <button
                        type="button"
                        onClick={(e) => handleDeleteBoard(e, b)}
                        style={{ ...dropdownItemStyle, color: '#ef4444' }}
                      >
                        Usuń tablicę
                      </button>
                    </div>
                  )}

                  <div style={{ marginTop: 10, textAlign: 'center', padding: '0 4px' }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#0f172a',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {b.title}
                    </div>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                      {new Date(b.updated_at).toLocaleDateString('pl-PL', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {modalMode && (
        <BoardModal
          mode={modalMode}
          title={title}
          studentName={studentName}
          theme={theme}
          paper={paper}
          saving={saving}
          onChangeTitle={setTitle}
          onChangeStudentName={setStudentName}
          onChangeTheme={setTheme}
          onChangePaper={setPaper}
          onSubmit={handleSaveModal}
          onClose={() => setModalMode(null)}
        />
      )}
    </div>
  );
}