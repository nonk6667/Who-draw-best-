export type ColorPaletteId = 'classic' | 'macaron' | 'neon' | 'nature' | 'portrait';

export interface PaletteSwatch {
  hex: string;
  name: string;
}

export interface ColorPalettePreset {
  id: ColorPaletteId;
  name: string;
  tagline: string;
  swatches: readonly PaletteSwatch[];
}

export const COLOR_PALETTE_PRESETS: readonly ColorPalettePreset[] = [
  {
    id: 'classic',
    name: '经典水粉',
    tagline: '百搭高饱和手绘色板',
    swatches: [
      { hex: '#2C2621', name: '浓墨黑' },
      { hex: '#6B6258', name: '炭灰' },
      { hex: '#B0A79C', name: '暖灰' },
      { hex: '#FFFFFF', name: '纯白' },
      { hex: '#EF4444', name: '朱砂红' },
      { hex: '#FB7185', name: '樱花粉' },
      { hex: '#F97316', name: '活力橙' },
      { hex: '#F59E0B', name: '琥珀黄' },
      { hex: '#FFD43B', name: '柠檬黄' },
      { hex: '#84CC16', name: '嫩芽绿' },
      { hex: '#22C55E', name: '翠绿' },
      { hex: '#14B8A6', name: '松石青' },
      { hex: '#2EB5FF', name: '天空蓝' },
      { hex: '#3B82F6', name: '钴蓝' },
      { hex: '#6366F1', name: '靛蓝' },
      { hex: '#A855F7', name: '葡萄紫' },
      { hex: '#9A5B2F', name: '栗棕' },
      { hex: '#F5CBA7', name: '暖杏' },
    ],
  },
  {
    id: 'macaron',
    name: '马卡龙',
    tagline: '软萌糖果与童话马卡龙',
    swatches: [
      { hex: '#4A3F4B', name: '可可灰' },
      { hex: '#FFFDF7', name: '奶油白' },
      { hex: '#FFB3C6', name: '草莓奶昔' },
      { hex: '#FF8FAB', name: '蜜桃粉' },
      { hex: '#FFC8A2', name: '杏子橘' },
      { hex: '#FFE599', name: '布丁黄' },
      { hex: '#E9F59E', name: '柠檬苏打' },
      { hex: '#B5EAD7', name: '薄荷冰' },
      { hex: '#8EE4AF', name: '青提冻' },
      { hex: '#A0E7E5', name: '海盐汽水' },
      { hex: '#A8D8FF', name: '棉花糖蓝' },
      { hex: '#BDB2FF', name: '香芋紫' },
      { hex: '#E2B6FF', name: '丁香紫' },
      { hex: '#F7B2BD', name: '玫瑰奶霜' },
      { hex: '#E6CCB2', name: '焦糖饼干' },
      { hex: '#B08968', name: '奶茶棕' },
    ],
  },
  {
    id: 'neon',
    name: '赛博霓虹',
    tagline: '高能荧光配黑板纸绝配',
    swatches: [
      { hex: '#0F172A', name: '午夜蓝黑' },
      { hex: '#F8FAFC', name: '极光白' },
      { hex: '#FF1493', name: '电音粉' },
      { hex: '#FF2A54', name: '激光红' },
      { hex: '#FF6B00', name: '脉冲橙' },
      { hex: '#FFE600', name: '高压黄' },
      { hex: '#CCFF00', name: '荧光酸橙' },
      { hex: '#00FF87', name: '骇客绿' },
      { hex: '#00F5D4', name: '赛博青' },
      { hex: '#00BBF9', name: '霓虹电蓝' },
      { hex: '#3A86FF', name: '全息蓝' },
      { hex: '#8338EC', name: '电光紫' },
      { hex: '#D946EF', name: '幻影洋红' },
      { hex: '#FB5607', name: '火焰霓虹' },
      { hex: '#64748B', name: '机械钛灰' },
      { hex: '#1E293B', name: '深空铁蓝' },
    ],
  },
  {
    id: 'nature',
    name: '森系大地',
    tagline: '复古插画与自然植物色调',
    swatches: [
      { hex: '#2D2926', name: '树皮墨' },
      { hex: '#F4EFE6', name: '亚麻白' },
      { hex: '#D64933', name: '红枫朱' },
      { hex: '#C86D51', name: '赤陶砖' },
      { hex: '#E09F3E', name: '秋麦金' },
      { hex: '#E9C46A', name: '向日葵' },
      { hex: '#A7C957', name: '青苔绿' },
      { hex: '#6A994E', name: '森林叶' },
      { hex: '#386641', name: '松柏深绿' },
      { hex: '#2A9D8F', name: '湖泊青' },
      { hex: '#457B9D', name: '远山蓝' },
      { hex: '#1D3557', name: '暮夜蓝' },
      { hex: '#8D5B4C', name: '胡桃木' },
      { hex: '#6F4E37', name: '烘焙咖啡' },
      { hex: '#BC986A', name: '暖沙褐' },
      { hex: '#DDA15E', name: '蜂蜜赭' },
    ],
  },
  {
    id: 'portrait',
    name: '人物肤色',
    tagline: '画人物表情包与角色必备',
    swatches: [
      { hex: '#1E1B18', name: '乌木发黑' },
      { hex: '#4A3222', name: '深棕发色' },
      { hex: '#7B4B2A', name: '栗子发色' },
      { hex: '#C68642', name: '金棕发色' },
      { hex: '#FFF0E5', name: '瓷白肤色' },
      { hex: '#FDE2CC', name: '象牙肤色' },
      { hex: '#F5CBA7', name: '自然暖肤' },
      { hex: '#E8B892', name: '阳光蜜肤' },
      { hex: '#D19A6B', name: '小麦肤色' },
      { hex: '#B07649', name: '焦糖肤色' },
      { hex: '#8D5524', name: '古铜肤色' },
      { hex: '#5C381A', name: '深褐肤色' },
      { hex: '#FF9AA2', name: '害羞腮红' },
      { hex: '#E63946', name: '元气唇红' },
      { hex: '#D9777F', name: '豆沙唇色' },
      { hex: '#FFFFFF', name: '高光眼白' },
    ],
  },
] as const;

const HEX_3_REGEX = /^#?[0-9a-fA-F]{3}$/;
const HEX_6_REGEX = /^#?[0-9a-fA-F]{6}$/;

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim();
  if (HEX_6_REGEX.test(trimmed)) {
    const clean = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    return `#${clean.toUpperCase()}`;
  }
  if (HEX_3_REGEX.test(trimmed)) {
    const clean = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    const expanded = clean
      .split('')
      .map((c) => c + c)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

export function getPaletteById(id: ColorPaletteId): ColorPalettePreset {
  return COLOR_PALETTE_PRESETS.find((p) => p.id === id) ?? COLOR_PALETTE_PRESETS[0];
}

export function addRecentCustomColor(
  recent: readonly string[],
  rawHex: string,
  maxCount: number = 8
): string[] {
  const normalized = normalizeHexColor(rawHex);
  if (!normalized) return [...recent];
  const filtered = recent.filter((c) => c.toUpperCase() !== normalized);
  return [normalized, ...filtered].slice(0, Math.max(1, maxCount));
}
