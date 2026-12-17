import type React from 'react';

export const getSurfaceHudBg = (isBlackTheme: boolean): string =>
  isBlackTheme ? 'rgba(12, 14, 18, 0.90)' : 'rgba(15, 23, 42, 0.86)';

export const HUD_TOP_WRAPPER =
  'absolute left-3 right-3 z-20 flex justify-center pointer-events-none';

export const HUD_TOP_STYLE: React.CSSProperties = {
  top: 'max(12px, var(--app-safe-top, env(safe-area-inset-top, 0px)))',
};

export const HUD_BOTTOM_WRAPPER =
  'absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 w-[96%] max-w-2xl flex flex-col items-center pointer-events-none';

export const HUD_BOTTOM_STYLE: React.CSSProperties = {
  paddingBottom: 'var(--app-safe-bottom, env(safe-area-inset-bottom, 0px))',
};

export const HUD_CARD_SHELL =
  'pointer-events-auto w-full rounded-2xl border border-white/15 text-white shadow-2xl';

export const HUD_SUBPANEL =
  'rounded-xl bg-white/10 border border-white/10';

export const HUD_TAB_TRACK =
  'flex items-center gap-1.5 bg-white/10 p-1 rounded-xl';

export const HUD_TAB_BTN_BASE =
  'py-1.5 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap';

export const HUD_TAB_BTN_ACTIVE = 'bg-amber-400 text-slate-950';
export const HUD_TAB_BTN_INACTIVE = 'text-white/85 hover:bg-white/10';

export const HUD_SEGMENT_TRACK =
  'flex items-center gap-1 bg-white/10 p-1 rounded-xl shrink-0';

export const HUD_SEGMENT_BTN_BASE =
  'px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors';

export const HUD_SEGMENT_BTN_ACTIVE = 'bg-amber-400 text-slate-950';
export const HUD_SEGMENT_BTN_INACTIVE = 'text-white/85 hover:bg-white/10';

export const HUD_BTN_ACTIVE =
  'bg-amber-400 text-slate-950 border-amber-300 font-extrabold hover:bg-amber-300';

export const HUD_BTN_INACTIVE =
  'bg-white/10 text-white border-white/10 font-bold hover:bg-white/20';

export const HUD_BTN_PRIMARY =
  'bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-300 font-extrabold cursor-pointer transition-colors';

export const HUD_BTN_SECONDARY =
  'bg-white/10 hover:bg-white/20 border border-white/10 text-white cursor-pointer transition-colors';

export const HUD_CIRCLE_BTN =
  'w-8 h-8 rounded-full bg-white/15 hover:bg-amber-400 hover:text-slate-950 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors';

export const HUD_SWITCH_TRACK_BASE =
  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer';
export const HUD_SWITCH_TRACK_ON = 'bg-amber-400 border-amber-300';
export const HUD_SWITCH_TRACK_OFF = 'bg-white/15 border-white/20';

export const HUD_BADGE_ACCENT =
  'px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/35 text-amber-300 font-extrabold shrink-0';
export const HUD_BADGE_SOLID =
  'px-2 py-0.5 rounded-lg bg-amber-400 border border-amber-300 text-slate-950 font-extrabold shrink-0';
