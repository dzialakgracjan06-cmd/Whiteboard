import type { BoardTheme, PaperPattern } from '../../types';
import type { PreviewStroke } from './types';

type BoardThumbnailProps = {
  strokes: PreviewStroke[];
  theme: BoardTheme;
  paper: PaperPattern;
};

export function BoardThumbnail({ strokes, theme, paper }: BoardThumbnailProps) {
  const isDark = theme === 'dark';
  const lineCol = isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of strokes) {
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }

  const hasStrokes = strokes.length > 0 && Number.isFinite(minX);
  const pad = 40;
  const vbX = hasStrokes ? minX - pad : 0;
  const vbY = hasStrokes ? minY - pad : 0;
  const vbW = hasStrokes ? Math.max(maxX - minX + pad * 2, 260) : 400;
  const vbH = hasStrokes ? Math.max(maxY - minY + pad * 2, 260) : 400;
  const side = Math.max(vbW, vbH);
  const cx = vbX + vbW / 2 - side / 2;
  const cy = vbY + vbH / 2 - side / 2;

  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 200 200"
      style={{ display: 'block', pointerEvents: 'none' }}
    >
      {paper === 'grid' && (
        <g stroke={lineCol} strokeWidth="1">
          {[25, 50, 75, 100, 125, 150, 175].map((v) => (
            <g key={v}>
              <line x1={v} y1={0} x2={v} y2={200} />
              <line x1={0} y1={v} x2={200} y2={v} />
            </g>
          ))}
        </g>
      )}
      {paper === 'lined' && (
        <g stroke={lineCol} strokeWidth="1">
          {[32, 60, 88, 116, 144, 172].map((y) => (
            <line key={y} x1={0} y1={y} x2={200} y2={y} />
          ))}
        </g>
      )}
      {paper === 'dots' && (
        <g fill={isDark ? 'rgba(255,255,255,0.16)' : '#cbd5e1'}>
          {[28, 64, 100, 136, 172].map((x) =>
            [28, 64, 100, 136, 172].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />)
          )}
        </g>
      )}

      {hasStrokes && (
        <svg x="12" y="12" width="176" height="176" viewBox={`${cx} ${cy} ${side} ${side}`}>
          {strokes.map((s, idx) => {
            const col = isDark && s.color.toLowerCase() === '#18181b' ? '#f8fafc' : s.color;
            if (s.points.length === 1) {
              return (
                <circle
                  key={idx}
                  cx={s.points[0].x}
                  cy={s.points[0].y}
                  r={Math.max(s.width, side / 90)}
                  fill={col}
                />
              );
            }
            const d = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
            return (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke={col}
                strokeWidth={Math.max(s.width, side / 85)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </svg>
      )}
    </svg>
  );
}