export const Colors = {
  // Brand
  primary:    '#15803d',
  primaryLight:'#22c55e',
  primaryBg:  '#f0fdf4',
  primaryMid: '#16a34a',

  // Neutrals
  white:  '#ffffff',
  black:  '#0a0a0a',
  gray50: '#f9fafb',
  gray100:'#f3f4f6',
  gray200:'#e5e7eb',
  gray300:'#d1d5db',
  gray400:'#9ca3af',
  gray500:'#6b7280',
  gray600:'#4b5563',
  gray700:'#374151',
  gray800:'#1f2937',
  gray900:'#111827',

  // Status
  success:     '#16a34a',
  successBg:   '#dcfce7',
  warning:     '#d97706',
  warningBg:   '#fef3c7',
  error:       '#dc2626',
  errorBg:     '#fee2e2',
  info:        '#2563eb',
  infoBg:      '#dbeafe',

  // Background
  bg:          '#f8fafc',
  surface:     '#ffffff',
  surfaceAlt:  '#f1f5f9',

  // Dark theme surface (for cards on dark bg)
  dark:        '#0f172a',
  darkSurface: '#1e293b',
  darkBorder:  '#334155',
};

export const Typography = {
  // Font sizes
  xs:   11,
  sm:   13,
  base: 15,
  lg:   17,
  xl:   20,
  '2xl':24,
  '3xl':30,

  // Weights
  regular: '400',
  medium:  '500',
  semibold:'600',
  bold:    '700',
};

export const Spacing = {
  1:  4,
  2:  8,
  3:  12,
  4:  16,
  5:  20,
  6:  24,
  8:  32,
  10: 40,
  12: 48,
  16: 64,
};

export const Radius = {
  sm:  6,
  md:  10,
  lg:  16,
  xl:  24,
  full: 999,
};

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
};
