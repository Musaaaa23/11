import React from 'react';
import {
  Compass,
  Flame,
  Gem,
  GraduationCap,
  Shield,
  TrendingUp,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import type { GroupCategory, GroupEmblem, Language } from '../../types/market';

export const GROUP_EMBLEMS: { id: GroupEmblem; icon: React.ReactNode }[] = [
  { id: 'compass', icon: <Compass className="w-5 h-5" /> },
  { id: 'trending', icon: <TrendingUp className="w-5 h-5" /> },
  { id: 'shield', icon: <Shield className="w-5 h-5" /> },
  { id: 'flame', icon: <Flame className="w-5 h-5" /> },
  { id: 'gem', icon: <Gem className="w-5 h-5" /> },
  { id: 'graduation', icon: <GraduationCap className="w-5 h-5" /> },
];

export const GROUP_ACCENTS = [
  '#2962FF',
  '#089981',
  '#D97706',
  '#7C3AED',
  '#0EA5E9',
  '#E11D48',
];

export const GROUP_CATEGORIES: GroupCategory[] = [
  'smc',
  'gold_fx',
  'crypto',
  'scalping',
  'swing',
  'education',
];

export function getGroupCategoryLabel(cat: GroupCategory, lang: Language): string {
  switch (cat) {
    case 'smc':
      return t(lang, 'groupCatSmc');
    case 'scalping':
      return t(lang, 'groupCatScalping');
    case 'swing':
      return t(lang, 'groupCatSwing');
    case 'crypto':
      return t(lang, 'groupCatCrypto');
    case 'gold_fx':
      return t(lang, 'groupCatGoldFx');
    case 'education':
    default:
      return t(lang, 'groupCatEducation');
  }
}

export const GroupEmblemBadge: React.FC<{
  emblem: GroupEmblem;
  accentColor: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ emblem, accentColor, size = 'md' }) => {
  const iconNode =
    GROUP_EMBLEMS.find((e) => e.id === emblem)?.icon ?? <Compass className="w-5 h-5" />;
  const boxCls =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-11 h-11 rounded-2xl';

  return (
    <div
      className={`${boxCls} flex items-center justify-center text-white shrink-0`}
      style={{ backgroundColor: accentColor || '#2962FF' }}
    >
      {iconNode}
    </div>
  );
};
