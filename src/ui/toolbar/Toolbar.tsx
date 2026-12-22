import { useRef, useState } from 'react';
import type { ShapePresetId } from '../../board/shapePresets';
import type { ActiveTool } from '../../board/usePointerInput';
import type { BoardTheme, LineStyle } from '../../types';
import { getUiTheme } from '../theme';
import { ShapesPopover } from './ShapesPopover';
import { SnippetsPopover, type SnippetSummary } from './SnippetsPopover';
import { StrokePopover } from './StrokePopover';
import { ToolbarActionsCorner } from './ToolbarActionsCorner';
import { ToolbarStatusCorner } from './ToolbarStatusCorner';
import { ToolOptionsBar } from './ToolOptionsBar';

type OpenPopover = 'stroke' | 'shapes' | 'snippets' | null;

export type ToolbarProps = {
  status: string;
  boardTitle?: string;
  boardTheme: BoardTheme;
  isStudent?: boolean;
  linkCopied?: boolean;
  activeTool: ActiveTool;
  isTextMode: boolean;
  color: string;
  palette?: string[];
  width: number;
  lineStyle: LineStyle;
  stabilization: number;
  highlighterColor?: string;
  highlighterWidth?: number;
  eraserRadius: number;
  canUndo: boolean;
  canRedo: boolean;
  hasClipboard: boolean;
  activePageTitle?: string;
  pageCount?: number;
  chaptersOpen?: boolean;
  shapeSnapEnabled?: boolean;
  snippets?: SnippetSummary[];
  hasSelection?: boolean;
  onBackToDashboard?: () => void;
  onCopyStudentLink?: () => void;
  onToggleChapters?: () => void;
  onSelectPen: () => void;
  onSelectHighlighter?: () => void;
  onSelectEraser: () => void;
  onSelectLasso: () => void;
  onToggleTextMode: () => void;
  onUploadImageFile: (file: File) => void;
  onSelectColor: (c: string) => void;
  onUpdatePaletteSlot?: (index: number, newColor: string) => void;
  onResetPalette?: () => void;
  onSelectWidth: (w: number) => void;
  onSelectLineStyle: (s: LineStyle) => void;
  onSelectStabilization: (val: number) => void;
  onToggleShapeSnap?: () => void;
  onSelectHighlighterColor?: (c: string) => void;
  onSelectHighlighterWidth?: (w: number) => void;
  onSelectEraserRadius: (r: number) => void;
  onInsertShape?: (presetId: ShapePresetId) => void;
  onSaveSnippet?: (name: string) => void;
  onInsertSnippet?: (id: string) => void;
  onDeleteSnippet?: (id: string) => void;
  onPaste: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearBoard: () => void;
};

