import { useEffect, useRef, type MutableRefObject, type PointerEvent, type RefObject } from 'react';
import {
  clamp,
  MAX_SCALE,
  MIN_SCALE,
  newId,
  PEN_PALM_MS,
  round1,
  SEND_INTERVAL_MS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type BoardItem,
  type BoardTheme,
  type Camera,
  type LineStyle,
  type Point,
  type Stroke,
} from '../types';
import { applyCamera, screenToWorld } from './camera';
import { strokeHitsCircle } from './hitTest';
import { paintPath, paintPathTail, type EraserCursor } from './render';
import {
  cloneStroke,
  extractShapeVertices,
  getSelectionBBox,
  hitTestHandle,
  hitTestRotateHandle,
  hitTestVertexHandle,
  isPointInBBox,
  pickTopStrokeAt,
  rotateStrokeFromOrig,
  selectStrokesInLasso,
  transformStrokeByHandle,
  translateStrokeFromOrig,
  updateSingleShapeVertex,
  type BBox,
  type HandleId,
  type SnapGuide,
} from './selection';
import { buildShapePoints, detectShape, updateSnappedShape, type DetectedShape } from './shapes';

export type ActiveTool = 'pen' | 'highlighter' | 'eraser' | 'lasso' | 'text';

function pointInPolygon(pt: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x,
      yi = poly[i].y;
    const xj = poly[j].x,
      yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getRotatedItemCorners(item: BoardItem): Point[] {
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height / 2;
  const rad = ((item.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = item.width / 2;
  const hh = item.height / 2;

  const localCorners = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];

  return localCorners.map((lc) => ({
    x: cx + lc.x * cos - lc.y * sin,
    y: cy + lc.x * sin + lc.y * cos,
  }));
}

function getItemBBox(item: BoardItem): BBox {
  const corners = getRotatedItemCorners(item);
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const c of corners) {
    if (c.x < x0) x0 = c.x;
    if (c.y < y0) y0 = c.y;
    if (c.x > x1) x1 = c.x;
    if (c.y > y1) y1 = c.y;
  }
  return { x0, y0, x1, y1 };
}

function clampRotatedItemToSheet(
  x: number,
  y: number,
  width: number,
  height: number,
  rotationDeg: number,
  maxWorldY: number
): { x: number; y: number } {
  const rad = (rotationDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const halfW = (width * absCos + height * absSin) / 2;
  const halfH = (width * absSin + height * absCos) / 2;

  const cx = x + width / 2;
  const cy = y + height / 2;

  const clampedCx = clamp(
    cx,
    Math.min(halfW, WORLD_WIDTH / 2),
    Math.max(WORLD_WIDTH - halfW, WORLD_WIDTH / 2)
  );
  const clampedCy = clamp(
    cy,
    Math.min(halfH, maxWorldY / 2),
    Math.max(maxWorldY - halfH, maxWorldY / 2)
  );

  return {
    x: round1(clampedCx - width / 2),
    y: round1(clampedCy - height / 2),
  };
}

/** Przycina pojedynczą lub grupę kresek po obrocie, aby nie wyjechała poza pole pisania */
function clampRotatedStrokesToSheet(strokes: Stroke[], maxWorldY: number) {
  if (strokes.length === 0) return;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  for (const s of strokes) {
    const pad = s.width / 2;
    for (const p of s.points) {
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
  }

  let shiftX = 0;
  let shiftY = 0;
  if (minX < 0) shiftX = -minX;
  else if (maxX > WORLD_WIDTH) shiftX = WORLD_WIDTH - maxX;

  if (minY < 0) shiftY = -minY;
  else if (maxY > maxWorldY) shiftY = maxWorldY - maxY;

  if (Math.abs(shiftX) < 0.01 && Math.abs(shiftY) < 0.01) return;

  for (const s of strokes) {
    for (let i = 0; i < s.points.length; i++) {
      s.points[i] = {
        x: round1(clamp(s.points[i].x + shiftX, 0, WORLD_WIDTH)),
        y: round1(clamp(s.points[i].y + shiftY, 0, maxWorldY)),
      };
    }
    s.bb = undefined;
  }
}

export function getCombinedSelectionBBox(
  strokes: Stroke[],
  selectedStrokeIds: Set<string>,
  items: BoardItem[],
  selectedItemIds: Set<string>
): BBox | null {
  const strokeBox = getSelectionBBox(strokes, selectedStrokeIds);
  let x0 = strokeBox ? strokeBox.x0 : Infinity;
  let y0 = strokeBox ? strokeBox.y0 : Infinity;
  let x1 = strokeBox ? strokeBox.x1 : -Infinity;
  let y1 = strokeBox ? strokeBox.y1 : -Infinity;
  let hasAny = Boolean(strokeBox);

  for (const it of items) {
    if (!selectedItemIds.has(it.id)) continue;
    const b = getItemBBox(it);
    if (b.x0 < x0) x0 = b.x0;
    if (b.y0 < y0) y0 = b.y0;
    if (b.x1 > x1) x1 = b.x1;
    if (b.y1 > y1) y1 = b.y1;
    hasAny = true;
  }

  return hasAny ? { x0, y0, x1, y1 } : null;
}

type UsePointerInputParams = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  worldLayerRef?: RefObject<HTMLDivElement | null>;
  cameraRef: MutableRefObject<Camera>;
  dprRef: MutableRefObject<number>;
  themeRef?: MutableRefObject<BoardTheme>;
  pageCountRef?: MutableRefObject<number>;
  strokesRef: MutableRefObject<Stroke[]>;
  boardItemsRef?: MutableRefObject<BoardItem[]>;
  knownRef: MutableRefObject<Set<string>>;
  currentRef: MutableRefObject<Stroke | null>;
  eraserCursorRef: MutableRefObject<EraserCursor | null>;
  lassoPointsRef: MutableRefObject<Point[] | null>;
  selectedIdsRef: MutableRefObject<Set<string>>;
  selectedGroupItemIdsRef?: MutableRefObject<Set<string>>;
  snapGuidesRef: MutableRefObject<SnapGuide[]>;
  activeTool: ActiveTool;
  color: string;
  width: number;
  lineStyle: LineStyle;
  stabilization: number;
  shapeSnap: boolean;
  eraserRadius: number;
  vertexEditMode: boolean;
  onCanvasInteract?: () => void;
  onSelectionChange: (ids: Set<string>) => void;
  onSelectionTransform?: () => void;
  onUpdateBoardItem?: (id: string, patch: Partial<BoardItem>) => void;
  onCreateTextAt?: (worldX: number, worldY: number) => void;
  scheduleRedraw: () => void;
  send: (event: string, payload: Record<string, unknown>) => void;
  saveStrokeToDb: (stroke: Stroke) => void;
  commitTransform: (before: Stroke[], after: Stroke[]) => void;
  eraseStrokes: (sids: string[]) => void;
  dbg: (msg: string) => void;
};

export function usePointerInput({
  canvasRef,
  worldLayerRef,
  cameraRef,
  dprRef,
  themeRef,
  pageCountRef,
  strokesRef,
  boardItemsRef,
  knownRef,
  currentRef,
  eraserCursorRef,
  lassoPointsRef,
  selectedIdsRef,
  selectedGroupItemIdsRef,
  snapGuidesRef,
  activeTool,
  color,
  width,
  lineStyle,
  stabilization,
  shapeSnap,
  eraserRadius,
  vertexEditMode,
  onCanvasInteract,
  onSelectionChange,
  onSelectionTransform,
  onUpdateBoardItem,
  onCreateTextAt,
  scheduleRedraw,
  send,
  saveStrokeToDb,
  commitTransform,
  eraseStrokes,
  dbg,
}: UsePointerInputParams) {
  const toolRef = useRef({
    activeTool,
    color,
    width,
    lineStyle,
    stabilization,
    shapeSnap,
    eraserRadius,
    vertexEditMode,
  });
  toolRef.current = {
    activeTool,
    color,
    width,
    lineStyle,
    stabilization,
    shapeSnap,
    eraserRadius,
    vertexEditMode,
  };

  const fallbackGroupItemsRef = useRef<Set<string>>(new Set());
  const groupItemIdsRef = selectedGroupItemIdsRef ?? fallbackGroupItemsRef;

  useEffect(() => {
    if (activeTool !== 'eraser' && eraserCursorRef.current) {
      eraserCursorRef.current = null;
      scheduleRedraw();
    }
    if (
      activeTool !== 'lasso' &&
      (selectedIdsRef.current.size > 0 || groupItemIdsRef.current.size > 0)
    ) {
      const empty = new Set<string>();
      selectedIdsRef.current = empty;
      groupItemIdsRef.current = new Set<string>();
      onSelectionChange(empty);
      scheduleRedraw();
    }
  }, [activeTool]);

  const drawingPointerRef = useRef<number | null>(null);
  const drawingTypeRef = useRef<string>('');
  const sentCountRef = useRef(0);
  const flushTimerRef = useRef<number | null>(null);
  const lastPenTimeRef = useRef(0);
  const movesRef = useRef(0);
  const lastUpTimeRef = useRef(0);

  const smoothPosRef = useRef<Point | null>(null);
  const shapeHoldTimerRef = useRef<number | null>(null);
  const snappedBaseShapeRef = useRef<DetectedShape | null>(null);
  const snappedCurrentShapeRef = useRef<DetectedShape | null>(null);

  const isDrawingRef = useRef(false);
  const isErasingRef = useRef(false);
  const isPanningRef = useRef(false);
  const lastPanRef = useRef<Point | null>(null);
  const spacePressedRef = useRef(false);
  const activePointers = useRef(new Map<number, Point>());
  const lastPinchDist = useRef<number | null>(null);

  const lassoModeRef = useRef<
    'none' | 'drawing' | 'moving' | 'resizing' | 'rotating' | 'dragging-vertex'
  >('none');
  const transformOrigRef = useRef<Stroke[]>([]);
  const transformOrigItemsRef = useRef<BoardItem[]>([]);
  const transformOrigBoxRef = useRef<BBox | null>(null);
  const activeHandleRef = useRef<HandleId | null>(null);
  const activeVertexRef = useRef<{ sid: string; index: number } | null>(null);
  const rotatePivotRef = useRef<Point | null>(null);
  const rotateStartAngleRef = useRef<number>(0);
  const transformStartWorldRef = useRef<Point | null>(null);

  const syncWorldLayerDom = () => {
    const el = worldLayerRef?.current;
    if (!el) return;
    const cam = cameraRef.current;
    el.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`;
  };

  const penRecentlyUsed = () => Date.now() - lastPenTimeRef.current < PEN_PALM_MS;

  const getMaxWorldY = () => Math.max(1, pageCountRef?.current ?? 1) * WORLD_HEIGHT;

  const isInsideSheet = (p: Point) =>
    p.x >= 0 && p.x <= WORLD_WIDTH && p.y >= 0 && p.y <= getMaxWorldY();

  const clampToSheet = (p: Point): Point => ({
    x: round1(clamp(p.x, 0, WORLD_WIDTH)),
    y: round1(clamp(p.y, 0, getMaxWorldY())),
  });

  const clearShapeHoldTimer = () => {
    if (shapeHoldTimerRef.current !== null) {
      clearTimeout(shapeHoldTimerRef.current);
      shapeHoldTimerRef.current = null;
    }
  };

  const trySnapCurrentStroke = () => {
    const s = currentRef.current;
    if (!s || snappedBaseShapeRef.current || s.highlighter) return;
    const detected = detectShape(s.points);
    if (!detected) return;

    snappedBaseShapeRef.current = detected;
    snappedCurrentShapeRef.current = detected;
    s.shape = detected;
    s.points = buildShapePoints(detected);
    s.bb = undefined;
    scheduleRedraw();
  };

  const scheduleShapeHold = () => {
    clearShapeHoldTimer();
    if (!toolRef.current.shapeSnap || snappedBaseShapeRef.current) return;
    shapeHoldTimerRef.current = window.setTimeout(() => {
      shapeHoldTimerRef.current = null;
      trySnapCurrentStroke();
    }, 420);
  };

  const eraseAt = (p: Point, radius: number) => {
    const hitSids: string[] = [];
    for (const s of strokesRef.current) {
      if (strokeHitsCircle(s, p, radius)) {
        hitSids.push(s.sid);
      }
    }
    if (hitSids.length > 0) eraseStrokes(hitSids);
  };

  const flushLive = () => {
    flushTimerRef.current = null;
    const s = currentRef.current;
    if (!s || s.points.length <= sentCountRef.current) return;
    const start = Math.max(sentCountRef.current - 1, 0);
    send('seg', {
      sid: s.sid,
      color: s.color,
      width: s.width,
      style: s.style ?? 'solid',
      highlighter: Boolean(s.highlighter),
      pts: s.points.slice(start),
    });
    sentCountRef.current = s.points.length;
  };

  const endStroke = (cancel: boolean) => {
    const s = currentRef.current;
    isDrawingRef.current = false;
    drawingPointerRef.current = null;
    drawingTypeRef.current = '';
    currentRef.current = null;
    smoothPosRef.current = null;
    snappedBaseShapeRef.current = null;
    snappedCurrentShapeRef.current = null;
    sentCountRef.current = 0;
    clearShapeHoldTimer();

    if (flushTimerRef.current !== null) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (!s) return;

    if (cancel) {
      send('cancel', { sid: s.sid });
      scheduleRedraw();
      return;
    }

    strokesRef.current.push(s);
    knownRef.current.add(s.sid);
    scheduleRedraw();

    try {
      send('end', {
        sid: s.sid,
        color: s.color,
        width: s.width,
        style: s.style ?? 'solid',
        highlighter: Boolean(s.highlighter),
        shape: s.shape ?? null,
        points: s.points,
      });
      saveStrokeToDb(s);
    } catch (err) {
      console.error('Błąd wysyłki kreski:', err);
    }
  };

  const startStroke = (e: PointerEvent<HTMLCanvasElement>) => {
    if (isDrawingRef.current) endStroke(false);

    const rawP = screenToWorld(e.clientX, e.clientY, cameraRef.current);
    if (!isInsideSheet(rawP)) return;

    const p = clampToSheet(rawP);
    const { activeTool: curTool, color: curColor, width: curWidth, lineStyle: curStyle } = toolRef.current;
    const isHl = curTool === 'highlighter';

    const stroke: Stroke = {
      sid: newId(),
      points: [p, { ...p }],
      color: curColor,
      width: isHl ? Math.max(14, curWidth * 3) : curWidth,
      style: isHl ? 'solid' : curStyle,
      highlighter: isHl,
    };

    currentRef.current = stroke;
    smoothPosRef.current = { ...p };
    snappedBaseShapeRef.current = null;
    snappedCurrentShapeRef.current = null;
    drawingPointerRef.current = e.pointerId;
    drawingTypeRef.current = e.pointerType;
    isDrawingRef.current = true;
    sentCountRef.current = 0;
    movesRef.current = 0;

    if ((stroke.style ?? 'solid') === 'solid' && !isHl) {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        applyCamera(ctx, cameraRef.current, dprRef.current);
        paintPath(ctx, stroke.points, stroke.color, stroke.width, 'solid', themeRef?.current ?? 'light', false);
      }
    } else {
      scheduleRedraw();
    }
    scheduleShapeHold();
  };

  const belongsToStroke = (e: PointerEvent<HTMLCanvasElement>) =>
    e.pointerId === drawingPointerRef.current ||
    (e.pointerType === 'pen' && drawingTypeRef.current === 'pen');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        spacePressedRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spacePressedRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prevent = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    const names = ['touchstart', 'touchmove', 'touchend'] as const;
    names.forEach((n) => canvas.addEventListener(n, prevent, { passive: false }));
    return () => names.forEach((n) => canvas.removeEventListener(n, prevent));
  }, [canvasRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cam = cameraRef.current;
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      const newScale = clamp(cam.scale * Math.exp(-dy * 0.0015), MIN_SCALE, MAX_SCALE);
      const k = newScale / cam.scale;
      cam.x = e.clientX - (e.clientX - cam.x) * k;
      cam.y = e.clientY - (e.clientY - cam.y) * k;
      cam.scale = newScale;
      syncWorldLayerDom();
      onSelectionTransform?.();
      scheduleRedraw();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [canvasRef]);

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const isPen = e.pointerType === 'pen';
    if (isPen) lastPenTimeRef.current = Date.now();
    dbg(
      `↓ ${e.pointerType} id=${e.pointerId} btn=${e.button} prim=${e.isPrimary} ` +
        `po ${Date.now() - lastUpTimeRef.current}ms od ostatniego ↑`
    );

    if (e.pointerType === 'touch' && penRecentlyUsed()) {
      dbg('   pomijam: dłoń przy rysiku');
      return;
    }

    onCanvasInteract?.();

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* nic */
    }

    if (!isPen) {
      if (e.isPrimary) activePointers.current.clear();
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const n = activePointers.current.size;

      if (n >= 2) {
        dbg(`   gest dwoma palcami (n=${n})`);
        endStroke(true);
        isErasingRef.current = false;
        eraserCursorRef.current = null;
        lassoPointsRef.current = null;
        lassoModeRef.current = 'none';
        if (n === 2) {
          const [a, b] = Array.from(activePointers.current.values());
          lastPinchDist.current = Math.hypot(a.x - b.x, a.y - b.y);
          lastPanRef.current = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        }
        scheduleRedraw();
        return;
      }
    }

    if (
      (!isPen && spacePressedRef.current) ||
      (e.pointerType === 'mouse' && (e.button === 1 || e.button === 2))
    ) {
      dbg('   przesuwanie');
      isPanningRef.current = true;
      lastPanRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    if (e.pointerType === 'mouse' && e.button !== 0) {
      dbg('   pomijam: nie lewy przycisk');
      return;
    }

    const curTool = toolRef.current.activeTool;
    const p = screenToWorld(e.clientX, e.clientY, cameraRef.current);

    if (curTool === 'text') {
      if (isInsideSheet(p)) {
        onCreateTextAt?.(round1(p.x), round1(p.y));
      }
      return;
    }

    if (curTool === 'eraser') {
      isErasingRef.current = true;
      drawingPointerRef.current = e.pointerId;
      drawingTypeRef.current = e.pointerType;
      const r = toolRef.current.eraserRadius;
      eraserCursorRef.current = { x: p.x, y: p.y, radius: r };
      eraseAt(p, r);
      scheduleRedraw();
      return;
    }

    if (curTool === 'lasso') {
      drawingPointerRef.current = e.pointerId;
      drawingTypeRef.current = e.pointerType;

      const items = boardItemsRef?.current ?? [];
      const selectedList = strokesRef.current.filter((s) => selectedIdsRef.current.has(s.sid));
      const selectedItemsList = items.filter((it) => groupItemIdsRef.current.has(it.id));
      const box = getCombinedSelectionBBox(
        strokesRef.current,
        selectedIdsRef.current,
        items,
        groupItemIdsRef.current
      );

      if (
        toolRef.current.vertexEditMode &&
        selectedList.length === 1 &&
        selectedItemsList.length === 0
      ) {
        const single = selectedList[0];
        const vIdx = hitTestVertexHandle(single, p, 14 / cameraRef.current.scale);
        if (vIdx !== null) {
          lassoModeRef.current = 'dragging-vertex';
          activeVertexRef.current = { sid: single.sid, index: vIdx };
          transformOrigRef.current = [cloneStroke(single)];
          transformStartWorldRef.current = p;
          return;
        }
      }

      if (box) {
        if (!toolRef.current.vertexEditMode) {
          if (hitTestRotateHandle(box, p, cameraRef.current.scale, 16 / cameraRef.current.scale)) {
            lassoModeRef.current = 'rotating';
            const pivot = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
            rotatePivotRef.current = pivot;
            rotateStartAngleRef.current = Math.atan2(p.y - pivot.y, p.x - pivot.x);
            transformOrigBoxRef.current = box;
            transformOrigRef.current = selectedList.map((s) => cloneStroke(s));
            transformOrigItemsRef.current = selectedItemsList.map((it) => ({ ...it }));
            transformStartWorldRef.current = p;
            return;
          }

          const handle = hitTestHandle(box, p, 14 / cameraRef.current.scale);
          if (handle) {
            lassoModeRef.current = 'resizing';
            activeHandleRef.current = handle;
            transformOrigBoxRef.current = box;
            transformOrigRef.current = selectedList.map((s) => cloneStroke(s));
            transformOrigItemsRef.current = selectedItemsList.map((it) => ({ ...it }));
            transformStartWorldRef.current = p;
            return;
          }
        }

        if (isPointInBBox(p, box, 6 / cameraRef.current.scale)) {
          lassoModeRef.current = 'moving';
          transformOrigBoxRef.current = box;
          transformOrigRef.current = selectedList.map((s) => cloneStroke(s));
          transformOrigItemsRef.current = selectedItemsList.map((it) => ({ ...it }));
          transformStartWorldRef.current = p;
          return;
        }
      }

      lassoModeRef.current = 'drawing';
      lassoPointsRef.current = [p];
      if (selectedIdsRef.current.size > 0 || groupItemIdsRef.current.size > 0) {
        const empty = new Set<string>();
        selectedIdsRef.current = empty;
        groupItemIdsRef.current = new Set<string>();
        onSelectionChange(empty);
      }
      scheduleRedraw();
      return;
    }

    startStroke(e);
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const isPen = e.pointerType === 'pen';
    if (isPen) lastPenTimeRef.current = Date.now();
    else if (e.pointerType === 'touch' && penRecentlyUsed()) return;

    if (!isPen && activePointers.current.has(e.pointerId)) {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (!isPen && activePointers.current.size === 2) {
      const [a, b] = Array.from(activePointers.current.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const last = lastPanRef.current;
      const lastDist = lastPinchDist.current;

      if (last && lastDist) {
        const cam = cameraRef.current;
        const newScale = clamp((cam.scale * dist) / lastDist, MIN_SCALE, MAX_SCALE);
        const k = newScale / cam.scale;
        cam.x = center.x - (center.x - cam.x) * k + (center.x - last.x);
        cam.y = center.y - (center.y - cam.y) * k + (center.y - last.y);
        cam.scale = newScale;
        syncWorldLayerDom();
        onSelectionTransform?.();
        scheduleRedraw();
      }
      lastPinchDist.current = dist;
      lastPanRef.current = center;
      return;
    }

    if (!isPen && isPanningRef.current && lastPanRef.current) {
      cameraRef.current.x += e.clientX - lastPanRef.current.x;
      cameraRef.current.y += e.clientY - lastPanRef.current.y;
      lastPanRef.current = { x: e.clientX, y: e.clientY };
      syncWorldLayerDom();
      onSelectionTransform?.();
      scheduleRedraw();
      return;
    }

    const curTool = toolRef.current.activeTool;

    if (curTool === 'eraser') {
      if (isErasingRef.current && belongsToStroke(e)) {
        const r = toolRef.current.eraserRadius;
        const p = screenToWorld(e.clientX, e.clientY, cameraRef.current);
        eraserCursorRef.current = { x: p.x, y: p.y, radius: r };
        const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
        const events = [...coalesced, e.nativeEvent];
        for (const ev of events) {
          eraseAt(screenToWorld(ev.clientX, ev.clientY, cameraRef.current), r);
        }
        scheduleRedraw();
      }
      return;
    }

    if (curTool === 'lasso' && lassoModeRef.current !== 'none' && belongsToStroke(e)) {
      const p = screenToWorld(e.clientX, e.clientY, cameraRef.current);
      const maxY = getMaxWorldY();

      if (lassoModeRef.current === 'drawing' && lassoPointsRef.current) {
        const last = lassoPointsRef.current[lassoPointsRef.current.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) >= 3 / cameraRef.current.scale) {
          lassoPointsRef.current.push(p);
          scheduleRedraw();
        }
        return;
      }

      if (lassoModeRef.current === 'dragging-vertex' && activeVertexRef.current) {
      const { sid, index } = activeVertexRef.current;
      const target = strokesRef.current.find((s) => s.sid === sid);
      if (target) {
        const clampedP = clampToSheet(p);
        let snapped: Point = clampedP;
        const guides: SnapGuide[] = [];

        if (toolRef.current.shapeSnap) {
          const verts = extractShapeVertices(target).vertices;
          const snapTol = 12 / cameraRef.current.scale;
          let snappedX = false;
          let snappedY = false;

          for (let i = 0; i < verts.length; i++) {
            if (i === index) continue;
            const other = verts[i];

            if (!snappedX && Math.abs(clampedP.x - other.x) <= snapTol) {
              snapped = { ...snapped, x: other.x };
              snappedX = true;
              guides.push({
                from: { x: other.x, y: Math.min(other.y, snapped.y) - 40 },
                to: { x: other.x, y: Math.max(other.y, snapped.y) + 40 },
              });
            }
            if (!snappedY && Math.abs(clampedP.y - other.y) <= snapTol) {
              snapped = { ...snapped, y: other.y };
              snappedY = true;
              guides.push({
                from: { x: Math.min(other.x, snapped.x) - 40, y: other.y },
                to: { x: Math.max(other.x, snapped.x) + 40, y: other.y },
              });
            }
          }

          if (!snappedX && !snappedY && verts.length >= 2) {
            const anchor = verts[(index - 1 + verts.length) % verts.length];
            const dx = clampedP.x - anchor.x;
            const dy = clampedP.y - anchor.y;
            const len = Math.hypot(dx, dy);
            if (len >= 12) {
              const angle = Math.atan2(dy, dx);
              const step = Math.PI / 4;
              const nearest = Math.round(angle / step) * step;
              if (Math.abs(angle - nearest) <= (6 * Math.PI) / 180) {
                snapped = clampToSheet({
                  x: round1(anchor.x + Math.cos(nearest) * len),
                  y: round1(anchor.y + Math.sin(nearest) * len),
                });
              }
            }
          }
        }

        snapGuidesRef.current = guides;
        updateSingleShapeVertex(target, index, snapped);
        onSelectionTransform?.();
        scheduleRedraw();
      }
      return;
}

      if (lassoModeRef.current === 'rotating' && rotatePivotRef.current) {
        const pivot = rotatePivotRef.current;
        const curAngle = Math.atan2(p.y - pivot.y, p.x - pivot.x);
        let deltaAngle = curAngle - rotateStartAngleRef.current;

        const snapStep = e.shiftKey ? Math.PI / 12 : Math.PI / 4;
        const snapThreshold = ((e.shiftKey ? 3.5 : 2.5) * Math.PI) / 180;
        const nearest = Math.round(deltaAngle / snapStep) * snapStep;
        if (Math.abs(deltaAngle - nearest) <= snapThreshold) {
          deltaAngle = nearest;
        }

        const origById = new Map(transformOrigRef.current.map((s) => [s.sid, s]));
        const rotatedStrokes: Stroke[] = [];
        for (const s of strokesRef.current) {
          const orig = origById.get(s.sid);
          if (!orig) continue;
          rotateStrokeFromOrig(s, orig, pivot, deltaAngle);
          rotatedStrokes.push(s);
        }
        // Zabezpieczenie przed wyjechaniem obróconym kształtem poza pole pisania
        clampRotatedStrokesToSheet(rotatedStrokes, maxY);

        const cos = Math.cos(deltaAngle);
        const sin = Math.sin(deltaAngle);
        const deltaDeg = (deltaAngle * 180) / Math.PI;
        for (const origIt of transformOrigItemsRef.current) {
          const ocx = origIt.x + origIt.width / 2;
          const ocy = origIt.y + origIt.height / 2;
          const dx = ocx - pivot.x;
          const dy = ocy - pivot.y;
          const ncx = pivot.x + dx * cos - dy * sin;
          const ncy = pivot.y + dx * sin + dy * cos;

          let nextRot = ((origIt.rotation ?? 0) + deltaDeg) % 360;
          if (nextRot > 180) nextRot -= 360;
          if (nextRot <= -180) nextRot += 360;

          const clampedPos = clampRotatedItemToSheet(
            ncx - origIt.width / 2,
            ncy - origIt.height / 2,
            origIt.width,
            origIt.height,
            nextRot,
            maxY
          );

          onUpdateBoardItem?.(origIt.id, {
            x: clampedPos.x,
            y: clampedPos.y,
            rotation: round1(nextRot),
          });
        }

        onSelectionTransform?.();
        scheduleRedraw();
        return;
      }

      if (
        lassoModeRef.current === 'moving' &&
        transformStartWorldRef.current &&
        transformOrigBoxRef.current
      ) {
        const origBox = transformOrigBoxRef.current;
        const rawDx = p.x - transformStartWorldRef.current.x;
        const rawDy = p.y - transformStartWorldRef.current.y;
        const dx = clamp(rawDx, -origBox.x0, WORLD_WIDTH - origBox.x1);
        const dy = clamp(rawDy, -origBox.y0, maxY - origBox.y1);

        const origById = new Map(transformOrigRef.current.map((s) => [s.sid, s]));
        for (const s of strokesRef.current) {
          const orig = origById.get(s.sid);
          if (!orig) continue;
          translateStrokeFromOrig(s, orig, dx, dy);
        }

        for (const origIt of transformOrigItemsRef.current) {
          const clampedPos = clampRotatedItemToSheet(
            origIt.x + dx,
            origIt.y + dy,
            origIt.width,
            origIt.height,
            origIt.rotation ?? 0,
            maxY
          );
          onUpdateBoardItem?.(origIt.id, {
            x: clampedPos.x,
            y: clampedPos.y,
          });
        }

        onSelectionTransform?.();
        scheduleRedraw();
        return;
      }

      if (
        lassoModeRef.current === 'resizing' &&
        transformOrigBoxRef.current &&
        activeHandleRef.current
      ) {
        const clampedP = clampToSheet(p);
        const origById = new Map(transformOrigRef.current.map((s) => [s.sid, s]));
        const isSingleShape =
          transformOrigRef.current.length === 1 &&
          transformOrigItemsRef.current.length === 0 &&
          Boolean(transformOrigRef.current[0].shape);

        let latestGuides: SnapGuide[] = [];
        const resizedStrokes: Stroke[] = [];
        for (const s of strokesRef.current) {
          const orig = origById.get(s.sid);
          if (!orig) continue;
          latestGuides = transformStrokeByHandle(
            s,
            orig,
            transformOrigBoxRef.current,
            activeHandleRef.current,
            clampedP,
            isSingleShape
          );
          resizedStrokes.push(s);
        }
        clampRotatedStrokesToSheet(resizedStrokes, maxY);

        if (transformOrigItemsRef.current.length > 0) {
          const ob = transformOrigBoxRef.current;
          const ow = Math.max(10, ob.x1 - ob.x0);
          const oh = Math.max(10, ob.y1 - ob.y0);
          const h = activeHandleRef.current;

          let nx0 = ob.x0,
            ny0 = ob.y0,
            nx1 = ob.x1,
            ny1 = ob.y1;
          if (h.includes('w')) nx0 = Math.min(clampedP.x, ob.x1 - 20);
          if (h.includes('e')) nx1 = Math.max(clampedP.x, ob.x0 + 20);
          if (h.includes('n')) ny0 = Math.min(clampedP.y, ob.y1 - 20);
          if (h.includes('s')) ny1 = Math.max(clampedP.y, ob.y0 + 20);

          const sx = (nx1 - nx0) / ow;
          const sy = (ny1 - ny0) / oh;
          const uniformScale = Math.min(sx, sy);

          for (const origIt of transformOrigItemsRef.current) {
            const relCx = (origIt.x + origIt.width / 2 - ob.x0) / ow;
            const relCy = (origIt.y + origIt.height / 2 - ob.y0) / oh;
            const nw = Math.max(40, origIt.width * uniformScale);
            const nh = Math.max(28, origIt.height * uniformScale);
            const ncx = nx0 + relCx * (nx1 - nx0);
            const ncy = ny0 + relCy * (ny1 - ny0);
            const clampedPos = clampRotatedItemToSheet(
              ncx - nw / 2,
              ncy - nh / 2,
              nw,
              nh,
              origIt.rotation ?? 0,
              maxY
            );
            onUpdateBoardItem?.(origIt.id, {
              x: clampedPos.x,
              y: clampedPos.y,
              width: round1(nw),
              height: round1(nh),
            });
          }
        }

        snapGuidesRef.current = latestGuides;
        onSelectionTransform?.();
        scheduleRedraw();
        return;
      }
    }

    const s = currentRef.current;
    if (isDrawingRef.current && s) {
      if (!belongsToStroke(e)) return;

      if (snappedBaseShapeRef.current) {
        const p = clampToSheet(screenToWorld(e.clientX, e.clientY, cameraRef.current));
        const updated = updateSnappedShape(snappedBaseShapeRef.current, p);
        snappedCurrentShapeRef.current = updated;
        s.shape = updated;
        s.points = buildShapePoints(updated);
        s.bb = undefined;
        scheduleRedraw();
        return;
      }

      const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
      const events = [...coalesced, e.nativeEvent];
      movesRef.current += 1;

      const stab = clamp(toolRef.current.stabilization, 0, 100) / 100;
      const minDist = (0.75 + stab * 1.1) / cameraRef.current.scale;
      const alpha = 1 - stab * 0.86;
      const prevLen = s.points.length;

      for (const ev of events) {
        const raw = clampToSheet(screenToWorld(ev.clientX, ev.clientY, cameraRef.current));
        let p: Point;

        if (stab <= 0 || !smoothPosRef.current) {
          p = raw;
          smoothPosRef.current = { ...raw };
        } else {
          const prevSmooth = smoothPosRef.current;
          p = {
            x: round1(prevSmooth.x + (raw.x - prevSmooth.x) * alpha),
            y: round1(prevSmooth.y + (raw.y - prevSmooth.y) * alpha),
          };
          smoothPosRef.current = p;
        }

        const last = s.points[s.points.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) >= minDist) {
          s.points.push(p);
        }
      }

      if (s.points.length > prevLen) {
        scheduleShapeHold();
        if ((s.style ?? 'solid') === 'solid' && !s.highlighter) {
          const ctx = canvasRef.current?.getContext('2d');
          if (ctx) {
            applyCamera(ctx, cameraRef.current, dprRef.current);
            paintPathTail(ctx, s.points, prevLen, s.color, s.width, themeRef?.current ?? 'light', false);
          }
        } else {
          scheduleRedraw();
        }
        if (flushTimerRef.current === null) {
          flushTimerRef.current = window.setTimeout(flushLive, SEND_INTERVAL_MS);
        }
      }
      return;
    }

    if (
      !isDrawingRef.current &&
      !isPanningRef.current &&
      (curTool === 'pen' || curTool === 'highlighter') &&
      (e.pointerType === 'pen' || e.pointerType === 'mouse') &&
      (e.buttons & 1) === 1 &&
      !(e.pointerType === 'mouse' && spacePressedRef.current)
    ) {
      dbg(`   PÓŹNY START z ruchu (${e.pointerType} id=${e.pointerId})`);
      startStroke(e);
    }
  };

  const finishInteraction = (e: PointerEvent<HTMLCanvasElement>) => {
    lastUpTimeRef.current = Date.now();
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size < 2) lastPinchDist.current = null;

    if (e.pointerType !== 'pen') {
      isPanningRef.current = false;
      lastPanRef.current = null;
    }

    if (isErasingRef.current && belongsToStroke(e)) {
      isErasingRef.current = false;
      drawingPointerRef.current = null;
      drawingTypeRef.current = '';
      eraserCursorRef.current = null;
      scheduleRedraw();
    }

    if (lassoModeRef.current !== 'none' && belongsToStroke(e)) {
      const mode = lassoModeRef.current;
      lassoModeRef.current = 'none';
      drawingPointerRef.current = null;
      drawingTypeRef.current = '';
      snapGuidesRef.current = [];

      if (mode === 'drawing') {
        const poly = lassoPointsRef.current ?? [];
        lassoPointsRef.current = null;

        let pickedStrokes: string[] = [];
        const pickedItems: string[] = [];
        const items = boardItemsRef?.current ?? [];

        if (poly.length >= 4) {
          pickedStrokes = Array.from(selectStrokesInLasso(strokesRef.current, poly));
          for (const it of items) {
            const center = { x: it.x + it.width / 2, y: it.y + it.height / 2 };
            const corners = getRotatedItemCorners(it);
            if (pointInPolygon(center, poly) || corners.some((c) => pointInPolygon(c, poly))) {
              pickedItems.push(it.id);
            }
          }
        } else if (poly.length >= 1) {
          const hit = pickTopStrokeAt(strokesRef.current, poly[0], 14 / cameraRef.current.scale);
          if (hit) pickedStrokes = [hit.sid];
        }

        const nextSet = new Set(pickedStrokes);
        selectedIdsRef.current = nextSet;
        groupItemIdsRef.current = new Set(pickedItems);
        onSelectionChange(nextSet);
        scheduleRedraw();
      } else if (
        mode === 'moving' ||
        mode === 'resizing' ||
        mode === 'rotating' ||
        mode === 'dragging-vertex'
      ) {
        if (transformOrigRef.current.length > 0) {
          const after = strokesRef.current
            .filter((s) => selectedIdsRef.current.has(s.sid))
            .map((s) => cloneStroke(s));
          commitTransform(transformOrigRef.current, after);
        }
        transformOrigRef.current = [];
        transformOrigItemsRef.current = [];
        transformOrigBoxRef.current = null;
        activeHandleRef.current = null;
        activeVertexRef.current = null;
        rotatePivotRef.current = null;
        transformStartWorldRef.current = null;
        onSelectionTransform?.();
        scheduleRedraw();
      }
    }

    if (isDrawingRef.current && belongsToStroke(e)) {
      endStroke(false);
    }
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finishInteraction,
    onPointerCancel: finishInteraction,
  };
}