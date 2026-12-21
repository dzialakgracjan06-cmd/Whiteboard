// Dostęp do tabeli `board_items` (pola tekstowe i obrazy)
import { supabase } from '../lib/supabase';
import type { BoardItem } from '../types';

export const fetchItems = (roomId: string) =>
  supabase
    .from('board_items')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true });

export const insertItem = (item: BoardItem) => supabase.from('board_items').insert(item);

export const updateItemRow = (id: string, patch: Partial<BoardItem>) =>
  supabase.from('board_items').update(patch).eq('id', id);

export const deleteItemRow = (id: string) => supabase.from('board_items').delete().eq('id', id);

export const deleteAllItems = (roomId: string) =>
  supabase.from('board_items').delete().eq('room_id', roomId);