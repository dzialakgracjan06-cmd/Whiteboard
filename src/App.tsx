import { useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  MAX_DPR,
  WORLD_HEIGHT,
  newId,
  type BoardItem,
  type BoardPage,
  type BoardTheme,
  type LineStyle,
  type PaperPattern,
  type Point,
  type Stroke,
} from './types';
import { supabase } from './lib/supabase';
import { renderScene, type EraserCursor } from './board/render';
import {
  cloneStroke,
  extractShapeVertices,
  type SnapGuide,
} from './board/selection';
import { buildShapeStrokes, type ShapePresetId } from './board/shapePresets';
import { useBoardItems } from './board/useBoardItems';
import { useBoardSync, type LiveStrokeMap } from './board/useBoardSync';
import {
  getCombinedSelectionBBox,
  usePointerInput,
  type ActiveTool,
} from './board/usePointerInput';
import { BoardItemsLayer } from './ui/BoardItemsLayer';
import { BoardsDashboard, type BoardRecord } from './ui/BoardsDashboard';
import { PagesNavigator } from './ui/PagesNavigator';
import { RadialMenu } from './ui/RadialMenu';
import { Toolbar, type SavedSnippet } from './ui/Toolbar';

const DEFAULT_PAGES: BoardPage[] = [{ id: 'p1', title: 'Strona 1' }];

const DEFAULT_PALETTE_LIGHT = ['#18181b', '#ef4444', '#2563eb', '#16a34a', '#f59e0b'];
const DEFAULT_PALETTE_DARK = ['#f4f4f5', '#f87171', '#60a5fa', '#4ade80', '#fbbf24'];

function getDefaultPalette(theme: BoardTheme): string[] {
  return theme === 'dark' ? [...DEFAULT_PALETTE_DARK] : [...DEFAULT_PALETTE_LIGHT];
}

