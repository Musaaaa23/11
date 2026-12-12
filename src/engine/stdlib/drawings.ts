import type {
  ScriptBoxObject,
  ScriptExtendMode,
  ScriptLabelObject,
  ScriptLabelStyle,
  ScriptLineObject,
  ScriptLineStyle,
  ScriptPolylineObject,
  ScriptPolylinePoint,
  ScriptTableCell,
  ScriptTableObject,
  ScriptTablePosition,
} from '../../types/engine.types';
import { resolveScriptColor } from './color';

const MAX_OBJECTS = 320;
const MAX_TABLES = 24;

export const positionConstants = {
  top_left: 'top_left',
  top_center: 'top_center',
  top_right: 'top_right',
  middle_left: 'middle_left',
  middle_center: 'middle_center',
  middle_right: 'middle_right',
  bottom_left: 'bottom_left',
  bottom_center: 'bottom_center',
  bottom_right: 'bottom_right',
} as const;

function extractKw(args: unknown[]): { pos: unknown[]; kw: Record<string, unknown> } {
  const last = args[args.length - 1];
  if (last && typeof last === 'object' && !Array.isArray(last) && '__kw' in (last as Record<string, unknown>)) {
    return { pos: args.slice(0, -1), kw: last as Record<string, unknown> };
  }
  return { pos: args, kw: {} };
}

function parseStyle(raw: unknown): ScriptLineStyle {
  const s = String(raw || '').toLowerCase();
  if (s.includes('dash')) return 'dashed';
  if (s.includes('dot')) return 'dotted';
  return 'solid';
}

function parseExtend(raw: unknown): ScriptExtendMode {
  const s = String(raw || '').toLowerCase();
  if (s.includes('right')) return 'right';
  if (s.includes('left')) return 'left';
  if (s.includes('both')) return 'both';
  return 'none';
}

function parseLabelStyle(raw: unknown): ScriptLabelStyle {
  const s = String(raw || '').toLowerCase();
  if (s.includes('down')) return 'label_down';
  if (s.includes('left')) return 'label_left';
  if (s.includes('right')) return 'label_right';
  if (s.includes('center')) return 'label_center';
  if (s.includes('none')) return 'none';
  return 'label_up';
}

function parseTextSize(raw: unknown): 'tiny' | 'small' | 'normal' | 'large' | 'huge' {
  const s = String(raw || '').toLowerCase();
  if (s.includes('tiny')) return 'tiny';
  if (s.includes('huge')) return 'huge';
  if (s.includes('large')) return 'large';
  if (s.includes('normal')) return 'normal';
  return 'small';
}

function parseHalign(raw: unknown): 'left' | 'center' | 'right' {
  const s = String(raw || '').toLowerCase();
  if (s.includes('left')) return 'left';
  if (s.includes('right')) return 'right';
  return 'center';
}

function parseTablePosition(raw: unknown): ScriptTablePosition {
  const s = String(raw || '').toLowerCase().replace(/^position\./, '');
  const valid: ScriptTablePosition[] = [
    'top_left',
    'top_center',
    'top_right',
    'middle_left',
    'middle_center',
    'middle_right',
    'bottom_left',
    'bottom_center',
    'bottom_right',
  ];
  return valid.includes(s as ScriptTablePosition) ? (s as ScriptTablePosition) : 'top_right';
}

export class DrawingsRegistry {
  private boxes = new Map<string, ScriptBoxObject>();
  private lines = new Map<string, ScriptLineObject>();
  private labels = new Map<string, ScriptLabelObject>();
  private polylines = new Map<string, ScriptPolylineObject>();
  private tables = new Map<string, ScriptTableObject>();
  private boxOrder: string[] = [];
  private lineOrder: string[] = [];
  private labelOrder: string[] = [];
  private polylineOrder: string[] = [];
  private tableOrder: string[] = [];
  private idSeq = 0;

  private boxHead = 0;
  private lineHead = 0;
  private labelHead = 0;
  private polylineHead = 0;
  private tableHead = 0;

