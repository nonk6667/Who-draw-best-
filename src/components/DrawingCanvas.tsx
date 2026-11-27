import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  clampPoint,
  floodFillPixels,
  hexToRgba,
  midpoint,
  mirrorPointX,
  type Point,
} from '../game/canvasUtils';
import { HistoryStack } from '../game/historyStack';
import { soundFx } from '../game/soundFx';

export type DrawingTool =
  | 'marker'
  | 'pencil'
  | 'highlighter'
  | 'spray'
  | 'eraser'
  | 'fill'
  | 'line'
  | 'rect'
  | 'circle';

export type PaperStyleId = 'sketch' | 'kraft' | 'chalkboard' | 'blueprint';

export const PAPER_STYLES: Record<PaperStyleId, { label: string; bg: string }> = {
  sketch: { label: '素描白', bg: '#FCFBF7' },
  kraft: { label: '牛皮纸', bg: '#EFE3C8' },
  chalkboard: { label: '黑板纸', bg: '#1F2124' },
  blueprint: { label: '浅蓝纸', bg: '#EDF4FF' },
};

export interface DrawingCanvasHandle {
  exportImage: () => string;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  getStrokeCount: () => number;
}

export interface CanvasHistoryState {
  canUndo: boolean;
  canRedo: boolean;
  undoSteps: number;
  strokeCount: number;
}

interface DrawingCanvasProps {
  tool: DrawingTool;
  color: string;
  brushSize: number;
  mirrorX: boolean;
  paperStyle: PaperStyleId;
  disabled?: boolean;
  onHistoryChange?: (state: CanvasHistoryState) => void;
}

