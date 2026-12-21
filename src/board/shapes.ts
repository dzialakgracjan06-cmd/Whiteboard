import { round1, type Point, type ShapeMeta } from '../types';
import { buildArrowPoints } from './shapePresets';

export type DetectedShape = ShapeMeta;

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function polylineLength(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += dist(pts[i - 1], pts[i]);
  }
  return len;
}

export function snapLineEndpoint(start: Point, rawEnd: Point): Point {
  const dx = rawEnd.x - start.x;
  const dy = rawEnd.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 12) return { x: round1(rawEnd.x), y: round1(rawEnd.y) };

  const angle = Math.atan2(dy, dx);
  const step = Math.PI / 4;
  const nearest = Math.round(angle / step) * step;
  const diff = Math.abs(angle - nearest);

  if (diff <= (6 * Math.PI) / 180) {
    return {
      x: round1(start.x + Math.cos(nearest) * len),
      y: round1(start.y + Math.sin(nearest) * len),
    };
  }
  return { x: round1(rawEnd.x), y: round1(rawEnd.y) };
}

function rdpSimplify(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const lenSq = dx * dx + dy * dy;

  let maxDist = 0;
  let index = 0;

  for (let i = 1; i < pts.length - 1; i++) {
    let d: number;
    if (lenSq === 0) {
      d = dist(pts[i], first);
    } else {
      const t = ((pts[i].x - first.x) * dx + (pts[i].y - first.y) * dy) / lenSq;
      const projX = first.x + t * dx;
      const projY = first.y + t * dy;
      d = Math.hypot(pts[i].x - projX, pts[i].y - projY);
    }
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, index + 1), epsilon);
    const right = rdpSimplify(pts.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

export function buildShapePoints(shape: DetectedShape): Point[] {
  if (shape.kind === 'line') {
    return [
      { x: round1(shape.start.x), y: round1(shape.start.y) },
      { x: round1(shape.end.x), y: round1(shape.end.y) },
    ];
  }

  if (shape.kind === 'arrow') {
    return buildArrowPoints(shape.start, shape.end, Boolean(shape.doubleHead));
  }

  if (shape.kind === 'ellipse' || shape.kind === 'circle') {
    const { center, rx, ry } = shape;
    const segments = 64;
    const out: Point[] = [];
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      out.push({
        x: round1(center.x + Math.cos(theta) * rx),
        y: round1(center.y + Math.sin(theta) * ry),
      });
    }
    return out;
  }

  if (shape.kind === 'polygon') {
    const verts = shape.vertices;
    if (verts.length === 0) return [];
    const out = verts.map((v) => ({ x: round1(v.x), y: round1(v.y) }));
    out.push({ x: round1(verts[0].x), y: round1(verts[0].y) });
    return out;
  }

  return [];
}

