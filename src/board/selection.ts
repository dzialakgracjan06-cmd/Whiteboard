import { newId, round1, type Point, type ShapeMeta, type Stroke } from '../types';
import { buildArrowPoints } from './shapePresets';

export type BBox = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

export type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export type HandlePoint = {
  id: HandleId;
  x: number;
  y: number;
};

export type SnapGuide = {
  from: Point;
  to: Point;
};

export function cloneStroke(
  s: Stroke,
  withNewId = false,
  offsetX = 0,
  offsetY = 0
): Stroke {
  const shiftPt = (p: Point): Point => ({
    x: round1(p.x + offsetX),
    y: round1(p.y + offsetY),
  });

  const nextShape = s.shape ? { ...s.shape } : undefined;
  if (nextShape?.kind === 'line' || nextShape?.kind === 'arrow') {
    nextShape.start = shiftPt(nextShape.start);
    nextShape.end = shiftPt(nextShape.end);
  } else if (nextShape?.kind === 'ellipse' || nextShape?.kind === 'circle') {
    nextShape.center = shiftPt(nextShape.center);
  } else if (nextShape?.kind === 'polygon') {
    nextShape.vertices = nextShape.vertices.map(shiftPt);
  }

  return {
    sid: withNewId ? newId() : s.sid,
    color: s.color,
    width: s.width,
    style: s.style ?? 'solid',
    highlighter: Boolean(s.highlighter),
    shape: nextShape,
    points: s.points.map(shiftPt),
  };
}

export function getSelectionBBox(
  strokes: Stroke[],
  selectedIds: Set<string>
): BBox | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let found = false;

  for (const s of strokes) {
    if (!selectedIds.has(s.sid)) continue;
    for (const p of s.points) {
      found = true;
      if (p.x < x0) x0 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.x > x1) x1 = p.x;
      if (p.y > y1) y1 = p.y;
    }
  }

  if (!found) return null;
  const pad = 8;
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

export function getBBoxHandles(box: BBox): HandlePoint[] {
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  return [
    { id: 'nw', x: box.x0, y: box.y0 },
    { id: 'n', x: cx, y: box.y0 },
    { id: 'ne', x: box.x1, y: box.y0 },
    { id: 'e', x: box.x1, y: cy },
    { id: 'se', x: box.x1, y: box.y1 },
    { id: 's', x: cx, y: box.y1 },
    { id: 'sw', x: box.x0, y: box.y1 },
    { id: 'w', x: box.x0, y: cy },
  ];
}

export function getRotateHandlePos(box: BBox, scale: number): Point {
  return {
    x: (box.x0 + box.x1) / 2,
    y: box.y0 - 26 / scale,
  };
}

export function hitTestRotateHandle(
  box: BBox,
  pt: Point,
  scale: number,
  tolerance: number
): boolean {
  const rh = getRotateHandlePos(box, scale);
  return Math.hypot(pt.x - rh.x, pt.y - rh.y) <= tolerance;
}

export function hitTestHandle(
  box: BBox,
  pt: Point,
  tolerance: number
): HandleId | null {
  for (const h of getBBoxHandles(box)) {
    if (Math.hypot(pt.x - h.x, pt.y - h.y) <= tolerance) {
      return h.id;
    }
  }
  return null;
}

/**
 * Zwraca wszystkie edytowalne wierzchołki (nody) dla kształtu w trybie edycji wierzchołków.
 */
export function extractShapeVertices(s: Stroke): { vertices: Point[] } {
  if (!s.shape) return { vertices: [] };

  if (
    (s.shape.kind === 'arrow' || s.shape.kind === 'line') &&
    s.shape.start &&
    s.shape.end
  ) {
    return {
      vertices: [{ ...s.shape.start }, { ...s.shape.end }],
    };
  }

  if (s.shape.kind === 'polygon' && Array.isArray(s.shape.vertices)) {
    return {
      vertices: s.shape.vertices.map((v) => ({ ...v })),
    };
  }

  if (
    (s.shape.kind === 'ellipse' || s.shape.kind === 'circle') &&
    s.shape.center &&
    typeof s.shape.rx === 'number' &&
    typeof s.shape.ry === 'number'
  ) {
    const { center, rx, ry } = s.shape;
    return {
      vertices: [
        { x: round1(center.x), y: round1(center.y - ry) }, // N (0)
        { x: round1(center.x + rx), y: round1(center.y) }, // E (1)
        { x: round1(center.x), y: round1(center.y + ry) }, // S (2)
        { x: round1(center.x - rx), y: round1(center.y) }, // W (3)
      ],
    };
  }

  return { vertices: [] };
}