  private compactIfNeeded<T>(
    map: Map<string, T>,
    order: string[],
    headKey: 'boxHead' | 'lineHead' | 'labelHead' | 'polylineHead' | 'tableHead',
    cap: number
  ): void {
    let head = this[headKey];
    while (head < order.length && map.size > cap) {
      const oldest = order[head++];
      if (oldest) map.delete(oldest);
    }
    this[headKey] = head;
    if (head > 64 && head * 2 >= order.length) {
      const next: string[] = [];
      for (let i = head; i < order.length; i++) {
        const id = order[i];
        if (map.has(id)) next.push(id);
      }
      order.length = 0;
      for (let i = 0; i < next.length; i++) order.push(next[i]);
      this[headKey] = 0;
    }
  }

  private collectAlive<T>(map: Map<string, T>, order: string[], head: number): T[] {
    const out: T[] = [];
    for (let i = head; i < order.length; i++) {
      const item = map.get(order[i]);
      if (item !== undefined) out.push(item);
    }
    return out;
  }

  public getOutputs() {
    return {
      boxes: this.collectAlive(this.boxes, this.boxOrder, this.boxHead),
      lines: this.collectAlive(this.lines, this.lineOrder, this.lineHead),
      labels: this.collectAlive(this.labels, this.labelOrder, this.labelHead),
      polylines: this.collectAlive(this.polylines, this.polylineOrder, this.polylineHead),
      tables: this.collectAlive(this.tables, this.tableOrder, this.tableHead),
    };
  }

  public createChartNamespace(getBarIndex: () => number, getBarTime: () => number) {
    return {
      point: {
        from_index(indexRaw: unknown, priceRaw: unknown): ScriptPolylinePoint {
          return {
            x: Math.round(Number(indexRaw ?? getBarIndex()) || 0),
            y: Number(priceRaw ?? 0) || 0,
          };
        },
        from_time(timeRaw: unknown, priceRaw: unknown): ScriptPolylinePoint {
          return {
            x: getBarIndex(),
            time: Number(timeRaw ?? getBarTime()) || 0,
            y: Number(priceRaw ?? 0) || 0,
          };
        },
        now(priceRaw: unknown): ScriptPolylinePoint {
          return {
            x: getBarIndex(),
            time: getBarTime(),
            y: Number(priceRaw ?? 0) || 0,
          };
        },
        new(timeRaw: unknown, indexRaw: unknown, priceRaw: unknown): ScriptPolylinePoint {
          return {
            x: Math.round(Number(indexRaw ?? getBarIndex()) || 0),
            time: timeRaw !== null && timeRaw !== undefined ? Number(timeRaw) : undefined,
            y: Number(priceRaw ?? 0) || 0,
          };
        },
        copy(pt: ScriptPolylinePoint | null): ScriptPolylinePoint | null {
          return pt ? { ...pt } : null;
        },
      },
    };
  }