export function detectShape(pts: Point[]): DetectedShape | null {
  if (pts.length < 4) return null;

  const totalLen = polylineLength(pts);
  if (totalLen < 24) return null;

  const start = pts[0];
  const end = pts[pts.length - 1];
  const chord = dist(start, end);

  if (chord / totalLen >= 0.86) {
    return {
      kind: 'line',
      start: { x: round1(start.x), y: round1(start.y) },
      end: snapLineEndpoint(start, end),
      sharp: true,
    };
  }

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);
  if (diag < 28) return null;

  const isClosed = chord <= Math.max(36, diag * 0.28);
  if (!isClosed) {
    if (chord / totalLen >= 0.78) {
      return {
        kind: 'line',
        start: { x: round1(start.x), y: round1(start.y) },
        end: snapLineEndpoint(start, end),
        sharp: true,
      };
    }
    return null;
  }

  const center = { x: round1((minX + maxX) / 2), y: round1((minY + maxY) / 2) };
  let rx = w / 2;
  let ry = h / 2;

  const simplified = rdpSimplify(pts, diag * 0.065);
  const corners =
    simplified.length > 2 && dist(simplified[0], simplified[simplified.length - 1]) < diag * 0.2
      ? simplified.slice(0, -1)
      : simplified;

  if (corners.length === 3) {
    return {
      kind: 'polygon',
      vertices: corners.map((c) => ({ x: round1(c.x), y: round1(c.y) })),
      sharp: true,
    };
  }

  if (corners.length === 4) {
    const ratio = Math.min(w, h) / Math.max(w, h);
    if (ratio >= 0.84) {
      const side = (w + h) / 2;
      const half = side / 2;
      return {
        kind: 'polygon',
        vertices: [
          { x: round1(center.x - half), y: round1(center.y - half) },
          { x: round1(center.x + half), y: round1(center.y - half) },
          { x: round1(center.x + half), y: round1(center.y + half) },
          { x: round1(center.x - half), y: round1(center.y + half) },
        ],
        keepAspectRatio: true,
        sharp: true,
      };
    }

    let axisAlignedScore = 0;
    for (const p of pts) {
      const dxEdge = Math.min(Math.abs(p.x - minX), Math.abs(p.x - maxX));
      const dyEdge = Math.min(Math.abs(p.y - minY), Math.abs(p.y - maxY));
      if (Math.min(dxEdge, dyEdge) < diag * 0.08) axisAlignedScore++;
    }

    if (axisAlignedScore / pts.length >= 0.72) {
      return {
        kind: 'polygon',
        vertices: [
          { x: round1(minX), y: round1(minY) },
          { x: round1(maxX), y: round1(minY) },
          { x: round1(maxX), y: round1(maxY) },
          { x: round1(minX), y: round1(maxY) },
        ],
        sharp: true,
      };
    }

    return {
      kind: 'polygon',
      vertices: corners.map((c) => ({ x: round1(c.x), y: round1(c.y) })),
      sharp: true,
    };
  }

  const aspectRatio = Math.min(rx, ry) / Math.max(rx, ry);
  if (aspectRatio >= 0.82) {
    const r = round1((rx + ry) / 2);
    return {
      kind: 'circle',
      center,
      rx: r,
      ry: r,
      keepAspectRatio: true,
      sharp: false,
    };
  }

  return {
    kind: 'ellipse',
    center,
    rx: round1(rx),
    ry: round1(ry),
    sharp: false,
  };
}

export function updateSnappedShape(
  baseShape: DetectedShape,
  pointerWorld: Point
): DetectedShape {
  if (baseShape.kind === 'line') {
    return {
      ...baseShape,
      end: snapLineEndpoint(baseShape.start, pointerWorld),
    };
  }

  if (baseShape.kind === 'arrow') {
    return {
      ...baseShape,
      end: snapLineEndpoint(baseShape.start, pointerWorld),
    };
  }

  if (baseShape.kind === 'ellipse') {
    const dx = Math.abs(pointerWorld.x - baseShape.center.x);
    const dy = Math.abs(pointerWorld.y - baseShape.center.y);
    return {
      ...baseShape,
      rx: round1(Math.max(10, dx)),
      ry: round1(Math.max(10, dy)),
    };
  }

  if (baseShape.kind === 'circle') {
    const r = Math.max(
      10,
      Math.hypot(pointerWorld.x - baseShape.center.x, pointerWorld.y - baseShape.center.y)
    );
    return { ...baseShape, rx: round1(r), ry: round1(r) };
  }

  if (baseShape.kind === 'polygon') {
    const cx = baseShape.vertices.reduce((acc, v) => acc + v.x, 0) / baseShape.vertices.length;
    const cy = baseShape.vertices.reduce((acc, v) => acc + v.y, 0) / baseShape.vertices.length;
    const oldMaxR = Math.max(...baseShape.vertices.map((v) => Math.hypot(v.x - cx, v.y - cy)), 1);
    const newR = Math.max(12, Math.hypot(pointerWorld.x - cx, pointerWorld.y - cy));
    const scale = newR / oldMaxR;

    return {
      ...baseShape,
      vertices: baseShape.vertices.map((v) => ({
        x: round1(cx + (v.x - cx) * scale),
        y: round1(cy + (v.y - cy) * scale),
      })),
    };
  }

  return baseShape;
}