/**
 * Sprawdza, czy użytkownik trafił w dowolny niebieski node wierzchołka kształtu.
 */
export function hitTestVertexHandle(
  s: Stroke,
  pt: Point,
  tolerance: number
): number | null {
  const { vertices } = extractShapeVertices(s);
  for (let i = 0; i < vertices.length; i++) {
    if (Math.hypot(pt.x - vertices[i].x, pt.y - vertices[i].y) <= tolerance) {
      return i;
    }
  }
  return null;
}

function rebuildEllipsePoints(center: Point, rx: number, ry: number, segments = 64): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({
      x: round1(center.x + Math.cos(a) * rx),
      y: round1(center.y + Math.sin(a) * ry),
    });
  }
  return pts;
}

/**
 * Aktualizuje pojedynczy wierzchołek figury (niezależnie od pozostałych).
 */
export function updateSingleShapeVertex(
  s: Stroke,
  vertexIndex: number,
  newPos: Point
): void {
  if (!s.shape) return;
  const roundedPos = { x: round1(newPos.x), y: round1(newPos.y) };

  if (
    (s.shape.kind === 'arrow' || s.shape.kind === 'line') &&
    s.shape.start &&
    s.shape.end
  ) {
    if (vertexIndex === 0) {
      s.shape = { ...s.shape, start: roundedPos };
    } else {
      s.shape = { ...s.shape, end: roundedPos };
    }

    if (s.shape.kind === 'arrow') {
      s.points = buildArrowPoints(
        s.shape.start,
        s.shape.end,
        Boolean(s.shape.doubleHead)
      );
    } else {
      s.points = [{ ...s.shape.start }, { ...s.shape.end }];
    }
    s.bb = undefined;
    return;
  }

  if (s.shape.kind === 'polygon' && Array.isArray(s.shape.vertices)) {
    const nextVerts = s.shape.vertices.map((v, idx) =>
      idx === vertexIndex ? roundedPos : { ...v }
    );
    // Po ręcznej edycji pojedynczego wierzchołka figura nie musi już być foremna
    s.shape = {
      ...s.shape,
      vertices: nextVerts,
      keepAspectRatio: false,
      sharp: true,
    };
    s.points = [...nextVerts, { ...nextVerts[0] }];
    s.bb = undefined;
    return;
  }

  if (
    (s.shape.kind === 'ellipse' || s.shape.kind === 'circle') &&
    s.shape.center &&
    typeof s.shape.rx === 'number' &&
    typeof s.shape.ry === 'number'
  ) {
    // 4 bieguny elipsy: 0=N, 1=E, 2=S, 3=W (przeciwległy biegun zostaje zakotwiczony)
    const oldTop = s.shape.center.y - s.shape.ry;
    const oldBottom = s.shape.center.y + s.shape.ry;
    const oldLeft = s.shape.center.x - s.shape.rx;
    const oldRight = s.shape.center.x + s.shape.rx;

    let top = oldTop;
    let bottom = oldBottom;
    let left = oldLeft;
    let right = oldRight;

    if (vertexIndex === 0) top = Math.min(roundedPos.y, bottom - 12);
    else if (vertexIndex === 2) bottom = Math.max(roundedPos.y, top + 12);
    else if (vertexIndex === 1) right = Math.max(roundedPos.x, left + 12);
    else if (vertexIndex === 3) left = Math.min(roundedPos.x, right - 12);

    const nextCenter = {
      x: round1((left + right) / 2),
      y: round1((top + bottom) / 2),
    };
    const nextRx = round1((right - left) / 2);
    const nextRy = round1((bottom - top) / 2);

    s.shape = {
      kind: 'ellipse',
      center: nextCenter,
      rx: nextRx,
      ry: nextRy,
      keepAspectRatio: false,
      sharp: false,
    };
    s.points = rebuildEllipsePoints(nextCenter, nextRx, nextRy);
    s.bb = undefined;
  }
}

/**
 * Przesuwa punkty oraz metadane `shape` o zadany wektor (dx, dy).
 */
