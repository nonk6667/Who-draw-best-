import { Play, Download, LogOut, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  isMultiplayer: boolean;
  muted: boolean;
  canDownloadCanvas: boolean;
  onResume: () => void;
  onDownloadCanvas?: () => void;
  onToggleMute: () => void;
  onLeaveRoom: () => void;
}

export function PauseModal({
  isMultiplayer,
  muted,
  canDownloadCanvas,
  onResume,
  onDownloadCanvas,
  onToggleMute,
  onLeaveRoom,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-50 bg-[#3B240E]/55 flex items-center justify-center p-4"
    >
      <div className="paper-sheet rounded-2xl max-w-sm w-full p-6 flex flex-col gap-5 relative">
        <div
          aria-hidden="true"
          className="masking-tape absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-6"
        />
        <div className="text-center">
          <h2 id="pause-modal-title" className="font-display text-3xl text-[#37322D]">
            画室菜单
          </h2>
          <p className="text-xs font-medium text-[#7A6F62] mt-1.5">
            {isMultiplayer
              ? '提示：联机对局倒计时由服务器实时同步，不会因打开菜单而暂停'
              : '随时可以继续创作或保存当前画作'}
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="sticky-btn w-full bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white font-display text-2xl py-3 px-5 rounded-xl flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>继续创作 (Esc)</span>
          </button>

          {canDownloadCanvas && onDownloadCanvas && (
            <button
              type="button"
              onClick={onDownloadCanvas}
              className="playful-btn w-full bg-white hover:bg-[#EAF7FF] border-2 border-[#E5DCC7] text-[#37322D] font-bold text-sm py-3 px-5 rounded-xl flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#1D8AD6]" />
              <span>保存当前画作为 PNG</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="playful-btn w-full bg-white hover:bg-[#EAF7FF] border-2 border-[#E5DCC7] text-[#37322D] font-bold text-sm py-3 px-5 rounded-xl flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#F0656C]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#16A34A]" />
            )}
            <span>{muted ? '音效已静音 · 点击开启' : '音效开启中 · 点击静音'}</span>
          </button>

          <button
            type="button"
            onClick={onLeaveRoom}
            className="playful-btn w-full bg-[#F0656C] hover:bg-[#DF5259] text-white font-bold text-sm py-3 px-5 rounded-xl shadow-sm flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>离开房间返回标题</span>
          </button>
        </div>
      </div>
    </div>
  );
}
