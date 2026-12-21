// Jedyne miejsce, które wie, jak kreski są zapisane w Supabase.
// Hook useBoardSync mówi CO zrobić, a ten plik wie JAK.
import { supabase } from '../lib/supabase';
import { PAGE_SIZE, type LineStyle, type ShapeMeta, type Stroke } from '../types';

// Pola kreski wspólne dla bazy i Realtime (bez identyfikatora)
export const strokeFields = (s: Stroke) => ({
  points: s.points,
  color: s.color,
  width: s.width,
  style: s.style ?? 'solid',
  highlighter: Boolean(s.highlighter),
  shape: s.shape ?? null,
});

export async function insertStrokes(roomId: string, strokes: Stroke[]) {
  const rows = strokes.map((s) => ({ room_id: roomId, client_id: s.sid, ...strokeFields(s) }));
  const { error } = await supabase.from('strokes').insert(rows);
  return error;
}

export async function deleteStrokes(roomId: string, sids: string[]) {
  const { error } = await supabase
    .from('strokes')
    .delete()
    .eq('room_id', roomId)
    .in('client_id', sids);
  return error;
}

export async function deleteAllStrokes(roomId: string) {
  const { error } = await supabase.from('strokes').delete().eq('room_id', roomId);
  return error;
}

// Po przesunięciu/skalowaniu zmieniają się tylko punkty i kształt
export async function updateStrokeGeometry(roomId: string, s: Stroke) {
  const { error } = await supabase
    .from('strokes')
    .update({ points: s.points, shape: s.shape ?? null })
    .eq('room_id', roomId)
    .eq('client_id', s.sid);
  return error;
}

// Pobiera całą historię stronami. Zwraca null, gdy w międzyczasie zmieniono tablicę.
export async function fetchStrokes(roomId: string, isCancelled: () => boolean) {
  const strokes: Stroke[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('strokes')
      .select('id, client_id, points, color, width, style, highlighter, shape')
      .eq('room_id', roomId)
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (isCancelled()) return null;
    if (error) return { strokes, error };
    for (const row of data) {
      strokes.push({
        sid: row.client_id ?? `db-${row.id}`,
        points: row.points,
        color: row.color,
        width: row.width,
        style: (row.style as LineStyle) ?? 'solid',
        highlighter: Boolean(row.highlighter),
        shape: (row.shape as ShapeMeta) ?? undefined,
      });
    }
    if (data.length < PAGE_SIZE) return { strokes, error: null };
  }
}

// Próbka kresek do miniatur na liście tablic
export const fetchPreviewStrokes = (roomIds: string[]) =>
  supabase
    .from('strokes')
    .select('room_id, points, color, width')
    .in('room_id', roomIds)
    .order('id', { ascending: true })
    .limit(3000);