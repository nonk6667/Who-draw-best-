import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Pencil,
  Highlighter,
  SprayCan,
  Eraser,
  PaintBucket,
  Minus,
  Square,
  Circle,
  Undo2,
  Redo2,
  Trash2,
  FlipHorizontal2,
  CheckCircle2,
  Pause,
  Volume2,
  VolumeX,
  Download,
  Trophy,
  Check,
  ArrowRight,
} from 'lucide-react';
import {
  DrawingCanvas,
  PAPER_STYLES,
  type DrawingCanvasHandle,
  type DrawingTool,
  type PaperStyleId,
} from './DrawingCanvas';
import { StudioColorPicker } from './StudioColorPicker';
import {
  buildTrophyFilename,
  canSaveTrophyInStudio,
  composeTrophyCardDataUrl,
  triggerLocalImageDownload,
} from '../game/artworkExport';
import {
  detectDesktopPlatform,
  getDesktopBridge,
  getShortcutLabels,
} from '../game/desktopBridge';
import type { RoomState } from '../shared/types';
import { soundFx } from '../game/soundFx';

interface DrawingStudioProps {
  room: RoomState;
  playerId: string;
  muted: boolean;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onSyncDraft: (dataUrl: string | undefined, strokeCount: number) => void;
  onFinalizeDraft: (dataUrl: string, strokeCount: number) => void;
  errorMessage?: string | null;
  onSubmitDrawing: (dataUrl: string, strokeCount: number) => void;
  onProceedToVoting?: () => void;
  registerDownloadHandler?: (fn: (() => void) | null) => void;
}

const BRUSH_SIZES = [4, 8, 15, 26, 42];

const TOOL_ITEMS: {
  id: DrawingTool;
  label: string;
  shortcut?: string;
  icon: typeof Brush;
}[] = [
  { id: 'marker', label: '马克笔', shortcut: 'B', icon: Brush },
  { id: 'pencil', label: '铅笔', shortcut: 'P', icon: Pencil },
  { id: 'highlighter', label: '荧光笔', icon: Highlighter },
  { id: 'spray', label: '喷枪', icon: SprayCan },
  { id: 'fill', label: '油漆桶', shortcut: 'G', icon: PaintBucket },
  { id: 'line', label: '直线', icon: Minus },
  { id: 'rect', label: '矩形', icon: Square },
  { id: 'circle', label: '圆形', icon: Circle },
  { id: 'eraser', label: '橡皮', shortcut: 'E', icon: Eraser },
];

