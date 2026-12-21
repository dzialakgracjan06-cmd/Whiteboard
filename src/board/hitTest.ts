import type { Point, Stroke } from '../types';
import { bboxOf } from './render';

// Kwadrat odległości punktu P od odcinka AB
function distToSegmentSq(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const px = p.x - a.x;
    const py = p.y - a.y;
    return px * px + py * py;
  }
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const rx = p.x - projX;
  const ry = p.y - projY;
  return rx * rx + ry * ry;
}

// Sprawdza, czy okrąg gumki (środek `center`, promień `radius`) dotyka kreski `s`
export function strokeHitsCircle(s: Stroke, center: Point, radius: number): boolean {
  const r = radius + s.width / 2;
  const [x0, y0, x1, y1] = bboxOf(s);
  if (center.x + r < x0 || center.x - r > x1 || center.y + r < y0 || center.y - r > y1) {
    return false;
  }
  const rSq = r * r;
  const pts = s.points;
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegmentSq(center, pts[i], pts[i + 1]) <= rSq) return true;
  }
  return false;
}