import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  PAGE_SIZE,
  type BoardTheme,
  type Camera,
  type LineStyle,
  type Point,
  type ShapeMeta,
  type Stroke,
} from '../types';
import { applyCamera } from './camera';
import { paintPathTail } from './render';
import { cloneStroke } from './selection';

export type HistoryEntry =
  | { type: 'add'; strokes: Stroke[] }
  | { type: 'erase'; strokes: Stroke[] }
  | { type: 'transform'; before: Stroke[]; after: Stroke[] };

export type LiveStrokeMap = Map<string, Stroke>;

type UseBoardSyncParams = {
  roomId: string;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  cameraRef: MutableRefObject<Camera>;
  dprRef: MutableRefObject<number>;
  themeRef?: MutableRefObject<BoardTheme>;
  strokesRef: MutableRefObject<Stroke[]>;
  knownRef: MutableRefObject<Set<string>>;
  liveRef: MutableRefObject<LiveStrokeMap>;
  scheduleRedraw: () => void;
};

export function useBoardSync({
  roomId,
  canvasRef,
  cameraRef,
  dprRef,
  themeRef,
  strokesRef,
  knownRef,
  liveRef,
  scheduleRedraw,
}: UseBoardSyncParams) {
  const [status, setStatus] = useState('Łączenie...');
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);

  const touchBoardUpdatedAt = () => {
    supabase
      .from('boards')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', roomId)
      .then(() => {});
  };

  const syncHistoryFlags = () => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  };

  const pushHistory = (entry: HistoryEntry) => {
    undoStackRef.current.push(entry);
    if (undoStackRef.current.length > 100) undoStackRef.current.shift();
    redoStackRef.current = [];
    syncHistoryFlags();
  };

  const send = (event: string, payload: Record<string, unknown>) => {
    const ch = channelRef.current;
    if (ch && ch.state === 'joined') {
      ch.send({ type: 'broadcast', event, payload });
    }
  };

  const insertStrokeDb = (s: Stroke) => {
    supabase
      .from('strokes')
      .insert({
        room_id: roomId,
        client_id: s.sid,
        points: s.points,
        color: s.color,
        width: s.width,
        style: s.style ?? 'solid',
        highlighter: Boolean(s.highlighter),
        shape: s.shape ?? null,
      })
      .then(({ error }) => {
        if (error) {
          console.error('Błąd zapisu kreski:', error);
          setStatus(`Błąd zapisu: ${error.message}`.slice(0, 70));
        } else {
          touchBoardUpdatedAt();
        }
      });
  };

  const insertManyStrokesDb = (list: Stroke[]) => {
    if (list.length === 0) return;
    supabase
      .from('strokes')
      .insert(
        list.map((s) => ({
          room_id: roomId,
          client_id: s.sid,
          points: s.points,
          color: s.color,
          width: s.width,
          style: s.style ?? 'solid',
          highlighter: Boolean(s.highlighter),
          shape: s.shape ?? null,
        }))
      )
      .then(({ error }) => {
        if (error) console.error('Błąd przywracania kresek:', error);
        else touchBoardUpdatedAt();
      });
  };

  const deleteStrokesDb = (sids: string[]) => {
    if (sids.length === 0) return;
    supabase
      .from('strokes')
      .delete()
      .eq('room_id', roomId)
      .in('client_id', sids)
      .then(({ error }) => {
        if (error) console.error('Błąd usuwania kresek:', error);
        else touchBoardUpdatedAt();
      });
  };

  const updateTransformedDb = (list: Stroke[]) => {
    for (const s of list) {
      supabase
        .from('strokes')
        .update({ points: s.points, shape: s.shape ?? null })
        .eq('room_id', roomId)
        .eq('client_id', s.sid)
        .then(({ error }) => {
          if (error) console.error('Błąd aktualizacji kształtu:', error);
        });
    }
    touchBoardUpdatedAt();
  };

  const saveStrokeToDb = (s: Stroke) => {
    pushHistory({ type: 'add', strokes: [cloneStroke(s)] });
    insertStrokeDb(s);
  };

  const pasteNewStrokes = (list: Stroke[]) => {
    if (list.length === 0) return;
    const copies = list.map((s) => cloneStroke(s));
    for (const s of copies) {
      knownRef.current.add(s.sid);
      strokesRef.current.push(s);
      send('end', {
        sid: s.sid,
        color: s.color,
        width: s.width,
        style: s.style ?? 'solid',
        highlighter: Boolean(s.highlighter),
        shape: s.shape ?? null,
        points: s.points,
      });
    }
    pushHistory({ type: 'add', strokes: copies.map((s) => cloneStroke(s)) });
    scheduleRedraw();
    insertManyStrokesDb(copies);
  };

  const commitTransform = (before: Stroke[], after: Stroke[]) => {
    if (after.length === 0) return;
    pushHistory({
      type: 'transform',
      before: before.map((s) => cloneStroke(s)),
      after: after.map((s) => cloneStroke(s)),
    });
    send('transform', {
      items: after.map((s) => ({ sid: s.sid, points: s.points, shape: s.shape ?? null })),
    });
    updateTransformedDb(after);
  };

  const eraseStrokes = (sids: string[]) => {
    if (sids.length === 0) return;
    const toRemove = new Set(sids);
    const removedStrokes = strokesRef.current.filter((s) => toRemove.has(s.sid));
    if (removedStrokes.length === 0) return;

    strokesRef.current = strokesRef.current.filter((s) => !toRemove.has(s.sid));
    for (const sid of sids) knownRef.current.delete(sid);

    pushHistory({ type: 'erase', strokes: removedStrokes.map((s) => cloneStroke(s)) });
    scheduleRedraw();
    send('erase', { sids });
    deleteStrokesDb(sids);
  };

  const applyTransformLocally = (targetState: Stroke[]) => {
    const byId = new Map(targetState.map((s) => [s.sid, s]));
    for (const s of strokesRef.current) {
      const updated = byId.get(s.sid);
      if (updated) {
        s.points = updated.points.map((pt) => ({ ...pt }));
        s.shape = updated.shape ? { ...updated.shape } : undefined;
        s.bb = undefined;
      }
    }
    scheduleRedraw();
    send('transform', {
      items: targetState.map((s) => ({ sid: s.sid, points: s.points, shape: s.shape ?? null })),
    });
    updateTransformedDb(targetState);
  };

  const addLocalStrokes = (list: Stroke[]) => {
    for (const s of list) {
      if (!knownRef.current.has(s.sid)) {
        knownRef.current.add(s.sid);
        strokesRef.current.push(cloneStroke(s));
      }
      send('end', {
        sid: s.sid,
        color: s.color,
        width: s.width,
        style: s.style ?? 'solid',
        highlighter: Boolean(s.highlighter),
        shape: s.shape ?? null,
        points: s.points,
      });
    }
    scheduleRedraw();
    insertManyStrokesDb(list);
  };

  const removeLocalStrokes = (sids: string[]) => {
    const toRemove = new Set(sids);
    strokesRef.current = strokesRef.current.filter((s) => !toRemove.has(s.sid));
    for (const sid of sids) knownRef.current.delete(sid);
    scheduleRedraw();
    send('erase', { sids });
    deleteStrokesDb(sids);
  };

  const undo = () => {
    const entry = undoStackRef.current.pop();
    if (!entry) return;
    redoStackRef.current.push(entry);
    syncHistoryFlags();

    if (entry.type === 'add') {
      removeLocalStrokes(entry.strokes.map((s) => s.sid));
    } else if (entry.type === 'erase') {
      addLocalStrokes(entry.strokes);
    } else {
      applyTransformLocally(entry.before);
    }
  };

  const redo = () => {
    const entry = redoStackRef.current.pop();
    if (!entry) return;
    undoStackRef.current.push(entry);
    syncHistoryFlags();

    if (entry.type === 'add') {
      addLocalStrokes(entry.strokes);
    } else if (entry.type === 'erase') {
      removeLocalStrokes(entry.strokes.map((s) => s.sid));
    } else {
      applyTransformLocally(entry.after);
    }
  };

  const clearBoard = async () => {
    if (!window.confirm('Wyczyścić tablicę dla wszystkich?')) return;
    strokesRef.current = [];
    knownRef.current.clear();
    liveRef.current.clear();
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryFlags();
    scheduleRedraw();
    send('clear', {});
    const { error } = await supabase.from('strokes').delete().eq('room_id', roomId);
    if (error) console.error('Błąd czyszczenia:', error);
    else touchBoardUpdatedAt();
  };

  useEffect(() => {
    let cancelled = false;
    strokesRef.current = [];
    knownRef.current.clear();
    liveRef.current.clear();
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryFlags();
    setStatus('Łączenie...');
    scheduleRedraw();

    const loadHistory = async () => {
      const fromDb: Stroke[] = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await supabase
          .from('strokes')
          .select('id, client_id, points, color, width, style, highlighter, shape')
          .eq('room_id', roomId)
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1);
        if (cancelled) return;
        if (error) {
          console.error('Błąd pobierania z Supabase:', error);
          setStatus(`Błąd bazy: ${error.message}`.slice(0, 70));
          return;
        }
        for (const row of data) {
          fromDb.push({
            sid: row.client_id ?? `db-${row.id}`,
            points: row.points,
            color: row.color,
            width: row.width,
            style: (row.style as LineStyle) ?? 'solid',
            highlighter: Boolean(row.highlighter),
            shape: (row.shape as ShapeMeta) ?? undefined,
          });
        }
        if (data.length < PAGE_SIZE) break;
      }
      if (cancelled) return;
      const dbIds = new Set(fromDb.map((s) => s.sid));
      const extra = strokesRef.current.filter((s) => !dbIds.has(s.sid));
      strokesRef.current = [...fromDb, ...extra];
      knownRef.current = new Set(strokesRef.current.map((s) => s.sid));
      scheduleRedraw();
    };

    loadHistory();

    const channel = supabase.channel(`board:${roomId}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'seg' }, ({ payload }) => {
        const { sid, color, width, style, highlighter, pts } = payload as {
          sid: string;
          color: string;
          width: number;
          style?: LineStyle;
          highlighter?: boolean;
          pts: Point[];
        };
        const resolvedStyle = style ?? 'solid';
        const isHl = Boolean(highlighter);
        let s = liveRef.current.get(sid);
        if (!s) {
          s = { sid, color, width, style: resolvedStyle, highlighter: isHl, points: [] };
          liveRef.current.set(sid, s);
        }
        const prevLen = s.points.length;
        s.points.push(...(prevLen ? pts.slice(1) : pts));

        if (resolvedStyle === 'solid' && !isHl) {
          const ctx = canvasRef.current?.getContext('2d');
          if (ctx) {
            applyCamera(ctx, cameraRef.current, dprRef.current);
            paintPathTail(ctx, s.points, prevLen, color, width, themeRef?.current ?? 'light', false);
          }
        } else {
          scheduleRedraw();
        }
      })
      .on('broadcast', { event: 'end' }, ({ payload }) => {
        const { sid, color, width, style, highlighter, shape, points } = payload as {
          sid: string;
          color: string;
          width: number;
          style?: LineStyle;
          highlighter?: boolean;
          shape?: ShapeMeta | null;
          points: Point[];
        };
        liveRef.current.delete(sid);
        if (!knownRef.current.has(sid)) {
          knownRef.current.add(sid);
          strokesRef.current.push({
            sid,
            color,
            width,
            style: style ?? 'solid',
            highlighter: Boolean(highlighter),
            shape: shape ?? undefined,
            points,
          });
        }
        scheduleRedraw();
      })
      .on('broadcast', { event: 'transform' }, ({ payload }) => {
        const { items } = payload as {
          items: { sid: string; points: Point[]; shape?: ShapeMeta | null }[];
        };
        const byId = new Map(items.map((it) => [it.sid, it]));
        for (const s of strokesRef.current) {
          const it = byId.get(s.sid);
          if (it) {
            s.points = it.points;
            s.shape = it.shape ?? undefined;
            s.bb = undefined;
          }
        }
        scheduleRedraw();
      })
      .on('broadcast', { event: 'erase' }, ({ payload }) => {
        const { sids } = payload as { sids: string[] };
        const toRemove = new Set(sids);
        strokesRef.current = strokesRef.current.filter((s) => !toRemove.has(s.sid));
        for (const sid of sids) knownRef.current.delete(sid);
        scheduleRedraw();
      })
      .on('broadcast', { event: 'cancel' }, ({ payload }) => {
        liveRef.current.delete((payload as { sid: string }).sid);
        scheduleRedraw();
      })
      .on('broadcast', { event: 'clear' }, () => {
        strokesRef.current = [];
        knownRef.current.clear();
        liveRef.current.clear();
        undoStackRef.current = [];
        redoStackRef.current = [];
        syncHistoryFlags();
        scheduleRedraw();
      });

    const timer = window.setTimeout(() => {
      if (cancelled || channelRef.current !== channel) return;
      channel.subscribe((st) => {
        if (cancelled || channelRef.current !== channel) return;
        if (st === 'SUBSCRIBED') {
          setStatus('Połączono');
        } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
          setStatus('Brak połączenia...');
        }
      });
    }, 50);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      supabase.removeChannel(channel);
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [roomId]);

  return {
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
  };
}