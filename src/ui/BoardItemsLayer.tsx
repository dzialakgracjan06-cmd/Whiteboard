import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import {
  FONT_FAMILIES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  clamp,
  round1,
  type BoardItem,
  type BoardTheme,
  type Camera,
  type TextAlignMode,
} from '../types';

type BoardItemsLayerProps = {
  items: BoardItem[];
  camera: Camera;
  worldLayerRef?: RefObject<HTMLDivElement | null>;
  theme: BoardTheme;
  pageCount: number;
  isTextToolActive: boolean;
  selectedItemId: string | null;
  editingItemId: string | null;
  onSelectItem: (id: string | null) => void;
  onStartEditing: (id: string | null) => void;
  onCreateTextAt: (worldX: number, worldY: number) => void;
  onUpdateItem: (id: string, patch: Partial<BoardItem>) => void;
  onDeleteItem: (id: string) => void;
};

type ResizeCorner = 'nw' | 'ne' | 'se' | 'sw';

function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
}

function snapAngleDeg(deg: number, forceFine = false): number {
  const step = forceFine ? 15 : 45;
  const threshold = forceFine ? 3.5 : 2.5;
  const nearest = Math.round(deg / step) * step;
  if (Math.abs(deg - nearest) <= threshold) {
    return normalizeAngleDeg(nearest);
  }
  return round1(normalizeAngleDeg(deg));
}