  public createBoxNamespace() {
    const self = this;
    const ns = {
      new(...rawArgs: unknown[]): ScriptBoxObject {
        const { pos, kw } = extractKw(rawArgs);
        // Support box.new(top_left, bottom_right, ...) or box.new(left, top, right, bottom, ...)
        let left = 0;
        let top = 0;
        let right = 0;
        let bottom = 0;
        if (kw.top_left || (pos[0] && typeof pos[0] === 'object' && 'y' in (pos[0] as object))) {
          const tl = (kw.top_left ?? pos[0]) as ScriptPolylinePoint;
          const br = (kw.bottom_right ?? pos[1]) as ScriptPolylinePoint | undefined;
          left = Math.round(Number(tl?.x ?? 0));
          top = Number(tl?.y ?? 0);
          right = Math.round(Number(br?.x ?? left + 1));
          bottom = Number(br?.y ?? top);
        } else {
          left = Math.round(Number(kw.left ?? pos[0] ?? 0));
          top = Number(kw.top ?? pos[1] ?? 0);
          right = Math.round(Number(kw.right ?? pos[2] ?? left + 1));
          bottom = Number(kw.bottom ?? pos[3] ?? top);
        }
        const id = `box_${++self.idSeq}`;
        const obj: ScriptBoxObject = {
          id,
          left,
          top: Number.isFinite(top) ? top : 0,
          right,
          bottom: Number.isFinite(bottom) ? bottom : 0,
          bgcolor: resolveScriptColor(kw.bgcolor ?? pos[4], 'rgba(41, 98, 255, 0.16)'),
          borderColor: resolveScriptColor(
            kw.border_color ?? kw.borderColor ?? pos[5],
            '#2962FF'
          ),
          borderWidth: Math.max(0, Math.min(4, Number(kw.border_width ?? kw.borderWidth ?? 1))),
          borderStyle: parseStyle(kw.border_style ?? kw.borderStyle),
          extend: parseExtend(kw.extend),
          text: String(kw.text ?? ''),
          textColor: resolveScriptColor(kw.text_color ?? kw.textColor, '#F8FAFC'),
          textSize: parseTextSize(kw.text_size ?? kw.textSize),
          textHalign: parseHalign(kw.text_halign ?? kw.textHalign),
        };
        self.boxes.set(id, obj);
        self.boxOrder.push(id);
        self.compactIfNeeded(self.boxes, self.boxOrder, 'boxHead', MAX_OBJECTS);
        return obj;
      },
      copy(b: ScriptBoxObject | null): ScriptBoxObject | null {
        if (!b) return null;
        return ns.new({
          __kw: true,
          left: b.left,
          top: b.top,
          right: b.right,
          bottom: b.bottom,
          bgcolor: b.bgcolor,
          border_color: b.borderColor,
          border_width: b.borderWidth,
          border_style: b.borderStyle,
          extend: b.extend,
          text: b.text,
          text_color: b.textColor,
        });
      },
      get all(): ScriptBoxObject[] {
        return self.collectAlive(self.boxes, self.boxOrder, self.boxHead);
      },
      set_left(b: ScriptBoxObject | null, v: number) {
        if (b && Number.isFinite(v)) b.left = Math.round(v);
      },
      set_right(b: ScriptBoxObject | null, v: number) {
        if (b && Number.isFinite(v)) b.right = Math.round(v);
      },
      set_top(b: ScriptBoxObject | null, v: number) {
        if (b && Number.isFinite(v)) b.top = v;
      },
      set_bottom(b: ScriptBoxObject | null, v: number) {
        if (b && Number.isFinite(v)) b.bottom = v;
      },
      set_lefttop(b: ScriptBoxObject | null, l: number, t: number) {
        if (b) {
          if (Number.isFinite(l)) b.left = Math.round(l);
          if (Number.isFinite(t)) b.top = t;
        }
      },
      set_rightbottom(b: ScriptBoxObject | null, r: number, bot: number) {
        if (b) {
          if (Number.isFinite(r)) b.right = Math.round(r);
          if (Number.isFinite(bot)) b.bottom = bot;
        }
      },
      set_top_left_point(b: ScriptBoxObject | null, pt: ScriptPolylinePoint | null) {
        if (b && pt) {
          b.left = Math.round(pt.x);
          b.top = pt.y;
        }
      },
      set_bottom_right_point(b: ScriptBoxObject | null, pt: ScriptPolylinePoint | null) {
        if (b && pt) {
          b.right = Math.round(pt.x);
          b.bottom = pt.y;
        }
      },
      set_bgcolor(b: ScriptBoxObject | null, c: unknown) {
        if (b) b.bgcolor = resolveScriptColor(c, b.bgcolor);
      },
      set_border_color(b: ScriptBoxObject | null, c: unknown) {
        if (b) b.borderColor = resolveScriptColor(c, b.borderColor);
      },
      set_border_width(b: ScriptBoxObject | null, w: number) {
        if (b && Number.isFinite(w)) b.borderWidth = Math.max(0, Math.min(4, w));
      },
      set_border_style(b: ScriptBoxObject | null, st: unknown) {
        if (b) b.borderStyle = parseStyle(st);
      },
      set_extend(b: ScriptBoxObject | null, ext: unknown) {
        if (b) b.extend = parseExtend(ext);
      },
      set_text(b: ScriptBoxObject | null, txt: unknown) {
        if (b) b.text = String(txt ?? '');
      },
      set_text_color(b: ScriptBoxObject | null, c: unknown) {
        if (b) b.textColor = resolveScriptColor(c, b.textColor);
      },
      set_text_size(b: ScriptBoxObject | null, sz: unknown) {
        if (b) b.textSize = parseTextSize(sz);
      },
      set_text_halign(b: ScriptBoxObject | null, ha: unknown) {
        if (b) b.textHalign = parseHalign(ha);
      },
      get_top: (b: ScriptBoxObject | null) => b?.top ?? null,
      get_bottom: (b: ScriptBoxObject | null) => b?.bottom ?? null,
      get_left: (b: ScriptBoxObject | null) => b?.left ?? null,
      get_right: (b: ScriptBoxObject | null) => b?.right ?? null,
      delete(b: ScriptBoxObject | null) {
        if (b) self.boxes.delete(b.id);
      },
    };
    return ns;
  }

