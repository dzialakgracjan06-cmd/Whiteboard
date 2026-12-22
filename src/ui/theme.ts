import type { CSSProperties } from 'react';
import type { BoardTheme } from '../types';

export type UiThemeTokens = {
  isDark: boolean;
  surfaceBg: string;
  activeBg: string;
  textPrimary: string;
  textMuted: string;
  textDisabled: string;
  borderCol: string;
  surface: CSSProperties;
  iconBtn: (active: boolean, disabled?: boolean) => CSSProperties;
  divider: CSSProperties;
};

export function getUiTheme(theme: BoardTheme): UiThemeTokens {
  const isDark = theme === 'dark';

  const surfaceBg = isDark ? '#2a2b30' : '#ffffff';
  const activeBg = isDark ? '#3a3c42' : '#f1f5f9';
  const textPrimary = isDark ? '#f4f4f5' : '#0f172a';
  const textMuted = isDark ? '#a1a1aa' : '#64748b';
  const textDisabled = isDark ? '#52525b' : '#cbd5e1';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.09)';

  const surface: CSSProperties = {
    background: surfaceBg,
    border: `1px solid ${borderCol}`,
    boxShadow: isDark
      ? '0 6px 20px rgba(0, 0, 0, 0.35), 0 1px 3px rgba(0, 0, 0, 0.25)'
      : '0 4px 16px rgba(15, 23, 42, 0.07), 0 1px 3px rgba(15, 23, 42, 0.04)',
    transform: 'translateZ(0)',
  };

  const iconBtn = (active: boolean, disabled = false): CSSProperties => ({
    width: 34,
    height: 34,
    borderRadius: 10,
    border: 'none',
    outline: 'none',
    background: active ? activeBg : 'transparent',
    color: disabled ? textDisabled : active ? textPrimary : textMuted,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'default' : 'pointer',
    padding: 0,
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
  });

  const divider: CSSProperties = {
    width: 1,
    height: 18,
    background: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)',
    margin: '0 3px',
    flexShrink: 0,
  };

  return {
    isDark,
    surfaceBg,
    activeBg,
    textPrimary,
    textMuted,
    textDisabled,
    borderCol,
    surface,
    iconBtn,
    divider,
  };
}