export function Toolbar(props: ToolbarProps) {
  const {
    status,
    boardTitle,
    boardTheme,
    isStudent = false,
    activeTool,
    isTextMode,
    color,
    palette = ['#18181b', '#ef4444', '#2563eb', '#16a34a', '#f59e0b'],
    width,
    lineStyle,
    stabilization,
    highlighterColor = '#facc15',
    highlighterWidth = 22,
    eraserRadius,
    canUndo,
    canRedo,
    hasClipboard,
    shapeSnapEnabled = true,
    snippets = [],
    hasSelection = false,
    onBackToDashboard,
    onCopyStudentLink,
    onSelectPen,
    onSelectHighlighter,
    onSelectEraser,
    onSelectLasso,
    onToggleTextMode,
    onUploadImageFile,
    onSelectColor,
    onUpdatePaletteSlot,
    onResetPalette,
    onSelectWidth,
    onSelectLineStyle,
    onSelectStabilization,
    onToggleShapeSnap,
    onSelectHighlighterColor,
    onSelectHighlighterWidth,
    onSelectEraserRadius,
    onInsertShape,
    onSaveSnippet,
    onInsertSnippet,
    onDeleteSnippet,
    onPaste,
    onUndo,
    onRedo,
    onClearBoard,
  } = props;

  const ui = getUiTheme(boardTheme);
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isPen = activeTool === 'pen' && !isTextMode;
  const isHighlighter = activeTool === 'highlighter' && !isTextMode;
  const isEraser = activeTool === 'eraser' && !isTextMode;
  const isLasso = activeTool === 'lasso' && !isTextMode;

  const togglePopover = (p: Exclude<OpenPopover, null>) => {
    setOpenPopover((cur) => (cur === p ? null : p));
  };

  return (
    <>
      <ToolbarStatusCorner
        status={status}
        boardTitle={boardTitle}
        onBackToDashboard={!isStudent ? onBackToDashboard : undefined}
        ui={ui}
      />

      <ToolbarActionsCorner
        onShareLink={!isStudent ? onCopyStudentLink : undefined}
        onClearBoard={onClearBoard}
        ui={ui}
      />

      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 15,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          pointerEvents: 'none',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", sans-serif',
        }}
      >
        <div
          style={{
            ...ui.surface,
            pointerEvents: 'auto',
            height: 46,
            padding: '0 8px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
          }}
        >
          {/* Undo / Redo */}
          <button
            type="button"
            aria-label="Cofnij"
            title="Cofnij (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            style={ui.iconBtn(false, !canUndo)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7v6h6" />
              <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Ponów"
            title="Ponów (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            style={ui.iconBtn(false, !canRedo)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 7v6h-6" />
              <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
            </svg>
          </button>

          <div style={ui.divider} />

          {/* Pióro */}
          <button
            type="button"
            aria-label="Pióro"
            title="Pióro"
            onClick={() => {
              onSelectPen();
              setOpenPopover(null);
            }}
            style={ui.iconBtn(isPen)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 19l7-7 3 3-7 7-3-3z" />
              <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
            </svg>
          </button>

          {/* Zakreślacz */}
          {onSelectHighlighter && (
            <button
              type="button"
              aria-label="Zakreślacz"
              title="Zakreślacz"
              onClick={() => {
                onSelectHighlighter();
                setOpenPopover(null);
              }}
              style={ui.iconBtn(isHighlighter)}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 11-6 6v3h9l3-3" />
                <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
              </svg>
            </button>
          )}

          {/* Gumka */}
          <button
            type="button"
            aria-label="Gumka"
            title="Gumka"
            onClick={() => {
              onSelectEraser();
              setOpenPopover(null);
            }}
            style={ui.iconBtn(isEraser)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
              <path d="M22 21H7" />
            </svg>
          </button>

          {/* Lasso */}
          <button
            type="button"
            aria-label="Lasso"
            title="Zaznaczanie (Lasso)"
            onClick={() => {
              onSelectLasso();
              setOpenPopover(null);
            }}
            style={ui.iconBtn(isLasso)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 22a5 5 0 0 1-2-4" />
              <path d="M3.3 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8-4.5 8-10 8a12 12 0 0 1-5-1" />
            </svg>
          </button>

          {/* Tekst */}
          <button
            type="button"
            aria-label="Tekst"
            title="Pole tekstowe"
            onClick={() => {
              onToggleTextMode();
              setOpenPopover(null);
            }}
            style={{
              ...ui.iconBtn(isTextMode),
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            T
          </button>

          {/* Obraz */}
          <button
            type="button"
            aria-label="Wstaw obraz"
            title="Wstaw obraz z dysku"
            onClick={() => fileInputRef.current?.click()}
            style={ui.iconBtn(false)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadImageFile(file);
              e.target.value = '';
            }}
          />

          {/* Kształty */}
          {onInsertShape && (
            <button
              type="button"
              aria-label="Kształty"
              title="Wstaw kształt"
              onClick={() => togglePopover('shapes')}
              style={ui.iconBtn(openPopover === 'shapes')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="8" height="8" rx="1" />
                <circle cx="17" cy="17" r="4" />
                <path d="M17 3l4 7h-8z" />
              </svg>
            </button>
          )}

          {/* Szablony */}
          {onInsertSnippet && onSaveSnippet && onDeleteSnippet && (
            <button
              type="button"
              aria-label="Szablony"
              title="Szablony"
              onClick={() => togglePopover('snippets')}
              style={ui.iconBtn(openPopover === 'snippets')}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
              </svg>
            </button>
          )}

          <div style={ui.divider} />

          <ToolOptionsBar
            isPen={isPen}
            isHighlighter={isHighlighter}
            isEraser={isEraser}
            isLasso={isLasso}
            strokeMenuOpen={openPopover === 'stroke'}
            onToggleStrokeMenu={() => togglePopover('stroke')}
            color={color}
            palette={palette}
            width={width}
            lineStyle={lineStyle}
            highlighterColor={highlighterColor}
            highlighterWidth={highlighterWidth}
            eraserRadius={eraserRadius}
            hasClipboard={hasClipboard}
            onSelectColor={onSelectColor}
            onUpdatePaletteSlot={onUpdatePaletteSlot ?? (() => {})}
            onSelectHighlighterColor={onSelectHighlighterColor ?? (() => {})}
            onSelectHighlighterWidth={onSelectHighlighterWidth ?? (() => {})}
            onSelectEraserRadius={onSelectEraserRadius}
            onPaste={onPaste}
            ui={ui}
          />
        </div>

        {openPopover === 'stroke' && (
          <StrokePopover
            width={width}
            lineStyle={lineStyle}
            stabilization={stabilization}
            shapeSnapEnabled={shapeSnapEnabled}
            onSelectWidth={onSelectWidth}
            onSelectLineStyle={onSelectLineStyle}
            onSelectStabilization={onSelectStabilization}
            onToggleShapeSnap={onToggleShapeSnap}
            onResetPalette={onResetPalette ?? (() => {})}
            ui={ui}
          />
        )}

        {openPopover === 'shapes' && onInsertShape && (
          <ShapesPopover
            onInsertShape={(id) => {
              onInsertShape(id);
              setOpenPopover(null);
            }}
            ui={ui}
          />
        )}

        {openPopover === 'snippets' && onSaveSnippet && onInsertSnippet && onDeleteSnippet && (
          <SnippetsPopover
            snippets={snippets}
            hasSelection={hasSelection}
            onSaveSnippet={onSaveSnippet}
            onInsertSnippet={(id) => {
              onInsertSnippet(id);
              setOpenPopover(null);
            }}
            onDeleteSnippet={onDeleteSnippet}
            ui={ui}
          />
        )}
      </div>
    </>
  );
}