  public createLineNamespace() {
    const self = this;
    const ns = {
      style_solid: 'solid',
      style_dashed: 'dashed',
      style_dotted: 'dotted',
      style_arrow_left: 'solid',
      style_arrow_right: 'solid',
      style_arrow_both: 'solid',
      new(...rawArgs: unknown[]): ScriptLineObject {
        const { pos, kw } = extractKw(rawArgs);
        let x1 = 0;
        let y1 = 0;
        let x2 = 0;
        let y2 = 0;
        if (kw.first_point || (pos[0] && typeof pos[0] === 'object' && 'y' in (pos[0] as object))) {
          const p1 = (kw.first_point ?? pos[0]) as ScriptPolylinePoint;
          const p2 = (kw.second_point ?? pos[1]) as ScriptPolylinePoint | undefined;
          x1 = Math.round(Number(p1?.x ?? 0));
          y1 = Number(p1?.y ?? 0);
          x2 = Math.round(Number(p2?.x ?? x1 + 1));
          y2 = Number(p2?.y ?? y1);
        } else {
          x1 = Math.round(Number(kw.x1 ?? pos[0] ?? 0));
          y1 = Number(kw.y1 ?? pos[1] ?? 0);
          x2 = Math.round(Number(kw.x2 ?? pos[2] ?? x1 + 1));
          y2 = Number(kw.y2 ?? pos[3] ?? y1);
        }
        const id = `line_${++self.idSeq}`;
        const obj: ScriptLineObject = {
          id,
          x1,
          y1: Number.isFinite(y1) ? y1 : 0,
          x2,
          y2: Number.isFinite(y2) ? y2 : 0,
          color: resolveScriptColor(kw.color ?? pos[4], '#2962FF'),
          width: Math.max(1, Math.min(5, Number(kw.width ?? pos[5] ?? 1.5))),
          style: parseStyle(kw.style),
          extend: parseExtend(kw.extend),
        };
        self.lines.set(id, obj);
        self.lineOrder.push(id);
        self.compactIfNeeded(self.lines, self.lineOrder, 'lineHead', MAX_OBJECTS);
        return obj;
      },
      copy(l: ScriptLineObject | null): ScriptLineObject | null {
        if (!l) return null;
        return ns.new({
          __kw: true,
          x1: l.x1,
          y1: l.y1,
          x2: l.x2,
          y2: l.y2,
          color: l.color,
          width: l.width,
          style: l.style,
          extend: l.extend,
        });
      },
      get all(): ScriptLineObject[] {
        return self.collectAlive(self.lines, self.lineOrder, self.lineHead);
      },
      set_x1(l: ScriptLineObject | null, v: number) {
        if (l && Number.isFinite(v)) l.x1 = Math.round(v);
      },
      set_y1(l: ScriptLineObject | null, v: number) {
        if (l && Number.isFinite(v)) l.y1 = v;
      },
      set_x2(l: ScriptLineObject | null, v: number) {
        if (l && Number.isFinite(v)) l.x2 = Math.round(v);
      },
      set_y2(l: ScriptLineObject | null, v: number) {
        if (l && Number.isFinite(v)) l.y2 = v;
      },
      set_xy1(l: ScriptLineObject | null, x: number, y: number) {
        if (l) {
          if (Number.isFinite(x)) l.x1 = Math.round(x);
          if (Number.isFinite(y)) l.y1 = y;
        }
      },
      set_xy2(l: ScriptLineObject | null, x: number, y: number) {
        if (l) {
          if (Number.isFinite(x)) l.x2 = Math.round(x);
          if (Number.isFinite(y)) l.y2 = y;
        }
      },
      set_first_point(l: ScriptLineObject | null, pt: ScriptPolylinePoint | null) {
        if (l && pt) {
          l.x1 = Math.round(pt.x);
          l.y1 = pt.y;
        }
      },
      set_second_point(l: ScriptLineObject | null, pt: ScriptPolylinePoint | null) {
        if (l && pt) {
          l.x2 = Math.round(pt.x);
          l.y2 = pt.y;
        }
      },
      set_color(l: ScriptLineObject | null, c: unknown) {
        if (l) l.color = resolveScriptColor(c, l.color);
      },
      set_width(l: ScriptLineObject | null, w: number) {
        if (l && Number.isFinite(w)) l.width = Math.max(1, Math.min(5, w));
      },
      set_style(l: ScriptLineObject | null, st: unknown) {
        if (l) l.style = parseStyle(st);
      },
      set_extend(l: ScriptLineObject | null, ext: unknown) {
        if (l) l.extend = parseExtend(ext);
      },
      get_y1: (l: ScriptLineObject | null) => l?.y1 ?? null,
      get_y2: (l: ScriptLineObject | null) => l?.y2 ?? null,
      get_x1: (l: ScriptLineObject | null) => l?.x1 ?? null,
      get_x2: (l: ScriptLineObject | null) => l?.x2 ?? null,
      get_price(l: ScriptLineObject | null, x: number): number | null {
        if (!l || l.x2 === l.x1) return l?.y1 ?? null;
        const slope = (l.y2 - l.y1) / (l.x2 - l.x1);
        return l.y1 + slope * (x - l.x1);
      },
      delete(l: ScriptLineObject | null) {
        if (l) self.lines.delete(l.id);
      },
    };
    return ns;
  }

