import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Palette, Pipette, X } from 'lucide-react';
import {
  COLOR_PALETTE_PRESETS,
  addRecentCustomColor,
  getPaletteById,
  normalizeHexColor,
  type ColorPaletteId,
} from '../game/colorPalettes';
import { soundFx } from '../game/soundFx';

interface StudioColorPickerProps {
  color: string;
  isEraserActive: boolean;
  disabled: boolean;
  onSelectColor: (hex: string) => void;
}

export function StudioColorPicker({
  color,
  isEraserActive,
  disabled,
  onSelectColor,
}: StudioColorPickerProps) {
  const [activePaletteId, setActivePaletteId] = useState<ColorPaletteId>('classic');
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(color.toUpperCase());
  const [hexInvalid, setHexInvalid] = useState(false);
  const [recentCustom, setRecentCustom] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activePalette = getPaletteById(activePaletteId);

  // Sync hex draft when external color changes
  useEffect(() => {
    setHexDraft(color.toUpperCase());
    setHexInvalid(false);
  }, [color]);

  // Auto-close popover if canvas locks (submitted / time up)
  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  // Close popover when clicking outside
  useEffect(() => {
    if (!open) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer);
    return () => window.removeEventListener('pointerdown', handleOutsidePointer);
  }, [open]);

  const applyCustomColor = (rawHex: string, recordInRecent: boolean = true) => {
    const normalized = normalizeHexColor(rawHex);
    if (!normalized) {
      setHexInvalid(true);
      return false;
    }
    setHexInvalid(false);
    setHexDraft(normalized);
    if (recordInRecent) {
      setRecentCustom((prev) => addRecentCustomColor(prev, normalized, 8));
    }
    onSelectColor(normalized);
    return true;
  };

  const handleHexSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (applyCustomColor(hexDraft, true)) {
      soundFx.playClick();
    }
  };

  const normalizedCurrent = color.toUpperCase();

  return (
    <div ref={containerRef} className="relative flex items-center gap-2 flex-wrap">
      {/* Trigger Button for Preset Palettes & Free Custom Color Picker */}
      <button
        type="button"
        data-testid="custom-color-toggle"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="打开自定义颜色与预设调色板"
        onClick={() => {
          soundFx.playClick();
          setOpen((v) => !v);
        }}
        className={`playful-btn h-9 px-2.5 rounded-xl border-2 flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap transition-colors disabled:opacity-40 ${
          open
            ? 'bg-[#2EB5FF] border-[#1A9BE3] text-white shadow-sm'
            : 'bg-white border-[#DDD2BC] hover:border-[#2EB5FF] text-[#37322D]'
        }`}
      >
        <span
          className="w-4 h-4 rounded-full border border-[#37322D]/40 shrink-0 shadow-xs"
          style={{ backgroundColor: color }}
        />
        <Palette className="w-3.5 h-3.5 shrink-0" />
        <span>{activePalette.name}</span>
      </button>

      {/* Active Palette Quick Swatches in Dock */}
      <div
        data-testid="dock-palette-swatches"
        className="flex items-center gap-1.5 flex-wrap"
        role="group"
        aria-label={`颜料调色板：${activePalette.name}`}
      >
        {activePalette.swatches.map((swatch) => {
          const selected = normalizedCurrent === swatch.hex && !isEraserActive;
          return (
            <button
              key={swatch.hex}
              type="button"
              disabled={disabled}
              title={`${swatch.name} (${swatch.hex})`}
              onClick={() => {
                soundFx.playClick();
                onSelectColor(swatch.hex);
              }}
              aria-label={`选择颜色 ${swatch.hex}`}
              aria-pressed={selected}
              className={`w-7 h-7 rounded-full border-2 transition-transform disabled:opacity-40 ${
                selected
                  ? 'border-[#2EB5FF] scale-120 ring-2 ring-[#2EB5FF]/40 shadow-sm'
                  : 'border-[#D5C9B2] hover:scale-110'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}
      </div>

      {/* Floating Cream-Paper Custom Color & Multi-Palette Popover */}
      {open && !disabled && (
        <div
          role="dialog"
          aria-label="自定义颜色选择器与预设调色板"
          data-testid="custom-color-popover"
          className="paper-sheet absolute bottom-full left-0 mb-3 z-40 w-[332px] sm:w-[404px] rounded-2xl border-2 border-[#DDD2BC] p-4 shadow-2xl flex flex-col gap-3"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#EAE1CE] pb-2">
            <div>
              <div className="font-display text-lg text-[#37322D] leading-tight">
                调色板与自定义取色
              </div>
              <div className="text-[11px] font-bold text-[#7A6F62]">
                {activePalette.name} · {activePalette.tagline}
              </div>
            </div>
            <button
              type="button"
              aria-label="关闭颜色选择器"
              onClick={() => setOpen(false)}
              className="w-7 h-7 rounded-lg bg-[#F0E9D8] hover:bg-[#F0656C] hover:text-white text-[#5F5448] flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 5 Curated Preset Palette Tabs */}
          <div
            data-testid="palette-preset-tabs"
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="预设调色板"
          >
            {COLOR_PALETTE_PRESETS.map((preset) => {
              const isCurrent = preset.id === activePaletteId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  data-testid={`palette-tab-${preset.id}`}
                  onClick={() => {
                    soundFx.playClick();
                    setActivePaletteId(preset.id);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                    isCurrent
                      ? 'bg-[#2EB5FF] text-white shadow-xs'
                      : 'bg-[#F0E9D8] text-[#5F5448] hover:bg-[#E5DCC7]'
                  }`}
                >
                  <span className="flex -space-x-1">
                    {preset.swatches.slice(4, 7).map((sw) => (
                      <span
                        key={sw.hex}
                        className="w-2.5 h-2.5 rounded-full border border-white"
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </span>
                  <span>{preset.name}</span>
                </button>
              );
            })}
          </div>

          {/* Active Preset Swatch Grid */}
          <div
            data-testid="popover-swatch-grid"
            className="grid grid-cols-8 gap-2 bg-white border-2 border-[#E6DEC9] rounded-xl p-2.5"
          >
            {activePalette.swatches.map((swatch) => {
              const selected = normalizedCurrent === swatch.hex && !isEraserActive;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={`${swatch.name} (${swatch.hex})`}
                  aria-label={`${swatch.name} ${swatch.hex}`}
                  aria-pressed={selected}
                  onClick={() => {
                    soundFx.playClick();
                    onSelectColor(swatch.hex);
                  }}
                  className={`w-8 h-8 rounded-full border-2 mx-auto transition-transform ${
                    selected
                      ? 'border-[#2EB5FF] scale-115 ring-2 ring-[#2EB5FF]/45 shadow-sm'
                      : 'border-[#D5C9B2] hover:scale-110'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>

          {/* Free Custom Color Picker + Hex Code Input */}
          <form
            onSubmit={handleHexSubmit}
            className="bg-[#F3EEE1] border-2 border-[#E6DEC9] rounded-xl p-2.5 flex items-center gap-2"
          >
            <label
              htmlFor="studio-native-color-input"
              className="relative w-10 h-9 rounded-xl border-2 border-[#37322D]/25 overflow-hidden shrink-0 cursor-pointer shadow-xs flex items-center justify-center"
              style={{ backgroundColor: color }}
              title="点击自由拾取任意颜色"
            >
              <input
                id="studio-native-color-input"
                data-testid="native-color-input"
                type="color"
                aria-label="自由取色器"
                value={normalizeHexColor(color) ?? '#2C2621'}
                onChange={(e) => {
                  applyCustomColor(e.target.value, true);
                }}
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
              />
              <Pipette className="w-4 h-4 text-white drop-shadow pointer-events-none" />
            </label>

            <div className="flex-1 min-w-0">
              <label htmlFor="studio-hex-color-input" className="sr-only">
                自定义十六进制色值
              </label>
              <input
                id="studio-hex-color-input"
                data-testid="hex-color-input"
                type="text"
                maxLength={7}
                value={hexDraft}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setHexDraft(val);
                  if (hexInvalid) setHexInvalid(false);
                  const maybe = normalizeHexColor(val);
                  if (maybe && (val.length === 7 || (val.length === 6 && !val.startsWith('#')))) {
                    applyCustomColor(maybe, true);
                  }
                }}
                placeholder="#FF1493"
                className={`w-full bg-white text-[#37322D] font-mono-num text-sm font-bold rounded-lg px-2.5 py-1.5 border-2 focus:outline-none ${
                  hexInvalid
                    ? 'border-[#F0656C]'
                    : 'border-[#DDD2BC] focus:border-[#2EB5FF]'
                }`}
              />
            </div>

            <button
              type="submit"
              data-testid="apply-hex-button"
              className="playful-btn bg-[#2EB5FF] hover:bg-[#1CA3EE] text-white text-xs font-extrabold px-3 py-2 rounded-lg whitespace-nowrap shrink-0"
            >
              使用此色
            </button>
          </form>

          {/* Recent Custom Colors Strip */}
          {recentCustom.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#7A6F62] shrink-0">最近自选</span>
              <div
                data-testid="recent-custom-colors"
                className="flex items-center gap-1.5 flex-wrap"
              >
                {recentCustom.map((hex) => {
                  const selected = normalizedCurrent === hex && !isEraserActive;
                  return (
                    <button
                      key={hex}
                      type="button"
                      title={`最近自选 ${hex}`}
                      aria-label={`选择最近自选颜色 ${hex}`}
                      onClick={() => {
                        soundFx.playClick();
                        onSelectColor(hex);
                      }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        selected
                          ? 'border-[#2EB5FF] scale-115 ring-2 ring-[#2EB5FF]/40'
                          : 'border-[#D5C9B2] hover:scale-110'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
