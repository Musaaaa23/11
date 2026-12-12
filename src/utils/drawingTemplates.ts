import type { DrawingObject, DrawingTemplate } from '../types/market';

const STORAGE_KEY = 'nextick_drawing_templates_v1';

export const DEFAULT_DRAWING_TEMPLATES: DrawingTemplate[] = [
  {
    id: 'tpl-kz-asian',
    name: 'Killzones Asian [3:30AM-5:30AM]',
    color: '#A855F7',
    lineWidth: 1,
    lineStyle: 'dashed',
    opacity: 0.75,
    labelText: 'Asian KZ [3:30-5:30]',
    textBold: true,
    textSize: 11,
    textAlignH: 'center',
    textAlignV: 'top',
  },
  {
    id: 'tpl-kz-london',
    name: 'Killzones London [9:00AM-12:00PM]',
    color: '#2962FF',
    lineWidth: 1,
    lineStyle: 'dashed',
    opacity: 0.75,
    labelText: 'London KZ [9:00-12:00]',
    textBold: true,
    textSize: 11,
    textAlignH: 'center',
    textAlignV: 'top',
  },
  {
    id: 'tpl-kz-ny',
    name: 'Killzones New York [2:00PM-5:00PM]',
    color: '#F59E0B',
    lineWidth: 1,
    lineStyle: 'dashed',
    opacity: 0.75,
    labelText: 'NY KZ [2:00-5:00]',
    textBold: true,
    textSize: 11,
    textAlignH: 'center',
    textAlignV: 'top',
  },
  {
    id: 'tpl-ob-bear',
    name: 'OB-',
    color: '#F23645',
    lineWidth: 1,
    lineStyle: 'solid',
    opacity: 0.85,
    labelText: 'OB-',
    textBold: true,
    textSize: 11,
    textAlignH: 'right',
    textAlignV: 'middle',
  },
  {
    id: 'tpl-bs',
    name: 'BS',
    color: '#089981',
    lineWidth: 1,
    lineStyle: 'dashed',
    opacity: 0.9,
    labelText: 'BSL',
    textBold: true,
    textSize: 11,
    textAlignH: 'center',
    textAlignV: 'top',
  },
  {
    id: 'tpl-cbdr',
    name: 'cbdr-9:00PM-3:00AM',
    color: '#38BDF8',
    lineWidth: 1,
    lineStyle: 'dotted',
    opacity: 0.75,
    labelText: 'CBDR 9PM-3AM',
    textBold: false,
    textSize: 11,
    textAlignH: 'center',
    textAlignV: 'top',
  },
  {
    id: 'tpl-d00',
    name: 'D-00',
    color: '#2962FF',
    lineWidth: 1,
    lineStyle: 'dashed',
    opacity: 0.9,
    labelText: 'D-00',
    textBold: true,
    textSize: 11,
    textAlignH: 'right',
    textAlignV: 'top',
  },
  {
    id: 'tpl-mss',
    name: 'MSS',
    color: '#A855F7',
    lineWidth: 2,
    lineStyle: 'solid',
    opacity: 0.95,
    labelText: 'MSS',
    textBold: true,
    textSize: 12,
    textAlignH: 'center',
    textAlignV: 'top',
  },
  {
    id: 'tpl-ob-bull',
    name: '+OB',
    color: '#089981',
    lineWidth: 1,
    lineStyle: 'solid',
    opacity: 0.85,
    labelText: '+OB',
    textBold: true,
    textSize: 11,
    textAlignH: 'right',
    textAlignV: 'middle',
  },
  {
    id: 'tpl-sicd',
    name: 'SICD',
    color: '#EC4899',
    lineWidth: 1,
    lineStyle: 'dashed',
    opacity: 0.85,
    labelText: 'SICD',
    textBold: true,
    textSize: 11,
    textAlignH: 'center',
    textAlignV: 'middle',
  },
  {
    id: 'tpl-w00',
    name: 'W-00',
    color: '#F59E0B',
    lineWidth: 2,
    lineStyle: 'dashed',
    opacity: 0.9,
    labelText: 'W-00',
    textBold: true,
    textSize: 11,
    textAlignH: 'right',
    textAlignV: 'top',
  },
];

export function loadDrawingTemplates(): DrawingTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DRAWING_TEMPLATES;
    const parsed = JSON.parse(raw) as DrawingTemplate[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_DRAWING_TEMPLATES;
  } catch {
    return DEFAULT_DRAWING_TEMPLATES;
  }
}

export function saveDrawingTemplates(list: DrawingTemplate[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function templateFromDrawing(name: string, d: DrawingObject): DrawingTemplate {
  const label = 'text' in d ? d.text : d.labelText ?? '';
  return {
    id: `drw-tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    color: 'color' in d && d.color ? d.color : '#2962FF',
    lineWidth: d.lineWidth ?? 2,
    lineStyle: d.lineStyle ?? 'solid',
    opacity: d.opacity ?? 1,
    labelText: label || undefined,
    textBold: d.textBold,
    textItalic: d.textItalic,
    textSize: d.textSize,
    textAlignH: d.textAlignH,
    textAlignV: d.textAlignV,
    extendLeft: d.extendLeft,
    extendRight: d.extendRight,
  };
}

export function applyTemplateToDrawing(d: DrawingObject, tpl: DrawingTemplate): DrawingObject {
  const patch: Partial<DrawingObject> = {
    lineWidth: tpl.lineWidth,
    lineStyle: tpl.lineStyle,
    opacity: tpl.opacity,
    textBold: tpl.textBold ?? d.textBold,
    textItalic: tpl.textItalic ?? d.textItalic,
    textSize: tpl.textSize ?? d.textSize,
    textAlignH: tpl.textAlignH ?? d.textAlignH,
    textAlignV: tpl.textAlignV ?? d.textAlignV,
    extendLeft: tpl.extendLeft ?? d.extendLeft,
    extendRight: tpl.extendRight ?? d.extendRight,
  };

  if (tpl.labelText !== undefined) {
    if ('text' in d) {
      (patch as { text?: string }).text = tpl.labelText;
    } else {
      patch.labelText = tpl.labelText;
    }
  }

  if ('color' in d) {
    (patch as { color?: string }).color = tpl.color;
  }

  return { ...d, ...patch } as DrawingObject;
}

export const DEFAULT_RESET_TEMPLATE: DrawingTemplate = {
  id: 'tpl-system-default',
  name: 'Default',
  color: '#2962FF',
  lineWidth: 2,
  lineStyle: 'solid',
  opacity: 1,
  labelText: '',
  textBold: false,
  textItalic: false,
  textSize: 12,
  textAlignH: 'center',
  textAlignV: 'top',
  extendLeft: false,
  extendRight: false,
};