  public createLabelNamespace() {
    const self = this;
    const ns = {
      style_label_up: 'label_up',
      style_label_down: 'label_down',
      style_label_left: 'label_left',
      style_label_right: 'label_right',
      style_label_center: 'label_center',
      style_label_lower_left: 'label_up',
      style_label_lower_right: 'label_up',
      style_label_upper_left: 'label_down',
      style_label_upper_right: 'label_down',
      style_none: 'none',
      style_circle: 'label_center',
      style_triangleup: 'label_up',
      style_triangledown: 'label_down',
      new(...rawArgs: unknown[]): ScriptLabelObject {
        const { pos, kw } = extractKw(rawArgs);
        let x = 0;
        let y = 0;
        if (kw.point || (pos[0] && typeof pos[0] === 'object' && 'y' in (pos[0] as object))) {
          const pt = (kw.point ?? pos[0]) as ScriptPolylinePoint;
          x = Math.round(Number(pt?.x ?? 0));
          y = Number(pt?.y ?? 0);
        } else {
          x = Math.round(Number(kw.x ?? pos[0] ?? 0));
          y = Number(kw.y ?? pos[1] ?? 0);
        }
        const text = String(kw.text ?? pos[2] ?? '');
        const id = `lbl_${++self.idSeq}`;
        const obj: ScriptLabelObject = {
          id,
          x,
          y: Number.isFinite(y) ? y : 0,
          text,
          color: resolveScriptColor(kw.color ?? pos[3], '#2962FF'),
          textcolor: resolveScriptColor(kw.textcolor ?? pos[4], '#FFFFFF'),
          style: parseLabelStyle(kw.style),
          size: parseTextSize(kw.size),
        };
        self.labels.set(id, obj);
        self.labelOrder.push(id);
        self.compactIfNeeded(self.labels, self.labelOrder, 'labelHead', MAX_OBJECTS);
        return obj;
      },
      copy(lbl: ScriptLabelObject | null): ScriptLabelObject | null {
        if (!lbl) return null;
        return ns.new({
          __kw: true,
          x: lbl.x,
          y: lbl.y,
          text: lbl.text,
          color: lbl.color,
          textcolor: lbl.textcolor,
          style: lbl.style,
          size: lbl.size,
        });
      },
      get all(): ScriptLabelObject[] {
        return self.collectAlive(self.labels, self.labelOrder, self.labelHead);
      },
      set_x(lbl: ScriptLabelObject | null, x: number) {
        if (lbl && Number.isFinite(x)) lbl.x = Math.round(x);
      },
      set_y(lbl: ScriptLabelObject | null, y: number) {
        if (lbl && Number.isFinite(y)) lbl.y = y;
      },
      set_xy(lbl: ScriptLabelObject | null, x: number, y: number) {
        if (lbl) {
          if (Number.isFinite(x)) lbl.x = Math.round(x);
          if (Number.isFinite(y)) lbl.y = y;
        }
      },
      set_point(lbl: ScriptLabelObject | null, pt: ScriptPolylinePoint | null) {
        if (lbl && pt) {
          lbl.x = Math.round(pt.x);
          lbl.y = pt.y;
        }
      },
      set_text(lbl: ScriptLabelObject | null, txt: unknown) {
        if (lbl) lbl.text = String(txt ?? '');
      },
      set_color(lbl: ScriptLabelObject | null, c: unknown) {
        if (lbl) lbl.color = resolveScriptColor(c, lbl.color);
      },
      set_textcolor(lbl: ScriptLabelObject | null, c: unknown) {
        if (lbl) lbl.textcolor = resolveScriptColor(c, lbl.textcolor);
      },
      set_style(lbl: ScriptLabelObject | null, st: unknown) {
        if (lbl) lbl.style = parseLabelStyle(st);
      },
      set_size(lbl: ScriptLabelObject | null, sz: unknown) {
        if (lbl) lbl.size = parseTextSize(sz);
      },
      get_x: (lbl: ScriptLabelObject | null) => lbl?.x ?? null,
      get_y: (lbl: ScriptLabelObject | null) => lbl?.y ?? null,
      get_text: (lbl: ScriptLabelObject | null) => lbl?.text ?? '',
      delete(lbl: ScriptLabelObject | null) {
        if (lbl) self.labels.delete(lbl.id);
      },
    };
    return ns;
  }