export function translateStrokeFromOrig(
  target: Stroke,
  orig: Stroke,
  dx: number,
  dy: number
): void {
  const shiftPt = (p: Point): Point => ({
    x: round1(p.x + dx),
    y: round1(p.y + dy),
  });

  target.points = orig.points.map(shiftPt);

  if (orig.shape) {
    const nextShape: ShapeMeta = { ...orig.shape };
    if (nextShape.kind === 'line' || nextShape.kind === 'arrow') {
      nextShape.start = shiftPt(nextShape.start);
      nextShape.end = shiftPt(nextShape.end);
    } else if (nextShape.kind === 'ellipse' || nextShape.kind === 'circle') {
      nextShape.center = shiftPt(nextShape.center);
    } else if (nextShape.kind === 'polygon') {
      nextShape.vertices = nextShape.vertices.map(shiftPt);
    }
    target.shape = nextShape;
  }

  target.bb = undefined;
}

/**
 * Obraca zaznaczone elementy wokół punktu `pivot` o kąt `angleRad`.
 */
export function rotateStrokeFromOrig(
  target: Stroke,
  orig: Stroke,
  pivot: Point,
  angleRad: number
): void {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  const rotPt = (p: Point): Point => {
    const dx = p.x - pivot.x;
    const dy = p.y - pivot.y;
    return {
      x: round1(pivot.x + dx * cos - dy * sin),
      y: round1(pivot.y + dx * sin + dy * cos),
    };
  };

  if (orig.shape) {
    const nextShape: ShapeMeta = { ...orig.shape };
    if (nextShape.kind === 'arrow') {
      nextShape.start = rotPt(nextShape.start);
      nextShape.end = rotPt(nextShape.end);
      target.shape = nextShape;
      target.points = buildArrowPoints(
        nextShape.start,
        nextShape.end,
        Boolean(nextShape.doubleHead)
      );
      target.bb = undefined;
      return;
    }
    if (nextShape.kind === 'line') {
      nextShape.start = rotPt(nextShape.start);
      nextShape.end = rotPt(nextShape.end);
      target.shape = nextShape;
      target.points = [{ ...nextShape.start }, { ...nextShape.end }];
      target.bb = undefined;
      return;
    }
    if (nextShape.kind === 'polygon') {
      nextShape.vertices = nextShape.vertices.map(rotPt);
      target.shape = nextShape;
      target.points = [...nextShape.vertices, { ...nextShape.vertices[0] }];
      target.bb = undefined;
      return;
    }
    if (nextShape.kind === 'ellipse' || nextShape.kind === 'circle') {
      nextShape.center = rotPt(nextShape.center);
      target.shape = nextShape;
      target.points = orig.points.map(rotPt);
      target.bb = undefined;
      return;
    }
  }

  target.points = orig.points.map(rotPt);
  target.bb = undefined;
}

/**
 * Skaluje punkty oraz metadane `shape` względem `startBox`,
 * z inteligentnym przyciąganiem (snapowaniem) do idealnego kwadratu, okręgu i trójkąta równobocznego.
 */
