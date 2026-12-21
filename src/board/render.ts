import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type BoardTheme,
  type Camera,
  type LineStyle,
  type PaperPattern,
  type Point,
  type Stroke,
} from '../types';
import { applyCamera } from './camera';
import {
  getBBoxHandles,
  getRotateHandlePos,
  type BBox,
  type SnapGuide,
} from './selection';

function tracePolylinePath(ctx: CanvasRenderingContext2D, pts: Point[]) {
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
}

function traceSmoothPath(ctx: CanvasRenderingContext2D, pts: Point[]) {
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }

  const firstMidX = (pts[0].x + pts[1].x) / 2;
  const firstMidY = (pts[0].y + pts[1].y) / 2;
  ctx.lineTo(firstMidX, firstMidY);

  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }

  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

export function resolveStrokeColor(color: string, theme: BoardTheme = 'light'): string {
  if (theme !== 'dark') return color;
  const c = color.trim().toLowerCase();
  if (c === '#18181b' || c === '#0f172a' || c === '#1e293b' || c === '#000000' || c === '#000') {
    return '#f4f4f5';
  }
  return color;
}

function isSharpStroke(s: Stroke): boolean {
  if (!s.shape) return false;
  if (typeof s.shape.sharp === 'boolean') return s.shape.sharp;
  return s.shape.kind === 'line' || s.shape.kind === 'arrow' || s.shape.kind === 'polygon';
}

export function paintPath(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  color: string,
  width: number,
  style: LineStyle = 'solid',
  theme: BoardTheme = 'light',
  highlighter = false,
  sharp = false
) {
  if (pts.length < 2) return;
  const drawColor = resolveStrokeColor(color, theme);
  ctx.save();
  ctx.globalAlpha = highlighter ? 0.32 : 1;
  ctx.beginPath();
  ctx.strokeStyle = drawColor;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = sharp ? 'miter' : 'round';
  ctx.miterLimit = 4;

  if (style === 'dashed') {
    ctx.setLineDash([width * 3, width * 2.2]);
  } else if (style === 'dotted') {
    ctx.setLineDash([0.1, width * 2.2]);
  } else {
    ctx.setLineDash([]);
  }

  if (sharp) {
    tracePolylinePath(ctx, pts);
  } else {
    traceSmoothPath(ctx, pts);
  }
  ctx.stroke();
  ctx.restore();
}

export function paintPathTail(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  fromIndex: number,
  color: string,
  width: number,
  theme: BoardTheme = 'light',
  highlighter = false,
  alpha: number = 1
) {
  if (pts.length < 2) return;

  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = resolveStrokeColor(color, theme);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.globalAlpha = highlighter ? 0.32 : alpha;

  if (pts.length <= 3 || fromIndex <= 2) {
    traceSmoothPath(ctx, pts);
  } else {
    const start = Math.max(0, fromIndex - 2);
    const slice = pts.slice(start);
    const m0x = (slice[0].x + slice[1].x) / 2;
    const m0y = (slice[0].y + slice[1].y) / 2;
    ctx.moveTo(m0x, m0y);

    for (let i = 1; i < slice.length - 1; i++) {
      const mx = (slice[i].x + slice[i + 1].x) / 2;
      const my = (slice[i].y + slice[i + 1].y) / 2;
      ctx.quadraticCurveTo(slice[i].x, slice[i].y, mx, my);
    }

    const last = slice[slice.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  ctx.stroke();
  ctx.restore();
}

export function bboxOf(s: Stroke): [number, number, number, number] {
  if (!s.bb) {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const p of s.points) {
      if (p.x < x0) x0 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.x > x1) x1 = p.x;
      if (p.y > y1) y1 = p.y;
    }
    const r = s.width / 2;
    s.bb = [x0 - r, y0 - r, x1 + r, y1 + r];
  }
  return s.bb;
}

export type EraserCursor = {
  x: number;
  y: number;
  radius: number;
};