export function DrawingStudio({
  room,
  playerId,
  muted,
  onToggleMute,
  onOpenPause,
  onSyncDraft,
  onFinalizeDraft,
  errorMessage,
  onSubmitDrawing,
  onProceedToVoting,
  registerDownloadHandler,
}: DrawingStudioProps) {
  const canvasRef = useRef<DrawingCanvasHandle | null>(null);
  const [tool, setTool] = useState<DrawingTool>('marker');
  const [color, setColor] = useState<string>('#2C2621');
  const [brushSize, setBrushSize] = useState<number>(8);
  const [mirrorX, setMirrorX] = useState<boolean>(false);
  const [paperStyle, setPaperStyle] = useState<PaperStyleId>('sketch');
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [undoSteps, setUndoSteps] = useState(0);
  const [strokeCount, setStrokeCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(room.settings.drawDurationSec);
  const [finalSnapshotUrl, setFinalSnapshotUrl] = useState<string>('');
  const [savingTrophy, setSavingTrophy] = useState(false);
  const [savedToLocal, setSavedToLocal] = useState(false);

  const me = room.players.find((p) => p.id === playerId);
  const isHost = Boolean(me?.isHost);
  const mySubmission = room.drawings[playerId];
  const hasSubmitted = Boolean(mySubmission);
  const isTimeUp = secondsLeft <= 0;
  const canEditCanvas = !hasSubmitted && !isTimeUp;
  const canSaveTrophy = canSaveTrophyInStudio({ secondsLeft, hasSubmitted });
  const connectedPlayers = room.players.filter((p) => p.connected);
  const submittedCount = connectedPlayers.filter((p) => Boolean(room.drawings[p.id])).length;

  const lastTickSecRef = useRef<number>(-1);
  const flushedTimeUpRef = useRef<boolean>(false);

  useEffect(() => {
    const updateTimer = () => {
      if (!room.phaseEndsAt) return;
      const rem = Math.max(0, Math.ceil((room.phaseEndsAt - Date.now()) / 1000));
      if (rem === 0 && !flushedTimeUpRef.current) {
        flushedTimeUpRef.current = true;
        const handle = canvasRef.current;
        if (handle) {
          const snap = handle.exportImage();
          const strokes = handle.getStrokeCount();
          if (snap) {
            setFinalSnapshotUrl(snap);
            onFinalizeDraft(snap, strokes);
          }
        }
      }
      setSecondsLeft(rem);
      if (rem > 0 && rem <= 10 && rem !== lastTickSecRef.current && !hasSubmitted) {
        lastTickSecRef.current = rem;
        soundFx.playCountdownTick(rem <= 5);
      }
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 200);
    return () => window.clearInterval(id);
  }, [room.phaseEndsAt, hasSubmitted, onFinalizeDraft]);

  useEffect(() => {
    if (hasSubmitted || isTimeUp) return;
    const id = window.setInterval(() => {
      const handle = canvasRef.current;
      if (!handle) return;
      const strokes = handle.getStrokeCount();
      if (strokes > 0) {
        onSyncDraft(handle.exportImage(), strokes);
      }
    }, 3500);
    return () => window.clearInterval(id);
  }, [hasSubmitted, isTimeUp, onSyncDraft]);

  const resolvedArtworkUrl = finalSnapshotUrl || mySubmission?.dataUrl;

  const handleSaveTrophyLocal = useCallback(async () => {
    const rawUrl =
      finalSnapshotUrl || mySubmission?.dataUrl || canvasRef.current?.exportImage() || '';
    if (!rawUrl || savingTrophy) return;

    setSavingTrophy(true);
    try {
      const promptText = room.currentPrompt?.text ?? '自由发挥';
      const playerName = me?.name ?? '灵魂画手';
      const strokes = mySubmission?.strokeCount ?? strokeCount;
      const trophyUrl = await composeTrophyCardDataUrl(rawUrl, {
        promptText,
        playerName,
        round: room.currentRound,
        strokeCount: strokes,
      });
      const filename = buildTrophyFilename({
        promptText,
        playerName,
        round: room.currentRound,
      });
      triggerLocalImageDownload(trophyUrl, filename);
      soundFx.playSubmitStamp();
      setSavedToLocal(true);
    } finally {
      setSavingTrophy(false);
    }
  }, [
    mySubmission,
    finalSnapshotUrl,
    savingTrophy,
    room.currentPrompt?.text,
    room.currentRound,
    me?.name,
    strokeCount,
  ]);

  useEffect(() => {
    registerDownloadHandler?.(() => {
      void handleSaveTrophyLocal();
    });
    return () => registerDownloadHandler?.(null);
  }, [handleSaveTrophyLocal, registerDownloadHandler]);

  const handleSubmit = useCallback(() => {
    if (hasSubmitted || !canvasRef.current) return;
    const dataUrl = canvasRef.current.exportImage();
    const strokes = canvasRef.current.getStrokeCount();
    if (dataUrl) {
      setFinalSnapshotUrl(dataUrl);
    }
    onSubmitDrawing(dataUrl, strokes);
  }, [hasSubmitted, onSubmitDrawing]);

  const handleUndo = useCallback(() => {
    if (!canEditCanvas || !canvasRef.current) return;
    canvasRef.current.undo();
    onSyncDraft(canvasRef.current.exportImage(), canvasRef.current.getStrokeCount());
  }, [canEditCanvas, onSyncDraft]);

  const handleRedo = useCallback(() => {
    if (!canEditCanvas || !canvasRef.current) return;
    canvasRef.current.redo();
    onSyncDraft(canvasRef.current.exportImage(), canvasRef.current.getStrokeCount());
  }, [canEditCanvas, onSyncDraft]);

  useEffect(() => {
    if (!canEditCanvas) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'b') setTool('marker');
      else if (key === 'e') setTool('eraser');
      else if (key === 'g') setTool('fill');
      else if (key === '[') {
        setBrushSize((prev) => {
          const idx = BRUSH_SIZES.indexOf(prev);
          return BRUSH_SIZES[Math.max(0, idx - 1)] ?? BRUSH_SIZES[0];
        });
      } else if (key === ']') {
        setBrushSize((prev) => {
          const idx = BRUSH_SIZES.indexOf(prev);
          return BRUSH_SIZES[Math.min(BRUSH_SIZES.length - 1, idx + 1)] ?? BRUSH_SIZES[4];
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canEditCanvas, handleUndo, handleRedo]);

  const formattedTime = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;
  const isUrgent = secondsLeft <= 10;

  return (
    <div className="h-screen w-full wood-desk-bg text-[#37322D] flex flex-col overflow-hidden">
      {errorMessage && (
        <p role="alert" className="fixed top-3 left-1/2 -translate-x-1/2 z-40 bg-white text-[#B42318] px-4 py-2 rounded-xl shadow-md text-sm">
          {errorMessage}
        </p>
      )}
      {/* Top Bright Cream Stationery HUD Strip */}
      <header className="shrink-0 bg-[#FBF8F0] border-b-2 border-[#E2D6BE] px-3 md:px-6 py-2.5 shadow-sm">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
          {/* Left: Round & Submission Progress */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-[#EAF7FF] border-2 border-[#B3E5FC] rounded-xl px-3 py-1.5 text-xs font-bold text-[#37322D]">
              <span className="text-[#6E6254]">回合 </span>
              <span className="font-mono-num text-[#1D8AD6] text-sm font-extrabold">
                {room.currentRound}/{room.settings.totalRounds}
              </span>
            </div>
            <div className="hidden md:flex items-center gap-1.5 text-xs font-bold text-[#6E6254]">
              <span>已交卷</span>
              <span className="font-mono-num text-[#16A34A] text-sm font-extrabold">
                {submittedCount}/{connectedPlayers.length}
              </span>
            </div>
          </div>

          {/* Center: Prominent Current Drawing Topic */}
          <div className="flex-1 min-w-0 text-center px-2">
            <div className="text-[11px] font-bold tracking-wider text-[#7A6F62]">
              本轮创作题目 {room.currentPrompt?.twist ? `· ${room.currentPrompt.twist}` : ''}
            </div>
            <h1
              data-testid="current-prompt"
              className="font-display text-xl sm:text-2xl md:text-3xl text-[#37322D] truncate leading-tight"
              title={room.currentPrompt?.text}
            >
              {room.currentPrompt?.text ?? '自由发挥'}
            </h1>
          </div>

          {/* Right: Countdown Timer + Submit + Utility Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="draw-timer"
              className={`border-2 rounded-xl px-3.5 py-1.5 font-mono-num text-xl md:text-2xl font-extrabold transition-colors ${
                isUrgent
                  ? 'bg-[#F0656C] border-[#D9474E] text-white'
                  : 'bg-[#FFF5CC] border-[#F2CE5E] text-[#9A5B00]'
              }`}
            >
              {formattedTime}
            </div>

            {!hasSubmitted && !isTimeUp && (
              <button
                type="button"
                onClick={handleSubmit}
                className="playful-btn bg-[#22C55E] hover:bg-[#16A34A] text-white font-bold text-sm px-4 py-2 rounded-xl shadow-sm flex items-center gap-1.5 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>提前交卷</span>
              </button>
            )}

            <button
              type="button"
              data-testid="studio-header-save-button"
              disabled={!canSaveTrophy || savingTrophy}
              onClick={() => void handleSaveTrophyLocal()}
              title={
                canSaveTrophy
                  ? '保存画作至本地战利品收藏'
                  : '倒计时结束后可保存画作至本地'
              }
              aria-label="保存画作至本地"
              className={`playful-btn border-2 font-bold text-xs md:text-sm px-3 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                canSaveTrophy
                  ? 'bg-[#FFD43B] hover:bg-[#FCC419] border-[#EAB308] text-[#37322D] shadow-sm'
                  : 'bg-white border-[#E2D6BE] text-[#7A6F62]'
              }`}
            >
              {savedToLocal ? (
                <Check className="w-4 h-4 text-[#16A34A]" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {savedToLocal ? '已存本地' : '保存画作'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? '开启音效' : '静音音效'}
              className="playful-btn bg-white hover:bg-[#EAF7FF] border-2 border-[#E2D6BE] text-[#4E86E4] w-10 h-10 rounded-xl flex items-center justify-center"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#F0656C]" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPause();
              }}
              aria-label="打开暂停菜单"
              className="playful-btn bg-white hover:bg-[#EAF7FF] border-2 border-[#E2D6BE] text-[#37322D] w-10 h-10 rounded-xl flex items-center justify-center"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace: Left Cream Stationery Tool Tray + Crisp White Paper Canvas on Warm Wood */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        <aside
          aria-label="绘画工具栏"
          className="shrink-0 bg-[#FBF8F0] border-b-2 md:border-b-0 md:border-r-2 border-[#E2D6BE] px-2.5 py-2 md:p-3 flex md:flex-col items-center gap-2 overflow-x-auto md:overflow-y-auto md:w-[142px] shadow-sm"
        >
          <div className="flex md:grid md:grid-cols-2 gap-1.5 shrink-0 md:w-full">
            {TOOL_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={hasSubmitted}
                  onClick={() => {
                    soundFx.playClick();
                    setTool(item.id);
                  }}
                  aria-label={item.label}
                  aria-pressed={active}
                  title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
                  className={`shrink-0 w-12 md:w-full py-2 px-1 rounded-xl border-2 flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                    active
                      ? 'bg-[#2EB5FF] border-[#1A9BE3] text-white shadow-sm'
                      : 'bg-white border-[#E5DCC7] text-[#4E463E] hover:border-[#2EB5FF] hover:text-[#1D8AD6]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              disabled={hasSubmitted}
              onClick={() => {
                soundFx.playClick();
                setMirrorX((v) => !v);
              }}
              aria-label="左右对称画笔"
              aria-pressed={mirrorX}
              className={`shrink-0 w-12 md:w-full py-2 px-1 rounded-xl border-2 flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                mirrorX
                  ? 'bg-[#FFD43B] border-[#EAB308] text-[#37322D] shadow-sm'
                  : 'bg-white border-[#E5DCC7] text-[#4E463E] hover:border-[#FFD43B]'
              }`}
            >
              <FlipHorizontal2 className="w-4 h-4" />
              <span className="whitespace-nowrap">对称</span>
            </button>
          </div>

          <div className="w-px h-8 md:w-full md:h-px bg-[#E5DCC7] shrink-0" />

          {/* Prominent Labeled Undo / Redo Controls */}
          {(() => {
            const shortcuts = getShortcutLabels(
              detectDesktopPlatform(undefined, getDesktopBridge()?.platform)
            );
            return (
              <div className="flex md:grid md:grid-cols-2 gap-1.5 shrink-0 md:w-full">
                <button
                  type="button"
                  data-testid="undo-button"
                  disabled={!canUndo || !canEditCanvas}
                  onClick={handleUndo}
                  aria-label="撤销上一步"
                  title={`撤销上一步 (${shortcuts.undo})`}
                  className={`shrink-0 w-14 md:w-full py-2 px-1 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors disabled:opacity-35 ${
                    canUndo && canEditCanvas
                      ? 'bg-[#EAF7FF] border-[#2EB5FF] text-[#1D8AD6] hover:bg-[#D5F0FF]'
                      : 'bg-white border-[#E5DCC7] text-[#6E6254]'
                  }`}
                >
                  <Undo2 className="w-4 h-4" />
                  <span className="whitespace-nowrap">
                    {undoSteps > 0 ? `撤销 ${undoSteps}` : '撤销'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="redo-button"
                  disabled={!canRedo || !canEditCanvas}
                  onClick={handleRedo}
                  aria-label="重做"
                  title={`重做 (${shortcuts.redo})`}
                  className="shrink-0 w-12 md:w-full py-2 px-1 rounded-xl border-2 border-[#E5DCC7] bg-white hover:border-[#2EB5FF] text-[#4E463E] disabled:opacity-35 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors"
                >
                  <Redo2 className="w-4 h-4" />
                  <span className="whitespace-nowrap">重做</span>
                </button>
              </div>
            );
          })()}

          <button
            type="button"
            disabled={!canEditCanvas}
            onClick={() => canvasRef.current?.clear()}
            aria-label="清空画布"
            className="shrink-0 w-14 md:w-full py-2 px-2 rounded-xl border-2 border-[#FECACA] bg-[#FFF1F0] hover:bg-[#FEE2E2] text-[#DC2626] flex md:flex-row flex-col items-center justify-center gap-1 text-xs font-bold disabled:opacity-40 whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            <span>清空画布</span>
          </button>
        </aside>

        {/* Center Canvas Arena */}
        <main className="flex-1 min-w-0 min-h-0 p-3 md:p-5 flex items-center justify-center relative">
          {canSaveTrophy ? (
            <div
              data-testid="trophy-save-panel"
              className="paper-sheet rounded-2xl max-w-xl w-full p-5 sm:p-6 text-center flex flex-col items-center gap-3.5 relative"
            >
              <div
                aria-hidden="true"
                className="masking-tape absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-6"
              />
              <div className="inline-flex items-center gap-2 font-display text-2xl sm:text-3xl text-[#16A34A]">
                <Trophy className="w-7 h-7 text-[#F59E0B]" />
                <span>
                  {isTimeUp ? '时间到！大作已封存' : '大作已封存交卷！'}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#6E6254]">
                {isTimeUp
                  ? '快把这幅得意之作保存至本地作为战利品收藏吧，稍后自动进入匿名投票画廊'
                  : `已交卷 ${submittedCount}/${connectedPlayers.length} 人 · 等待其余画手完成，趁现在可以先保存战利品`}
              </p>
              {resolvedArtworkUrl && (
                <div className="w-full max-w-md aspect-[3/2] rounded-xl overflow-hidden border-2 border-[#E5DCC7] bg-[#FCFBF7] shadow-inner">
                  <img
                    src={resolvedArtworkUrl}
                    alt="你已完成的画作预览"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="text-xs font-bold text-[#7A6F62] font-mono-num">
                本幅共计 {mySubmission?.strokeCount ?? strokeCount} 笔 ·{' '}
                {isTimeUp ? '倒计时已结束' : `剩余时间 ${formattedTime}`}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="save-artwork-local"
                  data-saved={savedToLocal ? 'true' : 'false'}
                  disabled={!resolvedArtworkUrl || savingTrophy}
                  onClick={() => void handleSaveTrophyLocal()}
                  className={`playful-btn border-2 font-bold text-sm px-5 py-2.5 rounded-xl shadow-sm flex items-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50 ${
                    savedToLocal
                      ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D]'
                      : 'bg-[#FFD43B] hover:bg-[#FCC419] border-[#EAB308] text-[#37322D]'
                  }`}
                >
                  {savedToLocal ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {savingTrophy
                      ? '正在装裱战利品...'
                      : savedToLocal
                      ? '已保存至本地 ✓（再次保存）'
                      : '保存画作至本地'}
                  </span>
                </button>

                {isTimeUp && isHost && onProceedToVoting && (
                  <button
                    type="button"
                    data-testid="proceed-to-voting-btn"
                    onClick={onProceedToVoting}
                    className="playful-btn bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span>直接进入投票</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <DrawingCanvas
              ref={canvasRef}
              tool={tool}
              color={color}
              brushSize={brushSize}
              mirrorX={mirrorX}
              paperStyle={paperStyle}
              disabled={!canEditCanvas}
              onHistoryChange={(state) => {
                setCanUndo(state.canUndo);
                setCanRedo(state.canRedo);
                setUndoSteps(state.undoSteps);
                setStrokeCount(state.strokeCount);
              }}
            />
          )}
        </main>
      </div>

      {/* Bottom Bright Watercolor Palette, Brush Size & Paper Tint Dock */}
      <footer className="relative z-20 shrink-0 bg-[#FBF8F0] border-t-2 border-[#E2D6BE] px-3 md:px-6 py-2.5">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Multi-Palette Preset Switcher + Custom Color Picker */}
          <StudioColorPicker
            color={color}
            isEraserActive={tool === 'eraser'}
            disabled={!canEditCanvas}
            onSelectColor={(hex) => {
              setColor(hex);
              if (tool === 'eraser') setTool('marker');
            }}
          />

          {/* Brush Size Presets */}
          <div className="flex items-center gap-2" role="group" aria-label="画笔粗细">
            <span className="text-xs font-bold text-[#7A6F62] hidden sm:inline">笔触</span>
            {BRUSH_SIZES.map((sz) => {
              const active = brushSize === sz;
              const visualDot = Math.max(6, Math.min(22, Math.round(sz * 0.55)));
              return (
                <button
                  key={sz}
                  type="button"
                  disabled={hasSubmitted}
                  onClick={() => {
                    soundFx.playClick();
                    setBrushSize(sz);
                  }}
                  aria-label={`画笔粗细 ${sz}`}
                  aria-pressed={active}
                  className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center transition-colors disabled:opacity-40 ${
                    active
                      ? 'bg-[#2EB5FF] border-[#1A9BE3] shadow-sm'
                      : 'bg-white border-[#E5DCC7] hover:border-[#2EB5FF]'
                  }`}
                >
                  <span
                    className="rounded-full block"
                    style={{
                      width: visualDot,
                      height: visualDot,
                      backgroundColor: active ? '#FFFFFF' : '#37322D',
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Paper Background Selector */}
          <div className="hidden lg:flex items-center gap-1.5" role="group" aria-label="画纸底色">
            <span className="text-xs font-bold text-[#7A6F62] mr-1">画纸</span>
            {(Object.keys(PAPER_STYLES) as PaperStyleId[]).map((pid) => {
              const active = paperStyle === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  disabled={hasSubmitted}
                  onClick={() => {
                    soundFx.playClick();
                    setPaperStyle(pid);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-40 ${
                    active
                      ? 'bg-[#FFD43B] border-[#EAB308] text-[#37322D]'
                      : 'bg-white border-[#E5DCC7] text-[#6E6254] hover:border-[#FFD43B]'
                  }`}
                >
                  {PAPER_STYLES[pid].label}
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}