/** Wylicza połowę szerokości i wysokości obwiedni (AABB) obróconego prostokąta */
function getRotatedHalfExtents(width: number, height: number, rotationDeg: number) {
  const rad = (rotationDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  return {
    halfW: (width * absCos + height * absSin) / 2,
    halfH: (width * absSin + height * absCos) / 2,
  };
}

/** Zwraca skorygowane (x, y), aby żaden obrócony róg nie wystawał poza pole pisania */
function clampRotatedBoxToSheet(
  x: number,
  y: number,
  width: number,
  height: number,
  rotationDeg: number,
  maxWorldY: number
): { x: number; y: number } {
  const { halfW, halfH } = getRotatedHalfExtents(width, height, rotationDeg);
  const cx = x + width / 2;
  const cy = y + height / 2;

  const minCx = Math.min(halfW, WORLD_WIDTH / 2);
  const maxCx = Math.max(WORLD_WIDTH - halfW, WORLD_WIDTH / 2);
  const minCy = Math.min(halfH, maxWorldY / 2);
  const maxCy = Math.max(maxWorldY - halfH, maxWorldY / 2);

  const clampedCx = clamp(cx, minCx, maxCx);
  const clampedCy = clamp(cy, minCy, maxCy);

  return {
    x: round1(clampedCx - width / 2),
    y: round1(clampedCy - height / 2),
  };
}

export function BoardItemsLayer({
  items,
  camera,
  worldLayerRef,
  theme,
  pageCount,
  isTextToolActive,
  selectedItemId,
  editingItemId,
  onSelectItem,
  onStartEditing,
  onCreateTextAt,
  onUpdateItem,
  onDeleteItem,
}: BoardItemsLayerProps) {
  const isDark = theme === 'dark';
  const maxWorldY = Math.max(1, pageCount) * WORLD_HEIGHT;

  const [rotatingAngleBadge, setRotatingAngleBadge] = useState<{
    id: string;
    angle: number;
  } | null>(null);

  const dragRef = useRef<{
    mode: 'move' | 'resize' | 'rotate';
    id: string;
    corner?: ResizeCorner;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRotation: number;
    centerClientX: number;
    centerClientY: number;
    startPointerAngle: number;
    aspectRatio: number;
    keepAspect: boolean;
  } | null>(null);

  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const textareaRefs = useRef(new Map<string, HTMLTextAreaElement>());

  useEffect(() => {
    if (!editingItemId) return;
    const el = textareaRefs.current.get(editingItemId);
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editingItemId]);

  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const scale = cameraRef.current.scale;

      if (d.mode === 'rotate') {
        const curPointerAngle =
          (Math.atan2(e.clientY - d.centerClientY, e.clientX - d.centerClientX) * 180) / Math.PI;
        const delta = curPointerAngle - d.startPointerAngle;
        const nextRot = snapAngleDeg(d.origRotation + delta, e.shiftKey);
        const clampedPos = clampRotatedBoxToSheet(
          d.origX,
          d.origY,
          d.origW,
          d.origH,
          nextRot,
          maxWorldY
        );
        setRotatingAngleBadge({ id: d.id, angle: Math.round(nextRot) });
        onUpdateItem(d.id, {
          x: clampedPos.x,
          y: clampedPos.y,
          rotation: nextRot,
        });
        return;
      }

      const dxWorld = (e.clientX - d.startClientX) / scale;
      const dyWorld = (e.clientY - d.startClientY) / scale;

      if (d.mode === 'move') {
        const clampedPos = clampRotatedBoxToSheet(
          d.origX + dxWorld,
          d.origY + dyWorld,
          d.origW,
          d.origH,
          d.origRotation,
          maxWorldY
        );
        onUpdateItem(d.id, { x: clampedPos.x, y: clampedPos.y });
        return;
      }

      if (d.mode === 'resize' && d.corner) {
        const rad = (d.origRotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const localDx = dxWorld * cos + dyWorld * sin;
        const localDy = -dxWorld * sin + dyWorld * cos;

        const minW = 60;
        const minH = 36;
        const signX = d.corner.includes('e') ? 1 : -1;
        const signY = d.corner.includes('s') ? 1 : -1;

        let nw = Math.max(minW, d.origW + signX * localDx);
        let nh = Math.max(minH, d.origH + signY * localDy);

        if (d.keepAspect) {
          nh = nw / d.aspectRatio;
        }

        // Ograniczenie maksymalnego rozmiaru do wymiarów arkusza
        const { halfW, halfH } = getRotatedHalfExtents(nw, nh, d.origRotation);
        if (halfW * 2 > WORLD_WIDTH) {
          const factor = WORLD_WIDTH / (halfW * 2);
          nw *= factor;
          nh *= factor;
        }
        if (halfH * 2 > maxWorldY) {
          const factor = maxWorldY / (halfH * 2);
          nw *= factor;
          nh *= factor;
        }

        const shiftLocalX = ((nw - d.origW) / 2) * signX;
        const shiftLocalY = ((nh - d.origH) / 2) * signY;
        const shiftWorldX = shiftLocalX * cos - shiftLocalY * sin;
        const shiftWorldY = shiftLocalX * sin + shiftLocalY * cos;

        const oldCx = d.origX + d.origW / 2;
        const oldCy = d.origY + d.origH / 2;
        const rawX = oldCx + shiftWorldX - nw / 2;
        const rawY = oldCy + shiftWorldY - nh / 2;

        const clampedPos = clampRotatedBoxToSheet(
          rawX,
          rawY,
          nw,
          nh,
          d.origRotation,
          maxWorldY
        );

        onUpdateItem(d.id, {
          x: clampedPos.x,
          y: clampedPos.y,
          width: round1(nw),
          height: round1(nh),
        });
      }
    };

    const onUp = () => {
      dragRef.current = null;
      setRotatingAngleBadge(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [maxWorldY, onUpdateItem]);

  const startMove = (e: PointerEvent, item: BoardItem) => {
    if (editingItemId === item.id) return;
    e.stopPropagation();
    onSelectItem(item.id);
    dragRef.current = {
      mode: 'move',
      id: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      origW: item.width,
      origH: item.height,
      origRotation: item.rotation ?? 0,
      centerClientX: 0,
      centerClientY: 0,
      startPointerAngle: 0,
      aspectRatio: item.width / Math.max(1, item.height),
      keepAspect: false,
    };
  };

  const startResize = (e: PointerEvent, item: BoardItem, corner: ResizeCorner) => {
    e.stopPropagation();
    onSelectItem(item.id);
    dragRef.current = {
      mode: 'resize',
      id: item.id,
      corner,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      origW: item.width,
      origH: item.height,
      origRotation: item.rotation ?? 0,
      centerClientX: 0,
      centerClientY: 0,
      startPointerAngle: 0,
      aspectRatio: item.width / Math.max(1, item.height),
      keepAspect: item.kind === 'image',
    };
  };

  const startRotate = (e: PointerEvent, item: BoardItem) => {
    e.stopPropagation();
    onSelectItem(item.id);
    const cam = cameraRef.current;
    const centerClientX = (item.x + item.width / 2) * cam.scale + cam.x;
    const centerClientY = (item.y + item.height / 2) * cam.scale + cam.y;
    const startPointerAngle =
      (Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * 180) / Math.PI;

    dragRef.current = {
      mode: 'rotate',
      id: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      origW: item.width,
      origH: item.height,
      origRotation: item.rotation ?? 0,
      centerClientX,
      centerClientY,
      startPointerAngle,
      aspectRatio: item.width / Math.max(1, item.height),
      keepAspect: false,
    };
  };

  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;

  const surfaceBg = isDark ? 'rgba(38, 39, 44, 0.96)' : 'rgba(255, 255, 255, 0.96)';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.1)';
  const textCol = isDark ? '#f4f4f5' : '#0f172a';
  const activeChipBg = isDark ? '#f4f4f5' : '#18181b';
  const activeChipText = isDark ? '#18181b' : '#ffffff';

  const invScale = 1 / camera.scale;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: isTextToolActive ? 'auto' : 'none',
        zIndex: 15,
        overflow: 'hidden',
      }}
      onPointerDown={(e) => {
        if (!isTextToolActive) return;
        onSelectItem(null);
        onStartEditing(null);
        const wx = (e.clientX - camera.x) / camera.scale;
        const wy = (e.clientY - camera.y) / camera.scale;
        if (wx >= 0 && wx <= WORLD_WIDTH && wy >= 0 && wy <= maxWorldY) {
          onCreateTextAt(wx, wy);
        }
      }}
    >
      <div
        ref={worldLayerRef}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: WORLD_WIDTH,
          height: maxWorldY,
          transformOrigin: '0 0',
          transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
          willChange: 'transform',
          pointerEvents: 'none',
        }}
      >
        {/* Pasek formatowania nad aktywnym polem tekstowym */}
        {selectedItem && selectedItem.kind === 'text' && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              left: clamp(selectedItem.x, 12, WORLD_WIDTH - 420),
              top: Math.max(12, selectedItem.y - 68 * invScale),
              transformOrigin: '0 100%',
              transform: `scale(${invScale})`,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '5px 8px',
              borderRadius: 12,
              background: surfaceBg,
              border: `1px solid ${borderCol}`,
              boxShadow: '0 8px 24px rgba(0,0,0,0.16)',
              backdropFilter: 'blur(12px)',
              pointerEvents: 'auto',
              zIndex: 25,
              fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
              fontSize: 12,
              color: textCol,
              whiteSpace: 'nowrap',
            }}
          >
            <select
              value={selectedItem.font_family ?? FONT_FAMILIES[0].value}
              onChange={(e) => onUpdateItem(selectedItem.id, { font_family: e.target.value })}
              style={{
                background: 'transparent',
                color: textCol,
                border: `1px solid ${borderCol}`,
                borderRadius: 7,
                padding: '3px 6px',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f.label} value={f.value} style={{ color: '#0f172a' }}>
                  {f.label}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={10}
              max={120}
              value={selectedItem.font_size ?? 20}
              onChange={(e) =>
                onUpdateItem(selectedItem.id, {
                  font_size: clamp(Number(e.target.value) || 20, 10, 120),
                })
              }
              title="Rozmiar czcionki"
              style={{
                width: 46,
                background: 'transparent',
                color: textCol,
                border: `1px solid ${borderCol}`,
                borderRadius: 7,
                padding: '3px 5px',
                fontSize: 12,
                textAlign: 'center',
              }}
            />

            <div style={{ width: 1, height: 18, background: borderCol, margin: '0 2px' }} />

            <button
              type="button"
              onClick={() => onUpdateItem(selectedItem.id, { bold: !selectedItem.bold })}
              style={{
                width: 26,
                height: 26,
                borderRadius: 7,
                border: 'none',
                fontWeight: 700,
                cursor: 'pointer',
                background: selectedItem.bold ? activeChipBg : 'transparent',
                color: selectedItem.bold ? activeChipText : textCol,
              }}
            >
              B
            </button>
            <button
              type="button"
              onClick={() => onUpdateItem(selectedItem.id, { italic: !selectedItem.italic })}
              style={{
                width: 26,
                height: 26,
                borderRadius: 7,
                border: 'none',
                fontStyle: 'italic',
                fontFamily: 'Georgia, serif',
                cursor: 'pointer',
                background: selectedItem.italic ? activeChipBg : 'transparent',
                color: selectedItem.italic ? activeChipText : textCol,
              }}
            >
              I
            </button>
            <button
              type="button"
              onClick={() => onUpdateItem(selectedItem.id, { underline: !selectedItem.underline })}
              style={{
                width: 26,
                height: 26,
                borderRadius: 7,
                border: 'none',
                textDecoration: 'underline',
                cursor: 'pointer',
                background: selectedItem.underline ? activeChipBg : 'transparent',
                color: selectedItem.underline ? activeChipText : textCol,
              }}
            >
              U
            </button>

            <div style={{ width: 1, height: 18, background: borderCol, margin: '0 2px' }} />

            {(['left', 'center', 'right', 'justify'] as TextAlignMode[]).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => onUpdateItem(selectedItem.id, { text_align: align })}
                title={`Wyrównaj: ${align}`}
                style={{
                  padding: '0 6px',
                  height: 26,
                  borderRadius: 7,
                  border: 'none',
                  fontSize: 11,
                  cursor: 'pointer',
                  background:
                    (selectedItem.text_align ?? 'left') === align ? activeChipBg : 'transparent',
                  color: (selectedItem.text_align ?? 'left') === align ? activeChipText : textCol,
                }}
              >
                {align === 'left' ? 'L' : align === 'center' ? 'C' : align === 'right' ? 'P' : 'J'}
              </button>
            ))}

            <input
              type="color"
              value={selectedItem.color ?? '#18181b'}
              onChange={(e) => onUpdateItem(selectedItem.id, { color: e.target.value })}
              title="Kolor tekstu"
              style={{
                width: 24,
                height: 24,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                padding: 0,
              }}
            />

            {(selectedItem.rotation ?? 0) !== 0 && (
              <button
                type="button"
                onClick={() => onUpdateItem(selectedItem.id, { rotation: 0 })}
                title="Resetuj obrót do 0°"
                style={{
                  padding: '0 6px',
                  height: 26,
                  borderRadius: 7,
                  border: `1px solid ${borderCol}`,
                  background: 'transparent',
                  color: textCol,
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                {Math.round(selectedItem.rotation ?? 0)}°
              </button>
            )}

            <button
              type="button"
              onClick={() => onDeleteItem(selectedItem.id)}
              title="Usuń pole tekstowe"
              style={{
                padding: '0 7px',
                height: 26,
                borderRadius: 7,
                border: 'none',
                background: 'transparent',
                color: '#ef4444',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Pasek nad zaznaczonym zdjęciem */}
        {selectedItem && selectedItem.kind === 'image' && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              left: clamp(selectedItem.x, 12, WORLD_WIDTH - 220),
              top: Math.max(12, selectedItem.y - 62 * invScale),
              transformOrigin: '0 100%',
              transform: `scale(${invScale})`,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 10px',
              borderRadius: 10,
              background: surfaceBg,
              border: `1px solid ${borderCol}`,
              boxShadow: '0 6px 18px rgba(0,0,0,0.16)',
              pointerEvents: 'auto',
              zIndex: 25,
              fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
            }}
          >
            <span style={{ fontSize: 11, color: textCol, opacity: 0.75 }}>Obraz</span>
            {(selectedItem.rotation ?? 0) !== 0 && (
              <button
                type="button"
                onClick={() => onUpdateItem(selectedItem.id, { rotation: 0 })}
                title="Resetuj obrót do 0°"
                style={{
                  padding: '2px 6px',
                  borderRadius: 6,
                  border: `1px solid ${borderCol}`,
                  background: 'transparent',
                  color: textCol,
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                {Math.round(selectedItem.rotation ?? 0)}°
              </button>
            )}
            <button
              type="button"
              onClick={() => onDeleteItem(selectedItem.id)}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#ef4444',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Usuń
            </button>
          </div>
        )}

        {/* Wszystkie elementy (obrazy i pola tekstowe) */}
        {items.map((item) => {
          const isSelected = item.id === selectedItemId;
          const isEditing = item.id === editingItemId;
          const rot = item.rotation ?? 0;

          const resolvedTextColor =
            isDark && (item.color === '#18181b' || item.color === '#000000')
              ? '#f4f4f5'
              : (item.color ?? '#18181b');

          const handleSize = 11 * invScale;
          const handleOffset = -5.5 * invScale;

          return (
            <div
              key={item.id}
              onPointerDown={(e) => startMove(e, item)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (item.kind === 'text') {
                  onSelectItem(item.id);
                  onStartEditing(item.id);
                }
              }}
              style={{
                position: 'absolute',
                left: item.x,
                top: item.y,
                width: item.width,
                height: item.height,
                transformOrigin: '50% 50%',
                transform: rot !== 0 ? `rotate(${rot}deg)` : undefined,
                pointerEvents: 'auto',
                cursor: isEditing ? 'text' : 'move',
                border: isSelected
                  ? `${1.5 * invScale}px solid #2563eb`
                  : `${1 * invScale}px solid transparent`,
                borderRadius: 6 * invScale,
                boxSizing: 'border-box',
              }}
            >
              {item.kind === 'image' && item.image_url && (
                <img
                  src={item.image_url}
                  alt=""
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    pointerEvents: 'none',
                    borderRadius: 4 * invScale,
                  }}
                />
              )}

              {item.kind === 'text' &&
                (isEditing ? (
                  <textarea
                    ref={(el) => {
                      if (el) textareaRefs.current.set(item.id, el);
                      else textareaRefs.current.delete(item.id);
                    }}
                    value={item.content ?? ''}
                    placeholder="Wpisz tekst..."
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) => onUpdateItem(item.id, { content: e.target.value })}
                    onBlur={() => onStartEditing(null)}
                    style={{
                      width: '100%',
                      height: '100%',
                      resize: 'none',
                      border: 'none',
                      outline: 'none',
                      background: isDark ? 'rgba(24,24,27,0.55)' : 'rgba(255,255,255,0.75)',
                      color: resolvedTextColor,
                      fontFamily: item.font_family ?? FONT_FAMILIES[0].value,
                      fontSize: item.font_size ?? 20,
                      fontWeight: item.bold ? 700 : 400,
                      fontStyle: item.italic ? 'italic' : 'normal',
                      textDecoration: item.underline ? 'underline' : 'none',
                      textAlign: item.text_align ?? 'left',
                      lineHeight: 1.35,
                      padding: 6,
                      boxSizing: 'border-box',
                      borderRadius: 4 * invScale,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      color: resolvedTextColor,
                      fontFamily: item.font_family ?? FONT_FAMILIES[0].value,
                      fontSize: item.font_size ?? 20,
                      fontWeight: item.bold ? 700 : 400,
                      fontStyle: item.italic ? 'italic' : 'normal',
                      textDecoration: item.underline ? 'underline' : 'none',
                      textAlign: item.text_align ?? 'left',
                      lineHeight: 1.35,
                      padding: 6,
                      boxSizing: 'border-box',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      overflow: 'hidden',
                    }}
                  >
                    {item.content ||
                      (isSelected ? (
                        <span style={{ opacity: 0.45, fontStyle: 'italic' }}>
                          Kliknij dwukrotnie, aby pisać...
                        </span>
                      ) : null)}
                  </div>
                ))}

              {/* Uchwyt obrotu nad zaznaczonym obiektem */}
              {isSelected && (
                <>
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: -22 * invScale,
                      width: 1.5 * invScale,
                      height: 22 * invScale,
                      background: '#2563eb',
                      transform: 'translateX(-50%)',
                      pointerEvents: 'none',
                    }}
                  />
                  <div
                    onPointerDown={(e) => startRotate(e, item)}
                    title="Obróć (przyciąganie co 45°, Shift = co 15°)"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: -32 * invScale,
                      width: 16 * invScale,
                      height: 16 * invScale,
                      transform: 'translateX(-50%)',
                      borderRadius: '50%',
                      background: '#ffffff',
                      border: `${2 * invScale}px solid #2563eb`,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                      cursor: 'grab',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: 4 * invScale,
                        height: 4 * invScale,
                        borderRadius: '50%',
                        background: '#2563eb',
                      }}
                    />
                  </div>

                  {rotatingAngleBadge?.id === item.id && (
                    <div
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: -58 * invScale,
                        transform: `translateX(-50%) scale(${invScale})`,
                        transformOrigin: '50% 100%',
                        padding: '2px 7px',
                        borderRadius: 6,
                        background: '#1e293b',
                        color: '#ffffff',
                        fontSize: 11,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        pointerEvents: 'none',
                      }}
                    >
                      {rotatingAngleBadge.angle}°
                    </div>
                  )}
                </>
              )}

              {/* 4 uchwyty zmiany rozmiaru na rogach */}
              {isSelected &&
                (['nw', 'ne', 'se', 'sw'] as ResizeCorner[]).map((corner) => {
                  const isNorth = corner.includes('n');
                  const isWest = corner.includes('w');
                  return (
                    <div
                      key={corner}
                      onPointerDown={(e) => startResize(e, item, corner)}
                      style={{
                        position: 'absolute',
                        width: handleSize,
                        height: handleSize,
                        borderRadius: '50%',
                        background: '#ffffff',
                        border: `${2 * invScale}px solid #2563eb`,
                        top: isNorth ? handleOffset : undefined,
                        bottom: !isNorth ? handleOffset : undefined,
                        left: isWest ? handleOffset : undefined,
                        right: !isWest ? handleOffset : undefined,
                        cursor:
                          corner === 'nw' || corner === 'se' ? 'nwse-resize' : 'nesw-resize',
                      }}
                    />
                  );
                })}
            </div>
          );
        })}
      </div>
    </div>
  );
}