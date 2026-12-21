// Dostęp do tabeli `boards`
import { supabase } from '../lib/supabase';
import type { BoardPage, BoardTheme, PaperPattern } from '../types';

export type BoardSettings = {
  title: string;
  student_name: string;
  theme: BoardTheme;
  paper: PaperPattern;
};

const now = () => new Date().toISOString();

// Wszystkie tablice, ostatnio zmieniane na początku
export const fetchBoards = () =>
  supabase.from('boards').select('*').order('updated_at', { ascending: false });

export const fetchBoardMeta = (id: string) =>
  supabase
    .from('boards')
    .select('title, student_name, theme, paper, pages')
    .eq('id', id)
    .maybeSingle();

export const insertBoard = (id: string, settings: BoardSettings) =>
  supabase.from('boards').insert({ id, ...settings });

export const updateBoard = (id: string, patch: Partial<BoardSettings> & { pages?: BoardPage[] }) =>
  supabase.from('boards').update({ ...patch, updated_at: now() }).eq('id', id);

// Sama data ostatniej zmiany. `await` jest potrzebne: bez niego Supabase nie wyśle zapytania.
export const touchBoard = async (id: string) => {
  await updateBoard(id, {});
};

export const deleteBoardRow = (id: string) => supabase.from('boards').delete().eq('id', id);