export interface CategoryTheme {
  accentHex: string;
  accentTextClass: string;
  borderHoverClass: string;
  softBgClass: string;
  glowStyle: string;
  buttonHoverClass: string;
  gradientClass: string;
}

const DEFAULT_THEME: CategoryTheme = {
  accentHex: '#22C55E',
  accentTextClass: 'text-[#34D399]',
  borderHoverClass: 'hover:border-[#22C55E]/55',
  softBgClass: 'bg-[#22C55E]/10',
  glowStyle: 'rgba(34, 197, 94, 0.14)',
  buttonHoverClass: 'hover:bg-[#22C55E] hover:text-[#04120C]',
  gradientClass: 'from-[#22C55E]/16 via-transparent to-transparent',
};

export const CATEGORY_THEMES: Record<string, CategoryTheme> = {
  'fifa-world-cup': {
    accentHex: '#FACC15',
    accentTextClass: 'text-[#FACC15]',
    borderHoverClass: 'hover:border-[#FACC15]/55',
    softBgClass: 'bg-[#FACC15]/10',
    glowStyle: 'rgba(250, 204, 21, 0.15)',
    buttonHoverClass: 'hover:bg-[#FACC15] hover:text-[#110D02]',
    gradientClass: 'from-[#F59E0B]/18 via-transparent to-transparent',
  },
  afcon: {
    accentHex: '#FB923C',
    accentTextClass: 'text-[#FB923C]',
    borderHoverClass: 'hover:border-[#FB923C]/55',
    softBgClass: 'bg-[#FB923C]/10',
    glowStyle: 'rgba(251, 146, 60, 0.15)',
    buttonHoverClass: 'hover:bg-[#FB923C] hover:text-[#160802]',
    gradientClass: 'from-[#F97316]/18 via-transparent to-transparent',
  },
  'premier-league': {
    accentHex: '#A78BFA',
    accentTextClass: 'text-[#C4B5FD]',
    borderHoverClass: 'hover:border-[#A78BFA]/55',
    softBgClass: 'bg-[#A78BFA]/10',
    glowStyle: 'rgba(139, 92, 246, 0.16)',
    buttonHoverClass: 'hover:bg-[#A78BFA] hover:text-[#0C0619]',
    gradientClass: 'from-[#8B5CF6]/18 via-transparent to-transparent',
  },
  'champions-league': {
    accentHex: '#38BDF8',
    accentTextClass: 'text-[#38BDF8]',
    borderHoverClass: 'hover:border-[#38BDF8]/60',
    softBgClass: 'bg-[#38BDF8]/10',
    glowStyle: 'rgba(56, 189, 248, 0.17)',
    buttonHoverClass: 'hover:bg-[#38BDF8] hover:text-[#03131E]',
    gradientClass: 'from-[#0284C7]/20 via-transparent to-transparent',
  },
  'la-liga': {
    accentHex: '#FB7185',
    accentTextClass: 'text-[#FB7185]',
    borderHoverClass: 'hover:border-[#FB7185]/55',
    softBgClass: 'bg-[#FB7185]/10',
    glowStyle: 'rgba(244, 63, 94, 0.16)',
    buttonHoverClass: 'hover:bg-[#FB7185] hover:text-[#190409]',
    gradientClass: 'from-[#F43F5E]/18 via-transparent to-transparent',
  },
  'ugandan-football': {
    accentHex: '#FACC15',
    accentTextClass: 'text-[#FDE047]',
    borderHoverClass: 'hover:border-[#FACC15]/60',
    softBgClass: 'bg-[#FACC15]/10',
    glowStyle: 'rgba(250, 204, 21, 0.17)',
    buttonHoverClass: 'hover:bg-[#FACC15] hover:text-[#120E02]',
    gradientClass: 'from-[#FACC15]/18 via-transparent to-transparent',
  },
  'football-history': {
    accentHex: '#F59E0B',
    accentTextClass: 'text-[#FBBF24]',
    borderHoverClass: 'hover:border-[#F59E0B]/55',
    softBgClass: 'bg-[#F59E0B]/10',
    glowStyle: 'rgba(245, 158, 11, 0.15)',
    buttonHoverClass: 'hover:bg-[#F59E0B] hover:text-[#140B02]',
    gradientClass: 'from-[#D97706]/18 via-transparent to-transparent',
  },
  'international-football': {
    accentHex: '#2DD4BF',
    accentTextClass: 'text-[#2DD4BF]',
    borderHoverClass: 'hover:border-[#2DD4BF]/55',
    softBgClass: 'bg-[#2DD4BF]/10',
    glowStyle: 'rgba(45, 212, 191, 0.15)',
    buttonHoverClass: 'hover:bg-[#2DD4BF] hover:text-[#041513]',
    gradientClass: 'from-[#14B8A6]/18 via-transparent to-transparent',
  },
};