export function transformStrokeByHandle(
  target: Stroke,
  orig: Stroke,
  startBox: BBox,
  handle: HandleId,
  currentPt: Point,
  isSingleShape: boolean
): SnapGuide[] {
  const minSize = 14;
  let { x0, y0, x1, y1 } = startBox;

  if (handle.includes('w')) x0 = Math.min(currentPt.x, x1 - minSize);
  if (handle.includes('e')) x1 = Math.max(currentPt.x, x0 + minSize);
  if (handle.includes('n')) y0 = Math.min(currentPt.y, y1 - minSize);
  if (handle.includes('s')) y1 = Math.max(currentPt.y, y0 + minSize);

  const guides: SnapGuide[] = [];
  const pad = 8; // padding dodany w getSelectionBBox

  // Snapowanie proporcji pojedynczej figury do idealnego kształtu (kwadrat, okrąg, trójkąt równoboczny)
  if (isSingleShape && orig.shape) {
    const innerW = Math.max(x1 - x0 - pad * 2, 1);
    const innerH = Math.max(y1 - y0 - pad * 2, 1);

    // 1. Kwadrat / Prostokąt (4 wierzchołki) lub Okrąg / Elipsa -> snap do proporcji 1:1
    const isQuadOrEllipse =
      orig.shape.kind === 'ellipse' ||
      orig.shape.kind === 'circle' ||
      (orig.shape.kind === 'polygon' && orig.shape.vertices.length === 4);

    // 2. Trójkąt -> snap do trójkąta równobocznego (stosunek wysokości do podstawy = sqrt(3)/2)
    const isTriangle =
      orig.shape.kind === 'polygon' && orig.shape.vertices.length === 3;

    const targetRatio = isQuadOrEllipse ? 1 : isTriangle ? Math.sqrt(3) / 2 : null;

    if (targetRatio !== null) {
      const currentRatio = innerH / innerW;
      if (Math.abs(currentRatio - targetRatio) <= 0.08) {
        let snappedInnerW = innerW;
        let snappedInnerH = innerH;

        if (handle === 'n' || handle === 's') {
          snappedInnerW = innerH / targetRatio;
        } else if (handle === 'e' || handle === 'w') {
          snappedInnerH = innerW * targetRatio;
        } else {
          snappedInnerH = innerW * targetRatio;
        }

        const targetW = snappedInnerW + pad * 2;
        const targetH = snappedInnerH + pad * 2;

        if (handle.includes('w')) x0 = x1 - targetW;
        else if (handle.includes('e')) x1 = x0 + targetW;
        else {
          const cx = (x0 + x1) / 2;
          x0 = cx - targetW / 2;
          x1 = cx + targetW / 2;
        }

        if (handle.includes('n')) y0 = y1 - targetH;
        else if (handle.includes('s')) y1 = y0 + targetH;
        else {
          const cy = (y0 + y1) / 2;
          y0 = cy - targetH / 2;
          y1 = cy + targetH / 2;
        }

        guides.push({
          from: { x: x0, y: y0 },
          to: { x: x1, y: y1 },
        });
      }
    }
  }

  const origW = Math.max(startBox.x1 - startBox.x0, 1);
  const origH = Math.max(startBox.y1 - startBox.y0, 1);
  const newW = x1 - x0;
  const newH = y1 - y0;
  const scaleX = newW / origW;
  const scaleY = newH / origH;

  const mapPt = (p: Point): Point => ({
    x: round1(x0 + ((p.x - startBox.x0) / origW) * newW),
    y: round1(y0 + ((p.y - startBox.y0) / origH) * newH),
  });

  if (orig.shape) {
    const nextShape: ShapeMeta = { ...orig.shape };
    if (nextShape.kind === 'arrow') {
      nextShape.start = mapPt(nextShape.start);
      nextShape.end = mapPt(nextShape.end);
      target.shape = nextShape;
      target.points = buildArrowPoints(
        nextShape.start,
        nextShape.end,
        Boolean(nextShape.doubleHead)
      );
      target.bb = undefined;
      return guides;
    }
    if (nextShape.kind === 'line') {
      nextShape.start = mapPt(nextShape.start);
      nextShape.end = mapPt(nextShape.end);
    } else if (nextShape.kind === 'ellipse' || nextShape.kind === 'circle') {
      nextShape.center = mapPt(nextShape.center);
      nextShape.rx = round1(nextShape.rx * scaleX);
      nextShape.ry = round1(nextShape.ry * scaleY);
    } else if (nextShape.kind === 'polygon') {
      nextShape.vertices = nextShape.vertices.map(mapPt);
    }
    target.shape = nextShape;
  }

  target.points = orig.points.map(mapPt);
  target.bb = undefined;
  return guides;
}

function pointInPolygon(pt: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function selectStrokesInLasso(
  strokes: Stroke[],
  lasso: Point[]
): Set<string> {
  const result = new Set<string>();
  if (lasso.length < 3) return result;
  for (const s of strokes) {
    if (s.points.some((p) => pointInPolygon(p, lasso))) {
      result.add(s.sid);
    }
  }
  return result;
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function pickTopStrokeAt(
  strokes: Stroke[],
  pt: Point,
  tolerance: number
): Stroke | null {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    const r = tolerance + s.width / 2;
    if (s.points.length === 1) {
      if (Math.hypot(pt.x - s.points[0].x, pt.y - s.points[0].y) <= r) return s;
      continue;
    }
    for (let j = 0; j < s.points.length - 1; j++) {
      if (distToSegment(pt, s.points[j], s.points[j + 1]) <= r) {
        return s;
      }
    }
  }
  return null;
}

export function isPointInBBox(pt: Point, box: BBox, margin = 0): boolean {
  return (
    pt.x >= box.x0 - margin &&
    pt.x <= box.x1 + margin &&
    pt.y >= box.y0 - margin &&
    pt.y <= box.y1 + margin
  );
}