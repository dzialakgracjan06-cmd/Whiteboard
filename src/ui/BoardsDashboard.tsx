import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { newId, type BoardTheme, type PaperPattern, type Point } from '../types';

export type BoardRecord = {
  id: string;
  title: string;
  student_name: string;
  theme?: BoardTheme;
  paper?: PaperPattern;
  pages?: { id: string; title: string }[];
  created_at: string;
  updated_at: string;
};

type PreviewStroke = {
  points: Point[];
  color: string;
  width: number;
};

type BoardsDashboardProps = {
  onOpenBoard: (board: BoardRecord) => void;
};

const PAPER_LABELS: { id: PaperPattern; label: string }[] = [
  { id: 'grid', label: 'Kratka' },
  { id: 'lined', label: 'Linie' },
  { id: 'dots', label: 'Kropki' },
  { id: 'blank', label: 'Gładka' },
];

const QUICK_TEMPLATES: {
  id: string;
  title: string;
  subtitle: string;
  theme: BoardTheme;
  paper: PaperPattern;
  accent: string;
}[] = [
  {
    id: 'math-grid',
    title: 'Kratka (Jasna)',
    subtitle: 'Matematyka i fizyka',
    theme: 'light',
    paper: 'grid',
    accent: '#2563eb',
  },
  {
    id: 'dark-board',
    title: 'Ciemna tablica',
    subtitle: 'Wygodna wieczorem',
    theme: 'dark',
    paper: 'grid',
    accent: '#6366f1',
  },
  {
    id: 'lined-notes',
    title: 'Kartka w linie',
    subtitle: 'Języki i notatki',
    theme: 'light',
    paper: 'lined',
    accent: '#059669',
  },
  {
    id: 'blank-canvas',
    title: 'Czyste płótno',
    subtitle: 'Szkice i diagramy',
    theme: 'light',
    paper: 'blank',
    accent: '#d97706',
  },
];

