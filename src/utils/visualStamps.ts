export interface VisualStampDef {
  id: string;
  kind: 'icon' | 'sticker' | 'emoji';
  value: string;
  labelAr: string;
  labelEn: string;
  defaultColor?: string;
}

export const VISUAL_ICONS: VisualStampDef[] = [
  { id: 'icon-star', kind: 'icon', value: '★', labelAr: 'نجمة', labelEn: 'Star', defaultColor: '#F59E0B' },
  { id: 'icon-target', kind: 'icon', value: '◎', labelAr: 'هدف', labelEn: 'Target', defaultColor: '#089981' },
  { id: 'icon-check', kind: 'icon', value: '✓', labelAr: 'تأكيد', labelEn: 'Confirm', defaultColor: '#089981' },
  { id: 'icon-cross', kind: 'icon', value: '✕', labelAr: 'إلغاء', labelEn: 'Cancel', defaultColor: '#F23645' },
  { id: 'icon-warn', kind: 'icon', value: '▲', labelAr: 'تنبيه', labelEn: 'Alert', defaultColor: '#F59E0B' },
  { id: 'icon-bolt', kind: 'icon', value: '⚡', labelAr: 'سيولة', labelEn: 'Impulse', defaultColor: '#2962FF' },
  { id: 'icon-diamond', kind: 'icon', value: '◆', labelAr: 'ماسة', labelEn: 'Diamond', defaultColor: '#38BDF8' },
  { id: 'icon-crown', kind: 'icon', value: '♛', labelAr: 'قمة', labelEn: 'Crown', defaultColor: '#F59E0B' },
  { id: 'icon-flag', kind: 'icon', value: '⚑', labelAr: 'علم', labelEn: 'Flag', defaultColor: '#2962FF' },
  { id: 'icon-anchor', kind: 'icon', value: '⚓', labelAr: 'ارتكاز', labelEn: 'Anchor', defaultColor: '#64748B' },
  { id: 'icon-up', kind: 'icon', value: '⬆', labelAr: 'صعود قوي', labelEn: 'Strong Up', defaultColor: '#089981' },
  { id: 'icon-down', kind: 'icon', value: '⬇', labelAr: 'هبوط قوي', labelEn: 'Strong Down', defaultColor: '#F23645' },
];

export const VISUAL_STICKERS: VisualStampDef[] = [
  { id: 'stk-bull', kind: 'sticker', value: '🐂', labelAr: 'ثور صاعد', labelEn: 'Bullish' },
  { id: 'stk-bear', kind: 'sticker', value: '🐻', labelAr: 'دب هابط', labelEn: 'Bearish' },
  { id: 'stk-rocket', kind: 'sticker', value: '🚀', labelAr: 'انطلاق', labelEn: 'Breakout' },
  { id: 'stk-target', kind: 'sticker', value: '🎯', labelAr: 'إصابة هدف', labelEn: 'Take Profit' },
  { id: 'stk-money', kind: 'sticker', value: '💰', labelAr: 'سيولة', labelEn: 'Liquidity' },
  { id: 'stk-fire', kind: 'sticker', value: '🔥', labelAr: 'زخم عالي', labelEn: 'Hot Momentum' },
  { id: 'stk-gem', kind: 'sticker', value: '💎', labelAr: 'ثبات', labelEn: 'Diamond Hands' },
  { id: 'stk-trophy', kind: 'sticker', value: '🏆', labelAr: 'أفضل صفقة', labelEn: 'Winner' },
  { id: 'stk-stop', kind: 'sticker', value: '🛑', labelAr: 'وقف خسارة', labelEn: 'Stop Zone' },
  { id: 'stk-chart-up', kind: 'sticker', value: '📈', labelAr: 'اتجاه صاعد', labelEn: 'Uptrend' },
  { id: 'stk-chart-down', kind: 'sticker', value: '📉', labelAr: 'اتجاه هابط', labelEn: 'Downtrend' },
  { id: 'stk-brain', kind: 'sticker', value: '🧠', labelAr: 'خطة ذكية', labelEn: 'Smart Money' },
];

export const VISUAL_EMOJIS: string[] = [
  '🎯', '🚀', '📈', '📉', '💰', '💵', '🔥', '⚡',
  '💎', '🏆', '👑', '⭐', '✅', '❌', '⚠️', '🛑',
  '👀', '🧠', '💡', '🔔', '📌', '📍', '🔒', '🔓',
  '🟢', '🔴', '🟡', '🔵', '⬆️', '⬇️', '↗️', '↘️',
  '💯', '🤝', '💪', '🎉', '⏳', '🕐', '📊', '🧲',
];