function loadBoardPalette(roomId: string, theme: BoardTheme): string[] {
  try {
    const raw = localStorage.getItem(`wb_palette_${roomId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 5) return parsed;
    }
  } catch {
    /* nic */
  }
  return getDefaultPalette(theme);
}

const DEBUG = new URLSearchParams(window.location.search).has('debug');

function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  return {
    roomId: params.get('room'),
    isStudent: params.get('role') === 'student',
  };
}

export default function App() {
  const [urlState, setUrlState] = useState(readUrlState);
  const [boardMeta, setBoardMeta] = useState<{
    title: string;
    theme: BoardTheme;
    paper: PaperPattern;
    pages: BoardPage[];
  }>({ title: '', theme: 'light', paper: 'grid', pages: DEFAULT_PAGES });
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    const onPopState = () => setUrlState(readUrlState());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!urlState.roomId) {
      setBoardMeta({ title: '', theme: 'light', paper: 'grid', pages: DEFAULT_PAGES });
      return;
    }
    supabase
      .from('boards')
      .select('title, student_name, theme, paper, pages')
      .eq('id', urlState.roomId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const parsedPages =
            Array.isArray(data.pages) && data.pages.length > 0
              ? (data.pages as BoardPage[])
              : DEFAULT_PAGES;
          setBoardMeta({
            title: data.student_name ? `${data.student_name} — ${data.title}` : data.title,
            theme: (data.theme as BoardTheme) ?? 'light',
            paper: (data.paper as PaperPattern) ?? 'grid',
            pages: parsedPages,
          });
        }
      });
  }, [urlState.roomId]);

  const handleOpenBoard = (board: BoardRecord) => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', board.id);
    url.searchParams.delete('role');
    window.history.pushState({}, '', url.toString());
    const maybePages = (board as BoardRecord & { pages?: BoardPage[] }).pages;
    setBoardMeta({
      title: board.student_name ? `${board.student_name} — ${board.title}` : board.title,
      theme: board.theme ?? 'light',
      paper: board.paper ?? 'grid',
      pages: Array.isArray(maybePages) && maybePages.length > 0 ? maybePages : DEFAULT_PAGES,
    });
    setUrlState({ roomId: board.id, isStudent: false });
  };

  const handleBackToDashboard = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    url.searchParams.delete('role');
    window.history.pushState({}, '', url.toString());
    setUrlState({ roomId: null, isStudent: false });
  };

  if (!urlState.roomId) {
    return <BoardsDashboard onOpenBoard={handleOpenBoard} />;
  }

  return (
    <BoardWorkspace
      roomId={urlState.roomId}
      isStudent={urlState.isStudent}
      boardTitle={boardMeta.title}
      boardTheme={boardMeta.theme}
      boardPaper={boardMeta.paper}
      initialPages={boardMeta.pages}
      linkCopied={linkCopied}
      onCopyStudentLink={() => {
        const url = new URL(window.location.href);
        url.searchParams.set('room', urlState.roomId!);
        url.searchParams.set('role', 'student');
        navigator.clipboard.writeText(url.toString());
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 1800);
      }}
      onBackToDashboard={handleBackToDashboard}
    />
  );
}

type BoardWorkspaceProps = {
  roomId: string;
  isStudent: boolean;
  boardTitle: string;
  boardTheme: BoardTheme;
  boardPaper: PaperPattern;
  initialPages: BoardPage[];
  linkCopied: boolean;
  onCopyStudentLink: () => void;
  onBackToDashboard: () => void;
};

function buildEraserCursor(radius: number, scale: number, isDark: boolean): string {
  const px = Math.max(10, Math.min(96, Math.round(radius * 2 * scale)));
  const r = px / 2 - 1.5;
  const half = px / 2;
  const stroke = isDark ? '%23f4f4f5' : '%2318181b';
  const fill = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.06)';
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${px}' height='${px}' viewBox='0 0 ${px} ${px}'%3E%3Ccircle cx='${half}' cy='${half}' r='${r}' fill='${fill}' stroke='${stroke}' stroke-width='1.5'/%3E%3C/svg%3E") ${half} ${half}, crosshair`;
}

function BoardWorkspace({
  roomId,
  isStudent,
  boardTitle,
  boardTheme,
  boardPaper,
  initialPages,
  linkCopied,
  onCopyStudentLink,
  onBackToDashboard,
}: BoardWorkspaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldLayerRef = useRef<HTMLDivElement | null>(null);

  const [palette, setPalette] = useState<string[]>(() => loadBoardPalette(roomId, boardTheme));
  const [activeTool, setActiveTool] = useState<ActiveTool>('pen');
  const [isTextMode, setIsTextMode] = useState(false);
  const [vertexEditMode, setVertexEditMode] = useState(false);
  const [canEditVertices, setCanEditVertices] = useState(false);
  const [color, setColor] = useState<string>(() => loadBoardPalette(roomId, boardTheme)[0]);
  const [width, setWidth] = useState(3);
  const [lineStyle, setLineStyle] = useState<LineStyle>('solid');
  const [stabilization, setStabilization] = useState<number>(() => {
    const saved = localStorage.getItem('wb_stabilization');
    return saved !== null ? Number(saved) : 35;
  });
  const [shapeSnap, setShapeSnap] = useState<boolean>(() => {
    const saved = localStorage.getItem('wb_shape_snap');
    return saved !== null ? saved === 'true' : true;
  });
  const [highlighterColor, setHighlighterColor] = useState('#facc15');
  const [highlighterWidth, setHighlighterWidth] = useState(22);
  const [eraserRadius, setEraserRadius] = useState(16);
  const [snippets, setSnippets] = useState<SavedSnippet[]>(() => {
    try {
      const raw = localStorage.getItem('wb_snippets_v1');
      return raw ? (JSON.parse(raw) as SavedSnippet[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const loaded = loadBoardPalette(roomId, boardTheme);
    setPalette(loaded);
    setColor(loaded[0]);
  }, [roomId, boardTheme]);

  const [pages, setPages] = useState<BoardPage[]>(initialPages);
  const [activePageIndex, setActivePageIndex] = useState(0);

  const pagesRef = useRef<BoardPage[]>(pages);
  pagesRef.current = pages;
  const pageCountRef = useRef<number>(pages.length);
  pageCountRef.current = pages.length;

  useEffect(() => {
    setPages(initialPages);
  }, [initialPages]);

  const themeRef = useRef(boardTheme);
  themeRef.current = boardTheme;
  const paperRef = useRef(boardPaper);
  paperRef.current = boardPaper;

  const cameraRef = useRef({ x: 0, y: 0, scale: 1 });
  const [cameraSnapshot, setCameraSnapshot] = useState({ x: 0, y: 0, scale: 1 });

  const [radialMenuOpen, setRadialMenuOpen] = useState(false);
  const [radialAnchor] = useState<Point>({ x: 512, y: 384 });
  const [toastText, setToastText] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [selectionScreenBar, setSelectionScreenBar] = useState<{ x: number; y: number } | null>(
    null
  );
  const [, setSelectionStyleTick] = useState(0);
  const [hasClipboard, setHasClipboard] = useState(false);
  const clipboardRef = useRef<Stroke[]>([]);
  const pasteCountRef = useRef(0);

  const showToast = (msg: string, ms = 1100) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      toastTimerRef.current = null;
    }, ms);
  };

  const handleSelectStabilization = (val: number) => {
    setStabilization(val);
    localStorage.setItem('wb_stabilization', String(val));
  };

  const handleToggleShapeSnap = () => {
    setShapeSnap((prev) => {
      const next = !prev;
      localStorage.setItem('wb_shape_snap', String(next));
      return next;
    });
  };

  const persistPalette = (next: string[]) => {
    setPalette(next);
    try {
      localStorage.setItem(`wb_palette_${roomId}`, JSON.stringify(next));
    } catch {
      /* nic */
    }
  };

  const handleUpdatePaletteSlot = (index: number, newColor: string) => {
    const oldColor = palette[index];
    persistPalette(palette.map((c, i) => (i === index ? newColor : c)));
    if (oldColor && color.toLowerCase() === oldColor.toLowerCase()) setColor(newColor);
  };

  const handleResetPalette = () => {
    try {
      localStorage.removeItem(`wb_palette_${roomId}`);
    } catch {
      /* nic */
    }
    const defaults = getDefaultPalette(boardTheme);
    setPalette(defaults);
    setColor(defaults[0]);
  };

  const strokesRef = useRef<Stroke[]>([]);
  const knownRef = useRef(new Set<string>());
  const liveRef = useRef<LiveStrokeMap>(new Map());
  const currentRef = useRef<Stroke | null>(null);
  const eraserCursorRef = useRef<EraserCursor | null>(null);
  const lassoPointsRef = useRef<Point[] | null>(null);
  const selectedIdsRef = useRef<Set<string>>(new Set());
  const selectedGroupItemIdsRef = useRef<Set<string>>(new Set());
  const snapGuidesRef = useRef<SnapGuide[]>([]);
  const dprRef = useRef(1);
  const rafRef = useRef<number | null>(null);
  const vertexEditModeRef = useRef(vertexEditMode);
  vertexEditModeRef.current = vertexEditMode;
  const pagesChannelRef = useRef<RealtimeChannel | null>(null);

  const debugElRef = useRef<HTMLPreElement | null>(null);
  const debugLines = useRef<string[]>([]);
  const dbg = (msg: string) => {
    if (!DEBUG) return;
    debugLines.current = [...debugLines.current, msg].slice(-16);
    if (debugElRef.current) debugElRef.current.textContent = debugLines.current.join('\n');
  };

  const {
    items: boardItems,
    selectedItemId,
    editingItemId,
    setSelectedItemId,
    setEditingItemId,
    createTextAt,
    addImageFromBlob,
    updateItem,
    deleteItem,
  } = useBoardItems(roomId, cameraRef, pages.length, (msg) => showToast(msg, 6000));

  const boardItemsRef = useRef<BoardItem[]>(boardItems);
  boardItemsRef.current = boardItems;

  const syncSelectionBar = () => {
    const selectedStrokes = strokesRef.current.filter((s) =>
      selectedIdsRef.current.has(s.sid)
    );
    const box = getCombinedSelectionBBox(
      strokesRef.current,
      selectedIdsRef.current,
      boardItemsRef.current,
      selectedGroupItemIdsRef.current
    );
    if (!box || (selectedStrokes.length === 0 && selectedGroupItemIdsRef.current.size === 0)) {
      setSelectionScreenBar(null);
      setCanEditVertices(false);
      return;
    }

    const singleEditable =
      selectedStrokes.length === 1 &&
      selectedGroupItemIdsRef.current.size === 0 &&
      extractShapeVertices(selectedStrokes[0]).vertices.length > 0;
    setCanEditVertices(singleEditable);

    const cam = cameraRef.current;
    const centerScreenX = ((box.x0 + box.x1) / 2) * cam.scale + cam.x;
    const topScreenY = box.y0 * cam.scale + cam.y;
    setSelectionScreenBar({
      x: Math.min(Math.max(centerScreenX, 240), window.innerWidth - 240),
      y: Math.max(topScreenY - 68, 62),
    });
  };

  const syncActivePageFromCamera = () => {
    const cam = cameraRef.current;
    const viewCenterWorldY = (-cam.y + window.innerHeight * 0.35) / cam.scale;
    const idx = Math.floor(viewCenterWorldY / WORLD_HEIGHT);
    const clamped = Math.max(0, Math.min(pagesRef.current.length - 1, idx));
    setActivePageIndex((prev) => (prev === clamped ? prev : clamped));
  };

  const scheduleRedraw = () => {
    syncActivePageFromCamera();
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!canvasRef.current) return;

        const cam = cameraRef.current;
        if (worldLayerRef.current) {
          worldLayerRef.current.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`;
        }

        setCameraSnapshot((prev) =>
          prev.x === cam.x && prev.y === cam.y && prev.scale === cam.scale
            ? prev
            : { x: cam.x, y: cam.y, scale: cam.scale }
        );

        const selectedStrokes = strokesRef.current.filter((s) =>
          selectedIdsRef.current.has(s.sid)
        );
        const isVertexMode =
          vertexEditModeRef.current &&
          selectedStrokes.length === 1 &&
          selectedGroupItemIdsRef.current.size === 0;
        const vertexHandles = isVertexMode
          ? extractShapeVertices(selectedStrokes[0]).vertices
          : [];
        const resizeBox =
          !isVertexMode &&
          (selectedStrokes.length > 0 || selectedGroupItemIdsRef.current.size > 0)
            ? getCombinedSelectionBBox(
                strokesRef.current,
                selectedIdsRef.current,
                boardItemsRef.current,
                selectedGroupItemIdsRef.current
              )
            : null;

        renderScene({
          canvas: canvasRef.current,
          cam,
          dpr: dprRef.current,
          theme: themeRef.current,
          paper: paperRef.current,
          pageCount: pagesRef.current.length,
          strokes: strokesRef.current,
          liveStrokes: liveRef.current.values(),
          currentStroke: currentRef.current,
          eraserCursor: null,
          lassoPoints: lassoPointsRef.current,
          selectedStrokes,
          vertexHandles,
          snapGuides: snapGuidesRef.current,
          resizeBox,
        });
      });
    }
  };

  useEffect(() => {
    const updateCanvasSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      dprRef.current = dpr;
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      syncSelectionBar();
      scheduleRedraw();
    };
    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, []);

  useEffect(() => {
    scheduleRedraw();
  }, [boardTheme, boardPaper, pages, boardItems]);

  const {
    status,
    canUndo,
    canRedo,
    send,
    saveStrokeToDb,
    pasteNewStrokes,
    commitTransform,
    eraseStrokes,
    undo,
    redo,
    clearBoard,
  } = useBoardSync({
    roomId,
    canvasRef,
    cameraRef,
    dprRef,
    themeRef,
    strokesRef,
    knownRef,
    liveRef,
    scheduleRedraw,
  });

  useEffect(() => {
    const channel = supabase
      .channel(`board-pages:${roomId}`)
      .on('broadcast', { event: 'pages_updated' }, ({ payload }) => {
        const incoming = (payload as { pages?: BoardPage[] }).pages;
        if (Array.isArray(incoming) && incoming.length > 0) {
          setPages(incoming);
        }
      })
      .subscribe();

    pagesChannelRef.current = channel;
    return () => {
      pagesChannelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  const persistPages = async (updatedPages: BoardPage[]) => {
    setPages(updatedPages);
    pagesRef.current = updatedPages;
    scheduleRedraw();
    pagesChannelRef.current?.send({
      type: 'broadcast',
      event: 'pages_updated',
      payload: { pages: updatedPages },
    });
    await supabase
      .from('boards')
      .update({ pages: updatedPages, updated_at: new Date().toISOString() })
      .eq('id', roomId);
  };

  const jumpToPage = (index: number) => {
    const clampedIdx = Math.max(0, Math.min(pagesRef.current.length - 1, index));
    const targetWorldY = clampedIdx * WORLD_HEIGHT;
    const startY = cameraRef.current.y;
    const endY = -targetWorldY * cameraRef.current.scale;
    const startTime = performance.now();
    const duration = 320;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      cameraRef.current.y = startY + (endY - startY) * ease;
      if (worldLayerRef.current) {
        const cam = cameraRef.current;
        worldLayerRef.current.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`;
      }
      setActivePageIndex(clampedIdx);
      syncSelectionBar();
      scheduleRedraw();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const handleAddPage = async () => {
    const nextIdx = pagesRef.current.length;
    const newPage: BoardPage = { id: newId(), title: `Strona ${nextIdx + 1}` };
    const updated = [...pagesRef.current, newPage];
    await persistPages(updated);
    showToast(`Dodano: ${newPage.title}`);
    requestAnimationFrame(() => jumpToPage(nextIdx));
  };

  const handleRenamePage = async (idx: number, rawTitle: string) => {
    const clean = rawTitle.trim();
    if (!clean) return;
    const updated = pagesRef.current.map((p, i) => (i === idx ? { ...p, title: clean } : p));
    await persistPages(updated);
  };

  const handleInsertShape = (preset: ShapePresetId) => {
    const cam = cameraRef.current;
    const centerX = (-cam.x + window.innerWidth / 2) / cam.scale;
    const centerY = (-cam.y + window.innerHeight / 2) / cam.scale;
    const newStrokes = buildShapeStrokes(preset, centerX, centerY, color, width, lineStyle);
    pasteNewStrokes(newStrokes);
    selectedIdsRef.current = new Set(newStrokes.map((s) => s.sid));
    selectedGroupItemIdsRef.current.clear();
    setSelectedItemId(null);
    setEditingItemId(null);
    setActiveTool('lasso');
    setIsTextMode(false);
    setVertexEditMode(false);
    syncSelectionBar();
    scheduleRedraw();
  };

  const handleStyleSelection = (patch: {
    color?: string;
    width?: number;
    style?: LineStyle;
  }) => {
    const selected = strokesRef.current.filter((s) => selectedIdsRef.current.has(s.sid));
    if (selected.length === 0) return;

    const before = selected.map((s) => cloneStroke(s));
    for (const s of selected) {
      if (patch.color !== undefined) s.color = patch.color;
      if (patch.width !== undefined) s.width = patch.width;
      if (patch.style !== undefined) s.style = patch.style;
      s.bb = undefined;
    }
    const after = selected.map((s) => cloneStroke(s));

    commitTransform(before, after);
    setSelectionStyleTick((t) => t + 1);
    scheduleRedraw();
  };

  const handleSaveSnippet = (name: string) => {
    const selected = strokesRef.current.filter((s) => selectedIdsRef.current.has(s.sid));
    if (selected.length === 0) return;

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const s of selected) {
      for (const p of s.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const normalized = selected.map((s) => cloneStroke(s, true, -cx, -cy));
    const next: SavedSnippet[] = [{ id: newId(), name, strokes: normalized }, ...snippets];
    setSnippets(next);
    localStorage.setItem('wb_snippets_v1', JSON.stringify(next));
    showToast(`Zapisano szablon: ${name}`);
  };

  const handleInsertSnippet = (snippet: SavedSnippet) => {
    const cam = cameraRef.current;
    const centerX = (-cam.x + window.innerWidth / 2) / cam.scale;
    const centerY = (-cam.y + window.innerHeight / 2) / cam.scale;
    const placed = snippet.strokes.map((s) => cloneStroke(s, true, centerX, centerY));
    pasteNewStrokes(placed);
    selectedIdsRef.current = new Set(placed.map((s) => s.sid));
    selectedGroupItemIdsRef.current.clear();
    setSelectedItemId(null);
    setEditingItemId(null);
    setActiveTool('lasso');
    setIsTextMode(false);
    setVertexEditMode(false);
    syncSelectionBar();
    scheduleRedraw();
  };

  const handleDeleteSnippet = (id: string) => {
    const next = snippets.filter((s) => s.id !== id);
    setSnippets(next);
    localStorage.setItem('wb_snippets_v1', JSON.stringify(next));
  };

  const handleCopySelection = () => {
    const selected = strokesRef.current.filter((s) => selectedIdsRef.current.has(s.sid));
    if (selected.length === 0) return;
    clipboardRef.current = selected.map((s) => cloneStroke(s));
    pasteCountRef.current = 0;
    setHasClipboard(true);
    showToast(`Skopiowano (${selected.length})`);
  };

  const handlePasteSelection = () => {
    if (clipboardRef.current.length === 0) return;
    pasteCountRef.current += 1;
    const shift = 28 * pasteCountRef.current;
    const pasted = clipboardRef.current.map((s) => cloneStroke(s, true, shift, shift));
    pasteNewStrokes(pasted);
    setSelectedItemId(null);
    setEditingItemId(null);
    setIsTextMode(false);
    setActiveTool('lasso');
    setVertexEditMode(false);
    selectedIdsRef.current = new Set(pasted.map((s) => s.sid));
    selectedGroupItemIdsRef.current.clear();
    syncSelectionBar();
    scheduleRedraw();
  };

  const handleDeleteSelection = () => {
    const hasStrokes = selectedIdsRef.current.size > 0;
    const hasGroupItems = selectedGroupItemIdsRef.current.size > 0;
    if (!hasStrokes && !hasGroupItems) return;

    const sids = Array.from(selectedIdsRef.current);
    const itemIds = Array.from(selectedGroupItemIdsRef.current);

    selectedIdsRef.current.clear();
    selectedGroupItemIdsRef.current.clear();
    snapGuidesRef.current = [];
    setVertexEditMode(false);
    setCanEditVertices(false);
    setSelectionScreenBar(null);

    if (sids.length > 0) eraseStrokes(sids);
    for (const id of itemIds) {
      deleteItem(id);
    }
    scheduleRedraw();
  };

  const handleUndo = () => {
    undo();
    syncSelectionBar();
    setSelectionStyleTick((t) => t + 1);
  };

  const handleRedo = () => {
    redo();
    syncSelectionBar();
    setSelectionStyleTick((t) => t + 1);
  };

  const actionsRef = useRef({
    undo: handleUndo,
    redo: handleRedo,
    copy: handleCopySelection,
    paste: handlePasteSelection,
    del: handleDeleteSelection,
  });
  actionsRef.current = {
    undo: handleUndo,
    redo: handleRedo,
    copy: handleCopySelection,
    paste: handlePasteSelection,
    del: handleDeleteSelection,
  };

  const activeColor = activeTool === 'highlighter' ? highlighterColor : color;
  const activeWidth = activeTool === 'highlighter' ? Math.round(highlighterWidth / 3) : width;

  const pointerHandlers = usePointerInput({
    canvasRef,
    worldLayerRef,
    cameraRef,
    dprRef,
    themeRef,
    pageCountRef,
    strokesRef,
    boardItemsRef,
    knownRef,
    currentRef,
    eraserCursorRef,
    lassoPointsRef,
    selectedIdsRef,
    selectedGroupItemIdsRef,
    snapGuidesRef,
    activeTool,
    color: activeColor,
    width: activeWidth,
    lineStyle,
    stabilization,
    shapeSnap,
    eraserRadius,
    vertexEditMode,
    onCanvasInteract: () => {
      setSelectedItemId(null);
      setEditingItemId(null);
    },
    onSelectionChange: () => {
      setVertexEditMode(false);
      syncSelectionBar();
    },
    onSelectionTransform: syncSelectionBar,
    onUpdateBoardItem: updateItem,
    onCreateTextAt: (wx, wy) => {
      createTextAt(wx, wy, color);
      setIsTextMode(false);
    },
    scheduleRedraw,
    send,
    saveStrokeToDb,
    commitTransform,
    eraseStrokes,
    dbg,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        actionsRef.current.undo();
      } else if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        actionsRef.current.redo();
      } else if (mod && e.key.toLowerCase() === 'c') {
        actionsRef.current.copy();
      } else if (mod && e.key.toLowerCase() === 'v') {
        if (clipboardRef.current.length > 0) {
          e.preventDefault();
          actionsRef.current.paste();
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIdsRef.current.size > 0 || selectedGroupItemIdsRef.current.size > 0) {
          e.preventDefault();
          actionsRef.current.del();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isDark = boardTheme === 'dark';
  const surfaceBg = isDark ? '#2a2b30' : '#ffffff';
  const activeBg = isDark ? '#3a3c42' : '#f1f5f9';
  const textPrimary = isDark ? '#f4f4f5' : '#0f172a';
  const textMuted = isDark ? '#a1a1aa' : '#64748b';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.09)';

  const selectedStrokesList = strokesRef.current.filter((s) => selectedIdsRef.current.has(s.sid));
  const firstSelectedStroke = selectedStrokesList[0] ?? null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        background: isDark ? '#1a1b1e' : '#e2e8f0',
      }}
    >
      <Toolbar
        status={status}
        boardTitle={boardTitle}
        boardTheme={boardTheme}
        isStudent={isStudent}
        linkCopied={linkCopied}
        activeTool={activeTool}
        isTextMode={isTextMode}
        color={color}
        palette={palette}
        width={width}
        lineStyle={lineStyle}
        stabilization={stabilization}
        shapeSnap={shapeSnap}
        highlighterColor={highlighterColor}
        highlighterWidth={highlighterWidth}
        eraserRadius={eraserRadius}
        canUndo={canUndo}
        canRedo={canRedo}
        hasSelection={selectionScreenBar !== null}
        hasClipboard={hasClipboard}
        snippets={snippets}
        onBackToDashboard={onBackToDashboard}
        onCopyStudentLink={onCopyStudentLink}
        onSelectPen={() => {
          setIsTextMode(false);
          setSelectedItemId(null);
          setEditingItemId(null);
          setActiveTool('pen');
        }}
        onSelectHighlighter={() => {
          setIsTextMode(false);
          setSelectedItemId(null);
          setEditingItemId(null);
          setActiveTool('highlighter');
        }}
        onSelectEraser={() => {
          setIsTextMode(false);
          setSelectedItemId(null);
          setEditingItemId(null);
          setActiveTool('eraser');
        }}
        onSelectLasso={() => {
          setIsTextMode(false);
          setSelectedItemId(null);
          setEditingItemId(null);
          setActiveTool('lasso');
        }}
        onToggleTextMode={() => {
          setIsTextMode((prev) => {
            const next = !prev;
            if (next) {
              selectedIdsRef.current.clear();
              selectedGroupItemIdsRef.current.clear();
              setSelectionScreenBar(null);
              scheduleRedraw();
            }
            return next;
          });
        }}
        onInsertShape={handleInsertShape}
        onSaveSnippet={handleSaveSnippet}
        onInsertSnippet={handleInsertSnippet}
        onDeleteSnippet={handleDeleteSnippet}
        onUploadImageFile={(file) => {
          setIsTextMode(false);
          addImageFromBlob(file);
        }}
        onSelectColor={(c, keepTool) => {
          setIsTextMode(false);
          setSelectedItemId(null);
          setEditingItemId(null);
          if (!keepTool) setActiveTool('pen');
          setColor(c);
        }}
        onUpdatePaletteSlot={handleUpdatePaletteSlot}
        onResetPalette={handleResetPalette}
        onSelectWidth={setWidth}
        onSelectLineStyle={setLineStyle}
        onSelectStabilization={handleSelectStabilization}
        onToggleShapeSnap={handleToggleShapeSnap}
        onSelectHighlighterColor={setHighlighterColor}
        onSelectHighlighterWidth={setHighlighterWidth}
        onSelectEraserRadius={setEraserRadius}
        onPaste={handlePasteSelection}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClearBoard={clearBoard}
      />

      {/* Nawigacja po stronach: prawy dolny róg */}
      <PagesNavigator
        pages={pages}
        activePageIndex={activePageIndex}
        theme={boardTheme}
        readOnly={isStudent}
        onJumpToPage={jumpToPage}
        onAddPageBottom={handleAddPage}
        onRenamePage={handleRenamePage}
      />

      {/* Pasek akcji zaznaczenia lassem */}
      {selectionScreenBar && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            left: selectionScreenBar.x,
            top: selectionScreenBar.y,
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 9px',
            borderRadius: 12,
            background: surfaceBg,
            color: textPrimary,
            border: `1px solid ${borderCol}`,
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.16)',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
            fontSize: 12,
            zIndex: 20,
            whiteSpace: 'nowrap',
            maxWidth: 'calc(100vw - 24px)',
            overflowX: 'auto',
          }}
        >
          {firstSelectedStroke && (
            <>
              {/* Kolor zaznaczonej kreski / figury */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {palette.map((c) => {
                  const active = firstSelectedStroke.color.toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleStyleSelection({ color: c })}
                      title="Zmień kolor zaznaczenia"
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: c,
                        border: isDark
                          ? '1px solid rgba(255,255,255,0.2)'
                          : '1px solid rgba(15,23,42,0.15)',
                        boxShadow: active ? `0 0 0 2px ${surfaceBg}, 0 0 0 3.5px ${c}` : 'none',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  );
                })}
                <input
                  type="color"
                  value={firstSelectedStroke.color}
                  onChange={(e) => handleStyleSelection({ color: e.target.value })}
                  title="Wybierz dowolny kolor"
                  style={{
                    width: 20,
                    height: 20,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              </div>

              <div style={{ width: 1, height: 18, background: borderCol }} />

              {/* Grubość zaznaczonej kreski / figury */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {[2, 4, 8].map((w) => {
                  const active = firstSelectedStroke.width === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => handleStyleSelection({ width: w })}
                      title={`Grubość: ${w}px`}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 6,
                        border: 'none',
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
                          width: Math.min(w + 2, 11),
                          height: Math.min(w + 2, 11),
                          borderRadius: '50%',
                          background: active ? textPrimary : textMuted,
                          display: 'block',
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              <div style={{ width: 1, height: 18, background: borderCol }} />

              {/* Typ linii zaznaczonej kreski / figury */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {(
                  [
                    { id: 'solid', label: 'Ciągła', dash: undefined },
                    { id: 'dashed', label: 'Przerywana', dash: '4 3' },
                    { id: 'dotted', label: 'Kropkowana', dash: '1.5 3.5' },
                  ] as const
                ).map((st) => {
                  const active = (firstSelectedStroke.style ?? 'solid') === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleStyleSelection({ style: st.id })}
                      title={st.label}
                      style={{
                        width: 28,
                        height: 24,
                        borderRadius: 6,
                        border: 'none',
                        background: active ? activeBg : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <svg width="20" height="6" viewBox="0 0 20 6">
                        <line
                          x1="2"
                          y1="3"
                          x2="18"
                          y2="3"
                          stroke={active ? textPrimary : textMuted}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeDasharray={st.dash}
                        />
                      </svg>
                    </button>
                  );
                })}
              </div>

              <div style={{ width: 1, height: 18, background: borderCol }} />
            </>
          )}

          {canEditVertices && (
            <button
              type="button"
              onClick={() => {
                setVertexEditMode((v) => !v);
                scheduleRedraw();
              }}
              style={{
                padding: '4px 8px',
                borderRadius: 7,
                border: 'none',
                background: vertexEditMode ? '#2563eb' : 'transparent',
                color: vertexEditMode ? '#fff' : textPrimary,
                cursor: 'pointer',
              }}
            >
              Wierzchołki
            </button>
          )}
          <button
            type="button"
            onClick={handleCopySelection}
            style={{
              padding: '4px 8px',
              borderRadius: 7,
              border: 'none',
              background: 'transparent',
              color: textPrimary,
              cursor: 'pointer',
            }}
          >
            Kopiuj
          </button>
          <button
            type="button"
            onClick={handleDeleteSelection}
            style={{
              padding: '4px 8px',
              borderRadius: 7,
              border: 'none',
              background: 'transparent',
              color: '#ef4444',
              cursor: 'pointer',
            }}
          >
            Usuń
          </button>
        </div>
      )}

      {/* Warstwa tekstu i obrazów */}
      <BoardItemsLayer
        items={boardItems}
        camera={cameraSnapshot}
        worldLayerRef={worldLayerRef}
        theme={boardTheme}
        pageCount={pages.length}
        isTextToolActive={isTextMode}
        selectedItemId={selectedItemId}
        editingItemId={editingItemId}
        onSelectItem={(id) => {
          setSelectedItemId(id);
          if (id) {
            selectedIdsRef.current.clear();
            selectedGroupItemIdsRef.current.clear();
            setSelectionScreenBar(null);
            scheduleRedraw();
          }
        }}
        onStartEditing={setEditingItemId}
        onCreateTextAt={(wx, wy) => {
          createTextAt(wx, wy, color);
          setIsTextMode(false);
        }}
        onUpdateItem={updateItem}
        onDeleteItem={deleteItem}
      />

      {/* Główny Canvas */}
      <canvas
        ref={canvasRef}
        onContextMenu={(e) => e.preventDefault()}
        {...pointerHandlers}
        style={{
          display: 'block',
          touchAction: 'none',
          cursor: isTextMode
            ? 'text'
            : activeTool === 'eraser'
              ? buildEraserCursor(eraserRadius, cameraSnapshot.scale, boardTheme === 'dark')
              : activeTool === 'lasso'
                ? 'default'
                : 'crosshair',
        }}
      />

      {/* RadialMenu */}
      <RadialMenu
        open={radialMenuOpen}
        theme={boardTheme}
        anchor={radialAnchor}
        color={color}
        palette={palette}
        isEraser={activeTool === 'eraser'}
        canUndo={canUndo}
        canRedo={canRedo}
        onSelectPen={() => {
          setIsTextMode(false);
          setActiveTool('pen');
        }}
        onSelectEraser={() => {
          setIsTextMode(false);
          setActiveTool('eraser');
        }}
        onSelectColor={(c) => {
          setIsTextMode(false);
          setActiveTool('pen');
          setColor(c);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClose={() => setRadialMenuOpen(false)}
      />

      {/* Toast */}
      {toastText && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 16px',
            borderRadius: 999,
            background: 'rgba(15, 23, 42, 0.88)',
            color: '#ffffff',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
            fontSize: 13,
            fontWeight: 500,
            pointerEvents: 'none',
            zIndex: 40,
          }}
        >
          {toastText}
        </div>
      )}

      {DEBUG && (
        <pre
          ref={debugElRef}
          style={{
            position: 'fixed',
            left: 10,
            bottom: 10,
            margin: 0,
            padding: 8,
            background: 'rgba(0,0,0,0.75)',
            color: '#4ade80',
            fontSize: 11,
            borderRadius: 8,
            pointerEvents: 'none',
            zIndex: 50,
          }}
        />
      )}
    </div>
  );
}