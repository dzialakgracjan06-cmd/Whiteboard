import { newId, round1, type LineStyle, type Point, type Stroke } from '../types';

export type ShapePresetId =
  | 'arrow'
  | 'double_arrow'
  | 'line'
  | 'rect'
  | 'square'
  | 'triangle_eq'
  | 'triangle_right'
  | 'circle'
  | 'axes_2d'
  | 'axes_positive';

export const SHAPE_PRESETS: { id: ShapePresetId; label: string }[] = [
  { id: 'arrow', label: 'Strzałka' },
  { id: 'double_arrow', label: 'Strzałka dwustronna' },
  { id: 'line', label: 'Odcinek' },
  { id: 'triangle_eq', label: 'Trójkąt równoboczny' },
  { id: 'triangle_right', label: 'Trójkąt prostokątny' },
  { id: 'square', label: 'Kwadrat' },
  { id: 'rect', label: 'Prostokąt' },
  { id: 'circle', label: 'Okrąg' },
  { id: 'axes_2d', label: 'Układ współrzędnych (XY)' },
  { id: 'axes_positive', label: 'Układ współrzędnych (I ćwiartka)' },
];

export function buildArrowPoints(start: Point, end: Point, doubleHead = false): Point[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return [{ x: round1(start.x), y: round1(start.y) }, { x: round1(end.x), y: round1(end.y) }];

  const angle = Math.atan2(dy, dx);
  const headLen = Math.min(22, Math.max(10, len * 0.24));
  const spread = Math.PI / 6.5;

  const s = { x: round1(start.x), y: round1(start.y) };
  const e = { x: round1(end.x), y: round1(end.y) };

  const p1: Point = {
    x: round1(e.x - headLen * Math.cos(angle - spread)),
    y: round1(e.y - headLen * Math.sin(angle - spread)),
  };
  const p2: Point = {
    x: round1(e.x - headLen * Math.cos(angle + spread)),
    y: round1(e.y - headLen * Math.sin(angle + spread)),
  };

  if (!doubleHead) {
    return [s, e, p1, e, p2];
  }

  const s1: Point = {
    x: round1(s.x + headLen * Math.cos(angle - spread)),
    y: round1(s.y + headLen * Math.sin(angle - spread)),
  };
  const s2: Point = {
    x: round1(s.x + headLen * Math.cos(angle + spread)),
    y: round1(s.y + headLen * Math.sin(angle + spread)),
  };

  return [s1, s, s2, s, e, p1, e, p2];
}

function buildPolygonPoints(vertices: Point[]): Point[] {
  return [...vertices.map((p) => ({ x: round1(p.x), y: round1(p.y) })), { x: round1(vertices[0].x), y: round1(vertices[0].y) }];
}

function buildCirclePoints(cx: number, cy: number, r: number, segments = 64): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({
      x: round1(cx + Math.cos(a) * r),
      y: round1(cy + Math.sin(a) * r),
    });
  }
  return pts;
}

