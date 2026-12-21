export type Point = { x: number; y: number };

export type LineStyle = 'solid' | 'dashed' | 'dotted';

export type BoardTheme = 'light' | 'dark';

export type PaperPattern = 'blank' | 'grid' | 'lined' | 'dots';

export type ShapeMeta =
  | {
      kind: 'line';
      start: Point;
      end: Point;
      sharp?: boolean;
    }
  | {
      kind: 'arrow';
      start: Point;
      end: Point;
      doubleHead?: boolean;
      sharp?: boolean;
    }
  | {
      kind: 'ellipse';
      center: Point;
      rx: number;
      ry: number;
      keepAspectRatio?: boolean;
      sharp?: boolean;
    }
  | {
      kind: 'circle';
      center: Point;
      rx: number;
      ry: number;
      keepAspectRatio?: boolean;
      sharp?: boolean;
    }
  | {
      kind: 'polygon';
      vertices: Point[];
      keepAspectRatio?: boolean;
      sharp?: boolean;
    };

export type Stroke = {
  sid: string;
  points: Point[];
  color: string;
  width: number;
  style?: LineStyle;
  shape?: ShapeMeta;
  bb?: [number, number, number, number];
  highlighter?: boolean;
};

export type Camera = {
  x: number;
  y: number;
  scale: number;
};

export const WORLD_WIDTH = 4000;
export const WORLD_HEIGHT = 3000;
export const MIN_SCALE = 0.25;
export const MAX_SCALE = 4;
export const SEND_INTERVAL_MS = 25;
export const PEN_PALM_MS = 500;
export const PAGE_SIZE = 1000;
export const MAX_DPR = 2;

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(Math.max(v, lo), hi);

export const round1 = (n: number): number => Math.round(n * 10) / 10;

export type BoardPage = {
  id: string;
  title: string;
};

export type TextAlignMode = 'left' | 'center' | 'right' | 'justify';

export type BoardItemKind = 'text' | 'image';

export type BoardItem = {
  id: string;
  room_id: string;
  kind: BoardItemKind;
  x: number;
  y: number;
  width: number;
  height: number;
  // Właściwości tekstu
  content?: string;
  font_family?: string;
  font_size?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  text_align?: TextAlignMode;
  rotation?: number;
  // Właściwości obrazu
  image_url?: string;
};

export const FONT_FAMILIES = [
  { label: 'Inter', value: 'Inter, system-ui, -apple-system, sans-serif' },
  { label: 'Georgia', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Mono', value: '"JetBrains Mono", "Fira Code", monospace' },
  { label: 'Caveat', value: '"Comic Sans MS", "Chalkboard SE", cursive' },
];