export function getCategoryTheme(categoryId: string): CategoryTheme {
  return CATEGORY_THEMES[categoryId] ?? DEFAULT_THEME;
}

export type ArenaMood = 'emerald' | 'cyan' | 'gold';

export const ARENA_MOODS: Record<
  ArenaMood,
  {
    label: string;
    primaryHex: string;
    secondaryHex: string;
    fogHex: string;
    lightKeyHex: number;
    lightRimHex: number;
    ringAHex: number;
    ringBHex: number;
    pitchGlowHex: number;
    swatchClass: string;
    textClass: string;
  }
> = {
  emerald: {
    label: 'Emerald',
    primaryHex: '#22C55E',
    secondaryHex: '#22D3EE',
    fogHex: '#060A0F',
    lightKeyHex: 0xfff5e4,
    lightRimHex: 0x22d3ee,
    ringAHex: 0xf59e0b,
    ringBHex: 0x22c55e,
    pitchGlowHex: 0x10b981,
    swatchClass: 'bg-[#22C55E]',
    textClass: 'text-[#34D399]',
  },
  cyan: {
    label: 'Champions',
    primaryHex: '#38BDF8',
    secondaryHex: '#A78BFA',
    fogHex: '#060A14',
    lightKeyHex: 0xe6f6ff,
    lightRimHex: 0x8b5cf6,
    ringAHex: 0x38bdf8,
    ringBHex: 0xa78bfa,
    pitchGlowHex: 0x06b6d4,
    swatchClass: 'bg-[#38BDF8]',
    textClass: 'text-[#38BDF8]',
  },
  gold: {
    label: 'Cranes Gold',
    primaryHex: '#FACC15',
    secondaryHex: '#FB923C',
    fogHex: '#0B0A07',
    lightKeyHex: 0xfff1d6,
    lightRimHex: 0xfb923c,
    ringAHex: 0xfacc15,
    ringBHex: 0x22c55e,
    pitchGlowHex: 0xf59e0b,
    swatchClass: 'bg-[#FACC15]',
    textClass: 'text-[#FACC15]',
  },
};

export type AnimationMode = 'broadcast' | 'freekick' | 'vortex' | 'dropkick';

export interface AnimationModeConfig {
  id: AnimationMode;
  label: string;
  description: string;
}

export const ANIMATION_MODES: AnimationModeConfig[] = [
  {
    id: 'broadcast',
    label: 'Broadcast',
    description: 'Swirling stadium fly-around with glowing energy ribbons',
  },
  {
    id: 'freekick',
    label: 'Curved Shot',
    description: 'Banana free-kick flight path with comet trail and goal burst',
  },
  {
    id: 'vortex',
    label: 'Vortex',
    description: 'High-speed gyro spin with spiral plasma streams',
  },
  {
    id: 'dropkick',
    label: 'Drop Kick',
    description: 'Keyframed slam bounce with squash-and-stretch shockwave',
  },
];