export function buildShapeStrokes(
  preset: ShapePresetId,
  cx: number,
  cy: number,
  color: string,
  width: number,
  style: LineStyle = 'solid'
): Stroke[] {
  const makeStroke = (points: Point[], shape?: Stroke['shape']): Stroke => ({
    sid: newId(),
    color,
    width,
    style,
    highlighter: false,
    points,
    shape,
  });

  switch (preset) {
    case 'arrow': {
      const a = { x: round1(cx - 110), y: round1(cy) };
      const b = { x: round1(cx + 110), y: round1(cy) };
      return [
        makeStroke(buildArrowPoints(a, b, false), {
          kind: 'arrow',
          start: a,
          end: b,
          doubleHead: false,
          sharp: true,
        }),
      ];
    }

    case 'double_arrow': {
      const a = { x: round1(cx - 110), y: round1(cy) };
      const b = { x: round1(cx + 110), y: round1(cy) };
      return [
        makeStroke(buildArrowPoints(a, b, true), {
          kind: 'arrow',
          start: a,
          end: b,
          doubleHead: true,
          sharp: true,
        }),
      ];
    }

    case 'line': {
      const a = { x: round1(cx - 110), y: round1(cy) };
      const b = { x: round1(cx + 110), y: round1(cy) };
      return [
        makeStroke([a, b], {
          kind: 'line',
          start: a,
          end: b,
          sharp: true,
        }),
      ];
    }

    case 'triangle_eq': {
      const side = 200;
      const h = (side * Math.sqrt(3)) / 2;
      const top = { x: round1(cx), y: round1(cy - (2 / 3) * h) };
      const left = { x: round1(cx - side / 2), y: round1(cy + (1 / 3) * h) };
      const right = { x: round1(cx + side / 2), y: round1(cy + (1 / 3) * h) };
      return [
        makeStroke(buildPolygonPoints([top, right, left]), {
          kind: 'polygon',
          vertices: [top, right, left],
          keepAspectRatio: true,
          sharp: true,
        }),
      ];
    }

    case 'triangle_right': {
      const w = 190;
      const h = 150;
      const p1 = { x: round1(cx - w / 2), y: round1(cy - h / 2) };
      const p2 = { x: round1(cx - w / 2), y: round1(cy + h / 2) };
      const p3 = { x: round1(cx + w / 2), y: round1(cy + h / 2) };
      return [
        makeStroke(buildPolygonPoints([p1, p2, p3]), {
          kind: 'polygon',
          vertices: [p1, p2, p3],
          sharp: true,
        }),
      ];
    }

    case 'square': {
      const half = 100;
      const verts = [
        { x: round1(cx - half), y: round1(cy - half) },
        { x: round1(cx + half), y: round1(cy - half) },
        { x: round1(cx + half), y: round1(cy + half) },
        { x: round1(cx - half), y: round1(cy + half) },
      ];
      return [
        makeStroke(buildPolygonPoints(verts), {
          kind: 'polygon',
          keepAspectRatio: true,
          vertices: verts,
          sharp: true,
        }),
      ];
    }

    case 'rect': {
      const hw = 125;
      const hh = 75;
      const verts = [
        { x: round1(cx - hw), y: round1(cy - hh) },
        { x: round1(cx + hw), y: round1(cy - hh) },
        { x: round1(cx + hw), y: round1(cy + hh) },
        { x: round1(cx - hw), y: round1(cy + hh) },
      ];
      return [
        makeStroke(buildPolygonPoints(verts), {
          kind: 'polygon',
          vertices: verts,
          sharp: true,
        }),
      ];
    }

    case 'circle': {
      const r = 90;
      const center = { x: round1(cx), y: round1(cy) };
      return [
        makeStroke(buildCirclePoints(center.x, center.y, r), {
          kind: 'circle',
          center,
          rx: r,
          ry: r,
          keepAspectRatio: true,
          sharp: false,
        }),
      ];
    }

    case 'axes_2d': {
      const xStart = { x: round1(cx - 180), y: round1(cy) };
      const xEnd = { x: round1(cx + 180), y: round1(cy) };
      const yStart = { x: round1(cx), y: round1(cy + 160) };
      const yEnd = { x: round1(cx), y: round1(cy - 160) };
      const ticks: Stroke[] = [];
      for (let d = -150; d <= 150; d += 50) {
        if (d === 0) continue;
        const txA = { x: round1(cx + d), y: round1(cy - 5) };
        const txB = { x: round1(cx + d), y: round1(cy + 5) };
        ticks.push(makeStroke([txA, txB], { kind: 'line', sharp: true, start: txA, end: txB }));

        const tyA = { x: round1(cx - 5), y: round1(cy + d) };
        const tyB = { x: round1(cx + 5), y: round1(cy + d) };
        ticks.push(makeStroke([tyA, tyB], { kind: 'line', sharp: true, start: tyA, end: tyB }));
      }
      return [
        makeStroke(buildArrowPoints(xStart, xEnd, false), {
          kind: 'arrow',
          start: xStart,
          end: xEnd,
          doubleHead: false,
          sharp: true,
        }),
        makeStroke(buildArrowPoints(yStart, yEnd, false), {
          kind: 'arrow',
          start: yStart,
          end: yEnd,
          doubleHead: false,
          sharp: true,
        }),
        ...ticks,
      ];
    }

    case 'axes_positive': {
      const origin = { x: round1(cx - 150), y: round1(cy + 140) };
      const xEnd = { x: round1(cx + 180), y: round1(cy + 140) };
      const yEnd = { x: round1(cx - 150), y: round1(cy - 160) };
      const ticks: Stroke[] = [];
      for (let d = 50; d <= 250; d += 50) {
        const txA = { x: round1(origin.x + d), y: round1(origin.y - 5) };
        const txB = { x: round1(origin.x + d), y: round1(origin.y + 5) };
        ticks.push(makeStroke([txA, txB], { kind: 'line', sharp: true, start: txA, end: txB }));

        const tyA = { x: round1(origin.x - 5), y: round1(origin.y - d) };
        const tyB = { x: round1(origin.x + 5), y: round1(origin.y - d) };
        ticks.push(makeStroke([tyA, tyB], { kind: 'line', sharp: true, start: tyA, end: tyB }));
      }
      return [
        makeStroke(buildArrowPoints(origin, xEnd, false), {
          kind: 'arrow',
          start: origin,
          end: xEnd,
          doubleHead: false,
          sharp: true,
        }),
        makeStroke(buildArrowPoints(origin, yEnd, false), {
          kind: 'arrow',
          start: origin,
          end: yEnd,
          doubleHead: false,
          sharp: true,
        }),
        ...ticks,
      ];
    }
  }
}