  public createPolylineNamespace() {
    const self = this;
    return {
      new(...rawArgs: unknown[]): ScriptPolylineObject {
        const { pos, kw } = extractKw(rawArgs);
        const ptsRaw = (kw.points ?? pos[0] ?? []) as ScriptPolylinePoint[];
        const points: ScriptPolylinePoint[] = Array.isArray(ptsRaw)
          ? ptsRaw.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))
          : [];
        const id = `poly_${++self.idSeq}`;
        const obj: ScriptPolylineObject = {
          id,
          points,
          curved: Boolean(kw.curved ?? false),
          closed: Boolean(kw.closed ?? false),
          lineColor: resolveScriptColor(kw.line_color ?? kw.lineColor, '#2962FF'),
          fillColor: kw.fill_color || kw.fillColor ? resolveScriptColor(kw.fill_color ?? kw.fillColor, 'rgba(41, 98, 255, 0.14)') : undefined,
          lineStyle: parseStyle(kw.line_style ?? kw.lineStyle),
          lineWidth: Math.max(1, Math.min(5, Number(kw.line_width ?? kw.lineWidth ?? 1.5))),
        };
        self.polylines.set(id, obj);
        self.polylineOrder.push(id);
        self.compactIfNeeded(self.polylines, self.polylineOrder, 'polylineHead', 80);
        return obj;
      },
      get all(): ScriptPolylineObject[] {
        return self.collectAlive(self.polylines, self.polylineOrder, self.polylineHead);
      },
      delete(p: ScriptPolylineObject | null) {
        if (p) self.polylines.delete(p.id);
      },
    };
  }

  public createTableNamespace() {
    const self = this;
    const ensureCell = (t: ScriptTableObject, col: number, row: number): ScriptTableCell | null => {
      if (col < 0 || row < 0 || col >= t.columns || row >= t.rows) return null;
      if (!t.cells[row]) t.cells[row] = new Array(t.columns).fill(null);
      if (!t.cells[row][col]) {
        t.cells[row][col] = { text: '' };
      }
      return t.cells[row][col];
    };

    return {
      new(...rawArgs: unknown[]): ScriptTableObject {
        const { pos, kw } = extractKw(rawArgs);
        const position = parseTablePosition(kw.position ?? pos[0]);
        const columns = Math.max(1, Math.min(20, Math.round(Number(kw.columns ?? pos[1] ?? 2))));
        const rows = Math.max(1, Math.min(30, Math.round(Number(kw.rows ?? pos[2] ?? 2))));
        const id = `tbl_${++self.idSeq}`;
        const cells: (ScriptTableCell | null)[][] = Array.from({ length: rows }, () =>
          new Array<ScriptTableCell | null>(columns).fill(null)
        );
        const obj: ScriptTableObject = {
          id,
          position,
          columns,
          rows,
          bgcolor: resolveScriptColor(kw.bgcolor ?? pos[3], 'rgba(15, 23, 42, 0.88)'),
          borderColor: resolveScriptColor(kw.border_color ?? pos[4], 'rgba(148, 163, 184, 0.28)'),
          borderWidth: Math.max(0, Math.min(4, Number(kw.border_width ?? pos[5] ?? 1))),
          frameColor: resolveScriptColor(kw.frame_color ?? pos[6], 'rgba(148, 163, 184, 0.35)'),
          frameWidth: Math.max(0, Math.min(4, Number(kw.frame_width ?? pos[7] ?? 1))),
          cells,
        };
        self.tables.set(id, obj);
        self.tableOrder.push(id);
        self.compactIfNeeded(self.tables, self.tableOrder, 'tableHead', MAX_TABLES);
        return obj;
      },
      cell(t: ScriptTableObject | null, col: number, row: number, ...rest: unknown[]) {
        if (!t) return;
        const cell = ensureCell(t, Math.round(Number(col)), Math.round(Number(row)));
        if (!cell) return;
        const { pos, kw } = extractKw(rest);
        if (kw.text !== undefined || pos[0] !== undefined) {
          cell.text = String(kw.text ?? pos[0] ?? '');
        }
        if (kw.width !== undefined || pos[1] !== undefined) {
          const w = Number(kw.width ?? pos[1]);
          if (Number.isFinite(w) && w > 0) cell.width = w;
        }
        if (kw.height !== undefined || pos[2] !== undefined) {
          const h = Number(kw.height ?? pos[2]);
          if (Number.isFinite(h) && h > 0) cell.height = h;
        }
        if (kw.text_color !== undefined || pos[3] !== undefined) {
          cell.textColor = resolveScriptColor(kw.text_color ?? pos[3], '#F8FAFC');
        }
        if (kw.text_halign !== undefined || pos[4] !== undefined) {
          cell.textHalign = parseHalign(kw.text_halign ?? pos[4]);
        }
        if (kw.text_size !== undefined || pos[6] !== undefined) {
          cell.textSize = parseTextSize(kw.text_size ?? pos[6]);
        }
        if (kw.bgcolor !== undefined || pos[7] !== undefined) {
          cell.bgcolor = resolveScriptColor(kw.bgcolor ?? pos[7], t.bgcolor);
        }
      },
      cell_set_text(t: ScriptTableObject | null, col: number, row: number, text: unknown) {
        if (!t) return;
        const cell = ensureCell(t, Math.round(col), Math.round(row));
        if (cell) cell.text = String(text ?? '');
      },
      cell_set_bgcolor(t: ScriptTableObject | null, col: number, row: number, c: unknown) {
        if (!t) return;
        const cell = ensureCell(t, Math.round(col), Math.round(row));
        if (cell) cell.bgcolor = resolveScriptColor(c, t.bgcolor);
      },
      cell_set_text_color(t: ScriptTableObject | null, col: number, row: number, c: unknown) {
        if (!t) return;
        const cell = ensureCell(t, Math.round(col), Math.round(row));
        if (cell) cell.textColor = resolveScriptColor(c, '#F8FAFC');
      },
      cell_set_text_size(t: ScriptTableObject | null, col: number, row: number, sz: unknown) {
        if (!t) return;
        const cell = ensureCell(t, Math.round(col), Math.round(row));
        if (cell) cell.textSize = parseTextSize(sz);
      },
      cell_set_text_halign(t: ScriptTableObject | null, col: number, row: number, ha: unknown) {
        if (!t) return;
        const cell = ensureCell(t, Math.round(col), Math.round(row));
        if (cell) cell.textHalign = parseHalign(ha);
      },
      set_position(t: ScriptTableObject | null, posVal: unknown) {
        if (t) t.position = parseTablePosition(posVal);
      },
      set_bgcolor(t: ScriptTableObject | null, c: unknown) {
        if (t) t.bgcolor = resolveScriptColor(c, t.bgcolor);
      },
      set_border_color(t: ScriptTableObject | null, c: unknown) {
        if (t) t.borderColor = resolveScriptColor(c, t.borderColor);
      },
      set_border_width(t: ScriptTableObject | null, w: number) {
        if (t && Number.isFinite(w)) t.borderWidth = Math.max(0, Math.min(4, w));
      },
      set_frame_color(t: ScriptTableObject | null, c: unknown) {
        if (t) t.frameColor = resolveScriptColor(c, t.frameColor);
      },
      set_frame_width(t: ScriptTableObject | null, w: number) {
        if (t && Number.isFinite(w)) t.frameWidth = Math.max(0, Math.min(4, w));
      },
      clear(t: ScriptTableObject | null, startCol = 0, startRow = 0, endCol?: number, endRow?: number) {
        if (!t) return;
        const ec = Math.min(t.columns - 1, endCol ?? t.columns - 1);
        const er = Math.min(t.rows - 1, endRow ?? t.rows - 1);
        for (let r = Math.max(0, startRow); r <= er; r++) {
          for (let c = Math.max(0, startCol); c <= ec; c++) {
            t.cells[r][c] = null;
          }
        }
      },
      delete(t: ScriptTableObject | null) {
        if (t) self.tables.delete(t.id);
      },
      get all(): ScriptTableObject[] {
        return self.collectAlive(self.tables, self.tableOrder, self.tableHead);
      },
    };
  }

  public createLinefillNamespace() {
    return {
      new(l1: ScriptLineObject | null, l2: ScriptLineObject | null, color?: unknown) {
        return { __isLinefill: true, line1: l1, line2: l2, color: resolveScriptColor(color, 'rgba(41, 98, 255, 0.14)') };
      },
      get_line1: (lf: { line1?: ScriptLineObject | null } | null) => lf?.line1 ?? null,
      get_line2: (lf: { line2?: ScriptLineObject | null } | null) => lf?.line2 ?? null,
      set_color: (lf: { color?: string } | null, c: unknown) => {
        if (lf) lf.color = resolveScriptColor(c, lf.color ?? '#2962FF');
      },
      delete: () => {},
    };
  }
}