export type RenderSceneParams = {
  canvas: HTMLCanvasElement;
  cam: Camera;
  dpr: number;
  theme?: BoardTheme;
  paper?: PaperPattern;
  pageCount?: number;
  strokes: Stroke[];
  liveStrokes: Iterable<Stroke>;
  currentStroke: Stroke | null;
  eraserCursor?: EraserCursor | null;
  lassoPoints?: Point[] | null;
  selectedStrokes?: Stroke[];
  vertexHandles?: Point[];
  snapGuides?: SnapGuide[];
  resizeBox?: BBox | null;
};

function drawCleanHandleDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  isDark: boolean,
  accent = false
) {
  const r = (accent ? 5.5 : 5) / scale;
  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = accent ? '#2563eb' : isDark ? '#32343a' : '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = 1.5 / scale;
  ctx.strokeStyle = accent ? '#ffffff' : isDark ? '#f4f4f5' : '#2563eb';
  ctx.stroke();
}

function drawRotateHandle(
  ctx: CanvasRenderingContext2D,
  box: BBox,
  scale: number,
  isDark: boolean
) {
  const topMidX = (box.x0 + box.x1) / 2;
  const rh = getRotateHandlePos(box, scale);

  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(96, 165, 250, 0.65)' : 'rgba(37, 99, 235, 0.55)';
  ctx.lineWidth = 1.2 / scale;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(topMidX, box.y0);
  ctx.lineTo(rh.x, rh.y);
  ctx.stroke();
  ctx.restore();

  const r = 6 / scale;
  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 23, 42, 0.18)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  ctx.beginPath();
  ctx.arc(rh.x, rh.y, r, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? '#32343a' : '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(rh.x, rh.y, r, 0, Math.PI * 2);
  ctx.lineWidth = 1.5 / scale;
  ctx.strokeStyle = '#2563eb';
  ctx.stroke();
}