interface CanvasSnapshot {
  imageData: ImageData;
  paperBg: string;
  strokeCount: number;
}

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 640;
const MAX_HISTORY = 32;

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(
  function DrawingCanvas(
    { tool, color, brushSize, mirrorX, paperStyle, disabled = false, onHistoryChange },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const historyRef = useRef<HistoryStack<CanvasSnapshot>>(new HistoryStack<CanvasSnapshot>(MAX_HISTORY));
    const strokeCountRef = useRef<number>(0);

    const isDrawingRef = useRef<boolean>(false);
    const lastPointRef = useRef<Point | null>(null);
    const prevMidRef = useRef<Point | null>(null);
    const shapeStartRef = useRef<Point | null>(null);
    const paperBgRef = useRef<string>(PAPER_STYLES[paperStyle].bg);

    const emitHistoryState = useCallback(() => {
      const stack = historyRef.current;
      onHistoryChange?.({
        canUndo: stack.canUndo(),
        canRedo: stack.canRedo(),
        undoSteps: stack.undoCount(),
        strokeCount: strokeCountRef.current,
      });
    }, [onHistoryChange]);

    const pushSnapshot = useCallback(() => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;
      const snap: CanvasSnapshot = {
        imageData: ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT),
        paperBg: paperBgRef.current,
        strokeCount: strokeCountRef.current,
      };
      historyRef.current.push(snap);
      emitHistoryState();
    }, [emitHistoryState]);

    const fillBackground = useCallback((bgHex: string, resetHistory: boolean) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
      if (resetHistory) {
        strokeCountRef.current = 0;
        historyRef.current.reset({
          imageData: ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT),
          paperBg: bgHex,
          strokeCount: 0,
        });
        emitHistoryState();
      } else {
        pushSnapshot();
      }
    }, [emitHistoryState, pushSnapshot]);

    // Mount once with clean archival sketch paper
    useEffect(() => {
      paperBgRef.current = PAPER_STYLES[paperStyle].bg;
      fillBackground(paperBgRef.current, true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // When user switches paper tint intentionally, update background cleanly
    const prevPaperRef = useRef<PaperStyleId>(paperStyle);
    useEffect(() => {
      if (prevPaperRef.current === paperStyle) return;
      prevPaperRef.current = paperStyle;
      paperBgRef.current = PAPER_STYLES[paperStyle].bg;
      fillBackground(paperBgRef.current, false);
    }, [paperStyle, fillBackground]);

    // Release active drawing on window blur so pointers never get stuck
    useEffect(() => {
      const handleBlur = () => {
        isDrawingRef.current = false;
        lastPointRef.current = null;
        prevMidRef.current = null;
        shapeStartRef.current = null;
        const pCtx = previewCanvasRef.current?.getContext('2d');
        pCtx?.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      };
      window.addEventListener('blur', handleBlur);
      return () => window.removeEventListener('blur', handleBlur);
    }, []);

    const undo = useCallback(() => {
      const prevSnap = historyRef.current.undo();
      if (!prevSnap) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;
      ctx.putImageData(prevSnap.imageData, 0, 0);
      paperBgRef.current = prevSnap.paperBg;
      strokeCountRef.current = prevSnap.strokeCount;
      soundFx.playClick();
      emitHistoryState();
    }, [emitHistoryState]);

    const redo = useCallback(() => {
      const nextSnap = historyRef.current.redo();
      if (!nextSnap) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;
      ctx.putImageData(nextSnap.imageData, 0, 0);
      paperBgRef.current = nextSnap.paperBg;
      strokeCountRef.current = nextSnap.strokeCount;
      soundFx.playClick();
      emitHistoryState();
    }, [emitHistoryState]);

    const clear = useCallback(() => {
      soundFx.playClick();
      fillBackground(paperBgRef.current, false);
    }, [fillBackground]);

    useImperativeHandle(
      ref,
      () => ({
        exportImage: () => {
          const canvas = canvasRef.current;
          if (!canvas) return '';
          return canvas.toDataURL('image/png');
        },
        undo,
        redo,
        clear,
        getStrokeCount: () => strokeCountRef.current,
      }),
      [undo, redo, clear]
    );

    const getCanvasPoint = (clientX: number, clientY: number): Point => {
      const canvas = canvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_WIDTH / Math.max(1, rect.width);
      const scaleY = CANVAS_HEIGHT / Math.max(1, rect.height);
      return clampPoint(
        {
          x: (clientX - rect.left) * scaleX,
          y: (clientY - rect.top) * scaleY,
        },
        CANVAS_WIDTH,
        CANVAS_HEIGHT
      );
    };

    const configureStrokeStyle = (ctx: CanvasRenderingContext2D) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (tool === 'eraser') {
        ctx.strokeStyle = paperBgRef.current;
        ctx.fillStyle = paperBgRef.current;
        ctx.lineWidth = brushSize * 1.9;
        ctx.globalAlpha = 1;
      } else if (tool === 'highlighter') {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = brushSize * 2.2;
        ctx.globalAlpha = 0.28;
      } else if (tool === 'pencil') {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = Math.max(1.5, brushSize * 0.55);
        ctx.globalAlpha = 0.78;
      } else {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = brushSize;
        ctx.globalAlpha = 1;
      }
    };

    const drawSprayDots = (ctx: CanvasRenderingContext2D, pt: Point) => {
      const radius = Math.max(10, brushSize * 2.2);
      const density = Math.max(18, Math.round(brushSize * 2.5));
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < density; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * radius;
        const dx = pt.x + Math.cos(angle) * dist;
        const dy = pt.y + Math.sin(angle) * dist;
        ctx.fillRect(dx, dy, 2.2, 2.2);
      }
      ctx.restore();
    };

    const drawShapeOnCtx = (
      ctx: CanvasRenderingContext2D,
      start: Point,
      end: Point
    ) => {
      ctx.save();
      configureStrokeStyle(ctx);
      ctx.beginPath();
      if (tool === 'line') {
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
      } else if (tool === 'rect') {
        ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y);
      } else if (tool === 'circle') {
        const rx = Math.abs(end.x - start.x) / 2;
        const ry = Math.abs(end.y - start.y) / 2;
        const cx = (start.x + end.x) / 2;
        const cy = (start.y + end.y) / 2;
        ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled || e.button === 2) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;

      canvas.setPointerCapture(e.pointerId);
      const pt = getCanvasPoint(e.clientX, e.clientY);

      if (tool === 'fill') {
        const imgData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        const changed1 = floodFillPixels(
          imgData.data,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          pt.x,
          pt.y,
          hexToRgba(color, 255)
        );
        let changed2 = false;
        if (mirrorX) {
          const mpt = mirrorPointX(pt, CANVAS_WIDTH);
          changed2 = floodFillPixels(
            imgData.data,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            mpt.x,
            mpt.y,
            hexToRgba(color, 255)
          );
        }
        if (changed1 || changed2) {
          ctx.putImageData(imgData, 0, 0);
          strokeCountRef.current += 1;
          soundFx.playStrokePop();
          pushSnapshot();
        }
        return;
      }

      isDrawingRef.current = true;
      lastPointRef.current = pt;
      prevMidRef.current = pt;

      if (tool === 'line' || tool === 'rect' || tool === 'circle') {
        shapeStartRef.current = pt;
        return;
      }

      if (tool === 'spray') {
        drawSprayDots(ctx, pt);
        if (mirrorX) drawSprayDots(ctx, mirrorPointX(pt, CANVAS_WIDTH));
        return;
      }

      // Draw crisp initial dot for taps
      ctx.save();
      configureStrokeStyle(ctx);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      if (mirrorX) {
        const mpt = mirrorPointX(pt, CANVAS_WIDTH);
        ctx.beginPath();
        ctx.arc(mpt.x, mpt.y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || disabled) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;

      const pt = getCanvasPoint(e.clientX, e.clientY);

      if (tool === 'line' || tool === 'rect' || tool === 'circle') {
        const pCanvas = previewCanvasRef.current;
        const pCtx = pCanvas?.getContext('2d');
        const start = shapeStartRef.current;
        if (pCtx && start) {
          pCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          drawShapeOnCtx(pCtx, start, pt);
          if (mirrorX) {
            drawShapeOnCtx(
              pCtx,
              mirrorPointX(start, CANVAS_WIDTH),
              mirrorPointX(pt, CANVAS_WIDTH)
            );
          }
        }
        return;
      }

      if (tool === 'spray') {
        drawSprayDots(ctx, pt);
        if (mirrorX) drawSprayDots(ctx, mirrorPointX(pt, CANVAS_WIDTH));
        lastPointRef.current = pt;
        return;
      }

      const prev = lastPointRef.current ?? pt;
      const prevMid = prevMidRef.current ?? prev;
      const curMid = midpoint(prev, pt);

      ctx.save();
      configureStrokeStyle(ctx);
      ctx.beginPath();
      ctx.moveTo(prevMid.x, prevMid.y);
      ctx.quadraticCurveTo(prev.x, prev.y, curMid.x, curMid.y);
      ctx.stroke();

      if (mirrorX) {
        const mPrevMid = mirrorPointX(prevMid, CANVAS_WIDTH);
        const mPrev = mirrorPointX(prev, CANVAS_WIDTH);
        const mCurMid = mirrorPointX(curMid, CANVAS_WIDTH);
        ctx.beginPath();
        ctx.moveTo(mPrevMid.x, mPrevMid.y);
        ctx.quadraticCurveTo(mPrev.x, mPrev.y, mCurMid.x, mCurMid.y);
        ctx.stroke();
      }
      ctx.restore();

      lastPointRef.current = pt;
      prevMidRef.current = curMid;
    };

    const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });

      if (ctx && (tool === 'line' || tool === 'rect' || tool === 'circle') && shapeStartRef.current) {
        const endPt = getCanvasPoint(e.clientX, e.clientY);
        drawShapeOnCtx(ctx, shapeStartRef.current, endPt);
        if (mirrorX) {
          drawShapeOnCtx(
            ctx,
            mirrorPointX(shapeStartRef.current, CANVAS_WIDTH),
            mirrorPointX(endPt, CANVAS_WIDTH)
          );
        }
        const pCtx = previewCanvasRef.current?.getContext('2d');
        pCtx?.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }

      isDrawingRef.current = false;
      lastPointRef.current = null;
      prevMidRef.current = null;
      shapeStartRef.current = null;
      strokeCountRef.current += 1;
      pushSnapshot();
    };

    return (
      <div className="relative w-full h-full flex items-center justify-center select-none">
        <div
          className="relative w-full max-w-[960px] aspect-[3/2] max-h-full paper-sheet border-2 border-[#DDD2BC] rounded-2xl overflow-hidden bg-[#FCFBF7]"
          style={{ touchAction: 'none' }}
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            data-testid="drawing-canvas"
            aria-label="绘画画布"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className={`w-full h-full block ${
              disabled ? 'cursor-not-allowed opacity-90' : 'cursor-crosshair'
            }`}
          />
          {/* Live shape preview overlay canvas */}
          <canvas
            ref={previewCanvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
          {/* Subtle symmetry axis guide when mirrorX is active */}
          {mirrorX && (
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] border-l-2 border-dashed border-[#E6392E]/55 pointer-events-none"
            />
          )}
        </div>
      </div>
    );
  }
);