export function BoardsDashboard({ onOpenBoard }: BoardsDashboardProps) {
  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [previews, setPreviews] = useState<Record<string, PreviewStroke[]>>({});
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<string>('ALL');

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
          .limit(3000);

        if (strokeRows) {
          const grouped: Record<string, PreviewStroke[]> = {};
          for (const row of strokeRows) {
            const rid = row.room_id as string;
            if (!grouped[rid]) grouped[rid] = [];
            if (grouped[rid].length < 220 && Array.isArray(row.points) && row.points.length > 0) {
              const pts = row.points as Point[];
              const step = pts.length > 80 ? Math.ceil(pts.length / 80) : 1;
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

  const students = useMemo(() => {
    const set = new Set<string>();
    for (const b of boards) {
      const s = b.student_name?.trim();
      if (s) set.add(s);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pl'));
  }, [boards]);

  const filteredBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boards.filter((b) => {
      if (selectedStudent !== 'ALL' && (b.student_name?.trim() || '') !== selectedStudent) {
        return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        (b.student_name && b.student_name.toLowerCase().includes(q))
      );
    });
  }, [boards, searchQuery, selectedStudent]);

  const handleQuickCreate = async (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    const id = newId();
    const defaultTitle = `Lekcja ${new Date().toLocaleDateString('pl-PL', {
      day: 'numeric',
      month: 'short',
    })}`;
    const newBoard: BoardRecord = {
      id,
      title: defaultTitle,
      student_name: selectedStudent !== 'ALL' ? selectedStudent : '',
      theme: tpl.theme,
      paper: tpl.paper,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from('boards').insert({
      id,
      title: newBoard.title,
      student_name: newBoard.student_name,
      theme: tpl.theme,
      paper: tpl.paper,
    });
    if (!error) {
      onOpenBoard(newBoard);
    } else {
      alert(`Błąd tworzenia tablicy: ${error.message}`);
    }
  };

  const openCreateModal = () => {
    setMenuOpenId(null);
    setEditingBoardId(null);
    setTitle('');
    setStudentName(selectedStudent !== 'ALL' ? selectedStudent : '');
    setTheme('light');
    setPaper('grid');
    setModalMode('create');
  };

  const openEditModal = (e: React.MouseEvent, b: BoardRecord) => {
    e.stopPropagation();
    setMenuOpenId(null);
    setEditingBoardId(b.id);
    setTitle(b.title);
    setStudentName(b.student_name || '');
    setTheme(b.theme ?? 'light');
    setPaper(b.paper ?? 'grid');
    setModalMode('edit');
  };

  const handleSaveModal = async (e: React.FormEvent) => {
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

  const handleCopyStudentLink = (e: React.MouseEvent, boardId: string) => {
    e.stopPropagation();
    setMenuOpenId(null);
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(
      boardId
    )}&role=student`;
    navigator.clipboard.writeText(url);
    setCopiedId(boardId);
    setTimeout(() => setCopiedId((prev) => (prev === boardId ? null : prev)), 1800);
  };

  const handleDeleteBoard = async (e: React.MouseEvent, board: BoardRecord) => {
    e.stopPropagation();
    setMenuOpenId(null);
    if (!window.confirm(`Usunąć tablicę „${board.title}” wraz ze wszystkimi notatkami?`)) return;
    await supabase.from('strokes').delete().eq('room_id', board.id);
    await supabase.from('board_items').delete().eq('room_id', board.id);
    await supabase.from('boards').delete().eq('id', board.id);
    setBoards((prev) => prev.filter((b) => b.id !== board.id));
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: 42,
    padding: '0 14px',
    borderRadius: 11,
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#0f172a',
    fontSize: 15,
    outline: 'none',
    boxSizing: 'border-box',
    userSelect: 'text',
    WebkitUserSelect: 'text',
    touchAction: 'auto',
  };

  return (
    <div
      onClick={() => {
        if (menuOpenId) setMenuOpenId(null);
      }}
      style={{
        minHeight: '100vh',
        background: '#f6f7f9',
        color: '#0f172a',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", sans-serif',
        paddingBottom: 72,
        boxSizing: 'border-box',
      }}
    >
      {/* Górny pasek nawigacji */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 25,
          background: 'rgba(246, 247, 249, 0.85)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          borderBottom: '1px solid rgba(15, 23, 42, 0.06)',
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: '0 auto',
            padding: '14px 24px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: '#0f172a',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>
                Tablica Korepetytora
              </div>
              <div style={{ fontSize: 11.5, color: '#64748b' }}>
                {boards.length} {boards.length === 1 ? 'tablica' : 'tablic'} w bazie
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 280px', maxWidth: 460, justifyContent: 'flex-end' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                placeholder="Szukaj tematu lub ucznia..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  height: 36,
                  padding: '0 12px 0 34px',
                  borderRadius: 10,
                  border: '1px solid rgba(15, 23, 42, 0.08)',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: 13,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              style={{
                height: 36,
                padding: '0 14px',
                borderRadius: 10,
                border: 'none',
                background: '#0f172a',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
              <span>Nowa tablica</span>
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1120, margin: '0 auto', padding: '26px 24px 0' }}>
        {/* Sekcja: Szybki start */}
        <section style={{ marginBottom: 32 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: '#64748b',
              marginBottom: 12,
            }}
          >
            Szybki start — utwórz jednym kliknięciem
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: 12,
            }}
          >
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleQuickCreate(tpl)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 14,
                  border: '1px solid rgba(15, 23, 42, 0.07)',
                  background: '#ffffff',
                  textAlign: 'left',
                  cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    background: tpl.theme === 'dark' ? '#14171f' : '#f8fafc',
                    border: '1px solid rgba(15, 23, 42, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: tpl.accent,
                    fontWeight: 700,
                    fontSize: 16,
                    flexShrink: 0,
                  }}
                >
                  +
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>
                    {tpl.title}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 1 }}>
                    {tpl.subtitle}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Pasek filtrów uczniów */}
        <section>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 18,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, letterSpacing: '-0.02em' }}>
              Ostatnie tablice
            </h2>

            {students.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setSelectedStudent('ALL')}
                  style={filterPillStyle(selectedStudent === 'ALL')}
                >
                  Wszyscy ({boards.length})
                </button>
                {students.map((st) => {
                  const count = boards.filter((b) => b.student_name?.trim() === st).length;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSelectedStudent(st)}
                      style={filterPillStyle(selectedStudent === st)}
                    >
                      {st} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {loading ? (
            <div style={{ padding: '48px 0', textAlign: 'center', color: '#64748b', fontSize: 14 }}>
              Wczytywanie tablic...
            </div>
          ) : filteredBoards.length === 0 ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: 18,
                border: '1px dashed #cbd5e1',
                padding: '48px 24px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                {searchQuery || selectedStudent !== 'ALL'
                  ? 'Brak tablic pasujących do filtra'
                  : 'Nie masz jeszcze żadnej tablicy'}
              </div>
              <div style={{ fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 16 }}>
                {searchQuery || selectedStudent !== 'ALL'
                  ? 'Zmień frazę wyszukiwania lub wyczyść filtr ucznia.'
                  : 'Kliknij „Nowa tablica” powyżej, aby rozpocząć lekcję.'}
              </div>
              {(searchQuery || selectedStudent !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedStudent('ALL');
                  }}
                  style={{
                    height: 34,
                    padding: '0 14px',
                    borderRadius: 9,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Pokaż wszystkie
                </button>
              )}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                gap: '24px 20px',
              }}
            >
              {filteredBoards.map((b) => {
                const isDark = b.theme === 'dark';
                const boardStrokes = previews[b.id] ?? [];
                const pagesCount = Array.isArray(b.pages) && b.pages.length > 0 ? b.pages.length : 1;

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
                        aspectRatio: '4 / 3',
                        borderRadius: 16,
                        overflow: 'hidden',
                        position: 'relative',
                        background: isDark ? '#14171f' : '#ffffff',
                        border: isDark
                          ? '1px solid rgba(255, 255, 255, 0.1)'
                          : '1px solid rgba(15, 23, 42, 0.08)',
                        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                      }}
                    >
                      <BoardThumbnail
                        strokes={boardStrokes}
                        theme={b.theme ?? 'light'}
                        paper={b.paper ?? 'grid'}
                      />

                      <div
                        style={{
                          position: 'absolute',
                          top: 10,
                          left: 10,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        {b.student_name && (
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: 7,
                              fontSize: 11,
                              fontWeight: 600,
                              background: isDark
                                ? 'rgba(255, 255, 255, 0.14)'
                                : 'rgba(241, 245, 249, 0.94)',
                              color: isDark ? '#f8fafc' : '#334155',
                              backdropFilter: 'blur(6px)',
                            }}
                          >
                            {b.student_name}
                          </span>
                        )}
                        {pagesCount > 1 && (
                          <span
                            style={{
                              padding: '3px 7px',
                              borderRadius: 7,
                              fontSize: 11,
                              fontWeight: 500,
                              background: isDark
                                ? 'rgba(255, 255, 255, 0.1)'
                                : 'rgba(15, 23, 42, 0.06)',
                              color: isDark ? '#cbd5e1' : '#475569',
                            }}
                          >
                            {pagesCount} str.
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          display: 'flex',
                          gap: 4,
                        }}
                      >
                        <button
                          type="button"
                          title="Kopiuj link dla ucznia"
                          onClick={(e) => handleCopyStudentLink(e, b.id)}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 8,
                            border: 'none',
                            background: isDark
                              ? 'rgba(255, 255, 255, 0.14)'
                              : 'rgba(255, 255, 255, 0.92)',
                            color: isDark ? '#f8fafc' : '#334155',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenId((prev) => (prev === b.id ? null : b.id));
                          }}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 8,
                            border: 'none',
                            background: isDark
                              ? 'rgba(255, 255, 255, 0.14)'
                              : 'rgba(255, 255, 255, 0.92)',
                            color: isDark ? '#f8fafc' : '#334155',
                            fontSize: 13,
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
                      </div>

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
                          Skopiowano link dla ucznia!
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

                    <div style={{ marginTop: 9, padding: '0 2px' }}>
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
                        Edytowano:{' '}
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
          )}
        </section>
      </main>

      {/* Modal tworzenia / edycji tablicy */}
      {modalMode && (
        <div
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setModalMode(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background: 'rgba(15, 23, 42, 0.35)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
            padding: '7vh 16px 20px',
            overflowY: 'auto',
          }}
        >
          <form
            onSubmit={handleSaveModal}
            style={{
              width: '100%',
              maxWidth: 420,
              background: '#ffffff',
              borderRadius: 20,
              padding: 22,
              boxShadow: '0 20px 48px rgba(15, 23, 42, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                {modalMode === 'create' ? 'Nowa tablica' : 'Ustawienia tablicy'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 999,
                  border: 'none',
                  background: '#f1f5f9',
                  color: '#475569',
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>

            <div>
              <label style={fieldLabelStyle}>Nazwa / temat lekcji</label>
              <input
                type="text"
                placeholder="np. Funkcja kwadratowa"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={fieldLabelStyle}>Uczeń (opcjonalnie)</label>
              <input
                type="text"
                placeholder="np. Kasia"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={fieldLabelStyle}>Motyw kartki</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {(
                  [
                    { id: 'light', label: 'Jasny', bg: '#ffffff', fg: '#0f172a' },
                    { id: 'dark', label: 'Ciemny', bg: '#14171f', fg: '#f8fafc' },
                  ] as const
                ).map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      style={{
                        height: 40,
                        borderRadius: 11,
                        border: active ? '2px solid #0f172a' : '1px solid #cbd5e1',
                        background: opt.bg,
                        color: opt.fg,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label style={fieldLabelStyle}>Rodzaj papieru</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {PAPER_LABELS.map((p) => {
                  const active = paper === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPaper(p.id)}
                      style={{
                        height: 38,
                        borderRadius: 10,
                        border: active ? '2px solid #0f172a' : '1px solid #cbd5e1',
                        background: active ? '#f1f5f9' : '#ffffff',
                        color: '#0f172a',
                        fontSize: 13,
                        fontWeight: active ? 600 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              style={{
                marginTop: 4,
                height: 42,
                borderRadius: 11,
                border: 'none',
                background: '#0f172a',
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {saving
                ? 'Zapisywanie...'
                : modalMode === 'create'
                ? 'Utwórz i otwórz'
                : 'Zapisz zmiany'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

const filterPillStyle = (active: boolean): React.CSSProperties => ({
  height: 30,
  padding: '0 12px',
  borderRadius: 999,
  border: active ? '1px solid #0f172a' : '1px solid rgba(15, 23, 42, 0.08)',
  background: active ? '#0f172a' : '#ffffff',
  color: active ? '#ffffff' : '#475569',
  fontSize: 12.5,
  fontWeight: active ? 600 : 500,
  cursor: 'pointer',
});

const fieldLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: '#475569',
  marginBottom: 6,
};

const dropdownItemStyle: React.CSSProperties = {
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

function smoothSvgPath(pts: Point[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x} ${pts[0].y} L${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) return `M${pts[0].x} ${pts[0].y} L${pts[1].x} ${pts[1].y}`;

  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q${pts[i].x} ${pts[i].y} ${midX} ${midY}`;
  }
  const last = pts[pts.length - 1];
  d += ` L${last.x} ${last.y}`;
  return d;
}

function BoardThumbnail({
  strokes,
  theme,
  paper,
}: {
  strokes: PreviewStroke[];
  theme: BoardTheme;
  paper: PaperPattern;
}) {
  const isDark = theme === 'dark';
  const lineCol = isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const s of strokes) {
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }

  const hasStrokes = strokes.length > 0 && Number.isFinite(minX);
  const pad = 64;
  const rawW = hasStrokes ? maxX - minX + pad * 2 : 960;
  const rawH = hasStrokes ? maxY - minY + pad * 2 : 720;
  const targetRatio = 4 / 3;
  let boxW = Math.max(rawW, 960);
  let boxH = Math.max(rawH, 720);

  if (boxW / boxH > targetRatio) {
    boxH = boxW / targetRatio;
  } else {
    boxW = boxH * targetRatio;
  }

  const centerX = hasStrokes ? (minX + maxX) / 2 : 480;
  const centerY = hasStrokes ? (minY + maxY) / 2 : 360;
  const vbX = centerX - boxW / 2;
  const vbY = centerY - boxH / 2;

  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 240 180"
      preserveAspectRatio="xMidYMid slice"
      style={{ display: 'block', pointerEvents: 'none' }}
    >
      {paper === 'grid' && (
        <g stroke={lineCol} strokeWidth="1">
          {[30, 60, 90, 120, 150, 180, 210].map((x) => (
            <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={180} />
          ))}
          {[30, 60, 90, 120, 150].map((y) => (
            <line key={`hy-${y}`} x1={0} y1={y} x2={240} y2={y} />
          ))}
        </g>
      )}
      {paper === 'lined' && (
        <g stroke={lineCol} strokeWidth="1">
          {[30, 56, 82, 108, 134, 160].map((y) => (
            <line key={y} x1={0} y1={y} x2={240} y2={y} />
          ))}
        </g>
      )}
      {paper === 'dots' && (
        <g fill={isDark ? 'rgba(255,255,255,0.16)' : '#cbd5e1'}>
          {[30, 66, 102, 138, 174, 210].map((x) =>
            [30, 60, 90, 120, 150].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />)
          )}
        </g>
      )}

      {hasStrokes && (
        <svg
          x="12"
          y="12"
          width="216"
          height="156"
          viewBox={`${vbX} ${vbY} ${boxW} ${boxH}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {strokes.map((s, idx) => {
            const col = isDark && s.color.toLowerCase() === '#18181b' ? '#f8fafc' : s.color;
            const scaledWidth = Math.max(s.width * 1.35, boxW / 160);
            if (s.points.length === 1) {
              return (
                <circle
                  key={idx}
                  cx={s.points[0].x}
                  cy={s.points[0].y}
                  r={scaledWidth / 2}
                  fill={col}
                />
              );
            }
            return (
              <path
                key={idx}
                d={smoothSvgPath(s.points)}
                fill="none"
                stroke={col}
                strokeWidth={scaledWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </svg>
      )}
    </svg>
  );
}