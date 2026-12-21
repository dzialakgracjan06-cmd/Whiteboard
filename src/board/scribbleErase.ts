import type { Point, Stroke } from '../types';
import { strokeHitsCircle } from './hitTest';

/**
 * Wykrywa gest zamazywania (scribble / zygzak w jednym miejscu):
 * - minimum 4 wyraźne zawrócenia (ostre zmiany kierunku > ~115°),
 * - duża łączna długość drogi względem przekątnej prostokąta otaczającego (gęste bazgranie),
 * - musi dotykać co najmniej jednej istniejącej kreski na tablicy.
 */
export function detectScribbleErase(
  scribble: Stroke,
  existingStrokes: Stroke[],
  scale: number
): string[] {
  if (existingStrokes.length === 0) return [];
  const pts = scribble.points;
  if (pts.length < 10) return [];

  // 1. Upraszczamy punkty do segmentów o sensownej długości, żeby szum dłoni nie udawał zakrętów
  const stepMin = 5 / Math.max(scale, 0.25);
  const simplified: Point[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = simplified[simplified.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) >= stepMin) {
      simplified.push(pts[i]);
    }
  }
  if (simplified.length < 6) return [];

  // 2. Liczymy ostre zmiany kierunku (zygzaki) i całkowitą długość ruchu
  let reversals = 0;
  let totalLength = 0;
  let prevDx = simplified[1].x - simplified[0].x;
  let prevDy = simplified[1].y - simplified[0].y;
  let prevLen = Math.hypot(prevDx, prevDy);
  totalLength += prevLen;

  for (let i = 2; i < simplified.length; i++) {
    const dx = simplified[i].x - simplified[i - 1].x;
    const dy = simplified[i].y - simplified[i - 1].y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    totalLength += len;

    if (prevLen > 1e-4) {
      const cosAngle = (prevDx * dx + prevDy * dy) / (prevLen * len);
      // cosAngle < -0.45 oznacza skręt o > ~117 stopni (zawrócenie zygzaka)
      if (cosAngle < -0.45) {
        reversals += 1;
      }
    }
    prevDx = dx;
    prevDy = dy;
    prevLen = len;
  }

  if (reversals < 4) return [];

  // 3. Sprawdzamy gęstość (długość drogi musi być min. 2.6x większa niż przekątna obszaru)
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of simplified) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  const diag = Math.hypot(maxX - minX, maxY - minY);
  if (diag < 12 / Math.max(scale, 0.25)) return [];
  if (totalLength / diag < 2.6) return [];

  // 4. Szukamy wszystkich kresek przeciętych przez ten zygzak
  const hitRadius = Math.max(scribble.width * 1.6, 8 / Math.max(scale, 0.25));
  const hitIds = new Set<string>();

  for (const s of existingStrokes) {
    for (let i = 0; i < simplified.length; i++) {
      if (strokeHitsCircle(s, simplified[i], hitRadius)) {
        hitIds.add(s.sid);
        break;
      }
    }
  }

  return Array.from(hitIds);
}