export function renderScene({
  canvas,
  cam,
  dpr,
  theme = 'light',
  paper = 'grid',
  pageCount = 1,
  strokes,
  liveStrokes,
  currentStroke,
  eraserCursor,
  lassoPoints,
  selectedStrokes,
  vertexHandles,
  snapGuides,
  resizeBox,
}: RenderSceneParams) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = theme === 'dark';
  const totalHeight = Math.max(1, pageCount) * WORLD_HEIGHT;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = isDark ? '#1a1b1e' : '#e2e8f0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  applyCamera(ctx, cam, dpr);
  ctx.fillStyle = isDark ? '#242529' : '#ffffff';
  ctx.fillRect(0, 0, WORLD_WIDTH, totalHeight);

  if (paper === 'grid') {
    ctx.setLineDash([]);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.055)' : '#f1f5f9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 50) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, totalHeight);
    }
    for (let y = 0; y <= totalHeight; y += 50) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();
  } else if (paper === 'lined') {
    ctx.setLineDash([]);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.065)' : '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 50; y <= totalHeight; y += 50) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();
  } else if (paper === 'dots') {
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.14)' : '#cbd5e1';
    for (let x = 50; x < WORLD_WIDTH; x += 50) {
      for (let y = 50; y < totalHeight; y += 50) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }

  if (pageCount > 1) {
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.14)';
    ctx.lineWidth = 1.5 / cam.scale;
    ctx.setLineDash([8 / cam.scale, 6 / cam.scale]);
    for (let p = 1; p < pageCount; p++) {
      const py = p * WORLD_HEIGHT;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(WORLD_WIDTH, py);
      ctx.stroke();
    }
    ctx.restore();
  }

  const vx0 = -cam.x / cam.scale;
  const vy0 = -cam.y / cam.scale;
  const vx1 = vx0 + canvas.clientWidth / cam.scale;
  const vy1 = vy0 + canvas.clientHeight / cam.scale;

  for (const s of strokes) {
    const [x0, y0, x1, y1] = bboxOf(s);
    if (x1 < vx0 || x0 > vx1 || y1 < vy0 || y0 > vy1) continue;
    paintPath(
      ctx,
      s.points,
      s.color,
      s.width,
      s.style ?? 'solid',
      theme,
      Boolean(s.highlighter),
      isSharpStroke(s)
    );
  }
  for (const s of liveStrokes) {
    paintPath(
      ctx,
      s.points,
      s.color,
      s.width,
      s.style ?? 'solid',
      theme,
      Boolean(s.highlighter),
      isSharpStroke(s)
    );
  }
  if (currentStroke) {
    paintPath(
      ctx,
      currentStroke.points,
      currentStroke.color,
      currentStroke.width,
      currentStroke.style ?? 'solid',
      theme,
      Boolean(currentStroke.highlighter),
      isSharpStroke(currentStroke)
    );
  }

  // W trybie edycji wierzchołków rysujemy tylko delikatną obwódkę BBox bez uchwytów skalowania
  if (selectedStrokes && selectedStrokes.length > 0 && !resizeBox) {
    let sx0 = Infinity,
      sy0 = Infinity,
      sx1 = -Infinity,
      sy1 = -Infinity;
    for (const s of selectedStrokes) {
      const [bx0, by0, bx1, by1] = bboxOf(s);
      if (bx0 < sx0) sx0 = bx0;
      if (by0 < sy0) sy0 = by0;
      if (bx1 > sx1) sx1 = bx1;
      if (by1 > sy1) sy1 = by1;
    }
    if (Number.isFinite(sx0)) {
      const pad = 6 / cam.scale;
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(96, 165, 250, 0.45)' : 'rgba(37, 99, 235, 0.35)';
      ctx.lineWidth = 1 / cam.scale;
      ctx.setLineDash([4 / cam.scale, 3 / cam.scale]);
      ctx.strokeRect(sx0 - pad, sy0 - pad, sx1 - sx0 + pad * 2, sy1 - sy0 + pad * 2);
      ctx.restore();
    }
  }

  if (lassoPoints && lassoPoints.length >= 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
    for (let i = 1; i < lassoPoints.length; i++) {
      ctx.lineTo(lassoPoints[i].x, lassoPoints[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(244, 244, 245, 0.06)' : 'rgba(15, 23, 42, 0.04)';
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(244, 244, 245, 0.5)' : 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1.4 / cam.scale;
    ctx.setLineDash([4 / cam.scale, 4 / cam.scale]);
    ctx.stroke();
    ctx.restore();
  }

  if (snapGuides && snapGuides.length > 0) {
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(96, 165, 250, 0.85)' : 'rgba(37, 99, 235, 0.8)';
    ctx.lineWidth = 1.4 / cam.scale;
    ctx.setLineDash([4 / cam.scale, 4 / cam.scale]);
    for (const g of snapGuides) {
      ctx.beginPath();
      ctx.moveTo(g.from.x, g.from.y);
      ctx.lineTo(g.to.x, g.to.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Domyślny tryb zaznaczenia: ramka BBox + 8 uchwytów skalowania + uchwyt obrotu
  if (resizeBox) {
    const { x0, y0, x1, y1 } = resizeBox;
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(96, 165, 250, 0.65)' : 'rgba(37, 99, 235, 0.55)';
    ctx.lineWidth = 1.1 / cam.scale;
    ctx.setLineDash([4 / cam.scale, 3 / cam.scale]);
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.restore();

    for (const h of getBBoxHandles(resizeBox)) {
      drawCleanHandleDot(ctx, h.x, h.y, cam.scale, isDark);
    }

    drawRotateHandle(ctx, resizeBox, cam.scale, isDark);
  }

  // Tryb „Wierzchołki”: niebieskie nody na każdym wierzchołku figury
  if (vertexHandles && vertexHandles.length > 0) {
    for (const v of vertexHandles) {
      drawCleanHandleDot(ctx, v.x, v.y, cam.scale, isDark, true);
    }
  }

  if (eraserCursor) {
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(eraserCursor.x, eraserCursor.y, eraserCursor.radius, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? 'rgba(212, 212, 216, 0.14)' : 'rgba(148, 163, 184, 0.14)';
    ctx.fill();
    ctx.lineWidth = 1.5 / cam.scale;
    ctx.strokeStyle = isDark ? 'rgba(212, 212, 216, 0.65)' : 'rgba(100, 116, 139, 0.72)';
    ctx.stroke();
  }
}