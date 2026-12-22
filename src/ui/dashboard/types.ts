import type { BoardTheme, PaperPattern, Point } from '../../types';

export type BoardRecord = {
  id: string;
  title: string;
  student_name: string;
  theme?: BoardTheme;
  paper?: PaperPattern;
  created_at: string;
  updated_at: string;
};

export type PreviewStroke = {
  points: Point[];
  color: string;
  width: number;
};

export const PAPER_LABELS: { id: PaperPattern; label: string }[] = [
  { id: 'grid', label: 'Kratka' },
  { id: 'lined', label: 'Linie' },
  { id: 'dots', label: 'Kropki' },
  { id: 'blank', label: 'Gładka' },
];