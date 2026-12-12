import type { ScriptInputDef, ScriptInputType } from '../../types/engine.types';

export interface InputRegistryOptions {
  overrides?: Record<string, number | boolean | string>;
  getSourceValue?: (sourceName: string) => number | null;
}

export class InputRegistry {
  private defs = new Map<string, ScriptInputDef>();
  private order: string[] = [];
  private overrides: Record<string, number | boolean | string>;
  private getSourceValue: (sourceName: string) => number | null;
  private anonIdx = 0;

  constructor(options: InputRegistryOptions = {}) {
    this.overrides = options.overrides ?? {};
    this.getSourceValue = options.getSourceValue ?? (() => null);
  }

  public resetCallCounter(): void {
    this.anonIdx = 0;
  }

  private register(
    type: ScriptInputType,
    defval: number | boolean | string,
    title: string,
    extra: Partial<ScriptInputDef> = {},
    varNameHint?: string
  ): ScriptInputDef {
    this.anonIdx++;
    const cleanTitle = (title || `Input ${this.anonIdx}`).trim();
    const id = varNameHint
      ? `in_${varNameHint}`
      : `in_${this.anonIdx}_${cleanTitle.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 24)}`;

    const existing = this.defs.get(id);
    if (existing) return existing;

    const overrideVal =
      this.overrides[id] !== undefined
        ? this.overrides[id]
        : varNameHint && this.overrides[varNameHint] !== undefined
          ? this.overrides[varNameHint]
          : undefined;

    let resolvedVal = overrideVal !== undefined ? overrideVal : defval;
    if (type === 'int' || type === 'time') {
      const n = Math.round(Number(resolvedVal));
      resolvedVal = Number.isFinite(n) ? n : Number(defval);
      if (extra.minval !== undefined) resolvedVal = Math.max(extra.minval, resolvedVal);
      if (extra.maxval !== undefined) resolvedVal = Math.min(extra.maxval, resolvedVal);
    } else if (type === 'float' || type === 'price') {
      const n = Number(resolvedVal);
      resolvedVal = Number.isFinite(n) ? n : Number(defval);
      if (extra.minval !== undefined) resolvedVal = Math.max(extra.minval, resolvedVal);
      if (extra.maxval !== undefined) resolvedVal = Math.min(extra.maxval, resolvedVal);
    } else if (type === 'bool') {
      resolvedVal = Boolean(resolvedVal);
    } else {
      resolvedVal = String(resolvedVal);
    }

    const def: ScriptInputDef = {
      id,
      varName: varNameHint || cleanTitle,
      type,
      title: cleanTitle,
      defval,
      value: resolvedVal,
      ...extra,
    };
    this.defs.set(id, def);
    this.order.push(id);
    return def;
  }

  public getInputs(): ScriptInputDef[] {
    return this.order.map((id) => this.defs.get(id)!).filter(Boolean);
  }

  public createNamespace() {
    const parseInputArgs = (args: unknown[], fallbackTitle: string) => {
      let defval: unknown = args[0];
      let title = fallbackTitle;
      let minval: number | undefined;
      let maxval: number | undefined;
      let step: number | undefined;
      let options: string[] | undefined;
      let group: string | undefined;
      let tooltip: string | undefined;
      let inline: string | undefined;
      let varHint: string | undefined;

      const last = args[args.length - 1];
      if (last && typeof last === 'object' && !Array.isArray(last) && '__kw' in (last as Record<string, unknown>)) {
        const kw = last as Record<string, unknown>;
        const pos = args.slice(0, -1);
        if (pos[0] !== undefined) defval = pos[0];
        if (typeof pos[1] === 'string') title = pos[1];
        if (kw.defval !== undefined) defval = kw.defval;
        if (typeof kw.title === 'string') title = kw.title;
        if (kw.minval !== undefined) minval = Number(kw.minval);
        if (kw.maxval !== undefined) maxval = Number(kw.maxval);
        if (kw.step !== undefined) step = Number(kw.step);
        if (Array.isArray(kw.options)) options = kw.options.map(String);
        if (typeof kw.group === 'string') group = kw.group;
        if (typeof kw.tooltip === 'string') tooltip = kw.tooltip;
        if (typeof kw.inline === 'string') inline = kw.inline;
        if (typeof kw.__varHint === 'string') varHint = kw.__varHint;
      } else {
        if (typeof args[1] === 'string') title = args[1];
        if (typeof args[2] === 'number') minval = args[2];
        if (typeof args[3] === 'number') maxval = args[3];
        if (typeof args[4] === 'number') step = args[4];
      }
      return { defval, title, minval, maxval, step, options, group, tooltip, inline, varHint };
    };

    const intFn = (...args: unknown[]): number => {
      const p = parseInputArgs(args, 'Integer Input');
      const def = this.register('int', Number(p.defval ?? 14), p.title, {
        minval: p.minval,
        maxval: p.maxval,
        step: p.step ?? 1,
        group: p.group,
        tooltip: p.tooltip,
        inline: p.inline,
      }, p.varHint);
      return Number(def.value);
    };

    const floatFn = (...args: unknown[]): number => {
      const p = parseInputArgs(args, 'Float Input');
      const def = this.register('float', Number(p.defval ?? 1.0), p.title, {
        minval: p.minval,
        maxval: p.maxval,
        step: p.step ?? 0.1,
        group: p.group,
        tooltip: p.tooltip,
        inline: p.inline,
      }, p.varHint);
      return Number(def.value);
    };

    const priceFn = (...args: unknown[]): number => {
      const p = parseInputArgs(args, 'Price Input');
      const def = this.register('price', Number(p.defval ?? 0), p.title, {
        group: p.group,
        tooltip: p.tooltip,
        inline: p.inline,
      }, p.varHint);
      return Number(def.value);
    };

    const boolFn = (...args: unknown[]): boolean => {
      const p = parseInputArgs(args, 'Toggle');
      const def = this.register('bool', Boolean(p.defval ?? true), p.title, {
        group: p.group,
        tooltip: p.tooltip,
        inline: p.inline,
      }, p.varHint);
      return Boolean(def.value);
    };

    const stringFn = (...args: unknown[]): string => {
      const p = parseInputArgs(args, 'Option');
      const def = this.register('string', String(p.defval ?? ''), p.title, {
        options: p.options,
        group: p.group,
        tooltip: p.tooltip,
        inline: p.inline,
      }, p.varHint);
      return String(def.value);
    };

    const textAreaFn = (...args: unknown[]): string => {
      const p = parseInputArgs(args, 'Text Area');
      const def = this.register('text_area', String(p.defval ?? ''), p.title, {
        group: p.group,
        tooltip: p.tooltip,
      }, p.varHint);
      return String(def.value);
    };

    const timeframeFn = (...args: unknown[]): string => {
      const p = parseInputArgs(args, 'Timeframe');
      const def = this.register('timeframe', String(p.defval ?? ''), p.title, {
        options: p.options ?? ['', '1', '5', '15', '30', '60', '240', 'D', 'W', 'M'],
        group: p.group,
        tooltip: p.tooltip,
      }, p.varHint);
      return String(def.value);
    };

    const symbolFn = (...args: unknown[]): string => {
      const p = parseInputArgs(args, 'Symbol');
      const def = this.register('symbol', String(p.defval ?? ''), p.title, {
        group: p.group,
        tooltip: p.tooltip,
      }, p.varHint);
      return String(def.value);
    };

    const sessionFn = (...args: unknown[]): string => {
      const p = parseInputArgs(args, 'Session');
      const def = this.register('session', String(p.defval ?? '0930-1600'), p.title, {
        group: p.group,
        tooltip: p.tooltip,
      }, p.varHint);
      return String(def.value);
    };

    const timeFn = (...args: unknown[]): number => {
      const p = parseInputArgs(args, 'Time');
      const def = this.register('time', Number(p.defval ?? 0), p.title, {
        group: p.group,
        tooltip: p.tooltip,
      }, p.varHint);
      return Number(def.value);
    };

    const colorFn = (...args: unknown[]): string => {
      const p = parseInputArgs(args, 'Color');
      const def = this.register('color', String(p.defval ?? '#2962FF'), p.title, {
        group: p.group,
        tooltip: p.tooltip,
        inline: p.inline,
      }, p.varHint);
      return String(def.value);
    };

    const sourceFn = (...args: unknown[]): number | null => {
      const p = parseInputArgs(args, 'Source');
      const srcName = typeof p.defval === 'string' ? p.defval : 'close';
      const def = this.register('source', srcName, p.title, {
        options: ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'],
        group: p.group,
        tooltip: p.tooltip,
      }, p.varHint);
      const val = String(def.value);
      if (['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4', 'volume'].includes(val)) {
        return this.getSourceValue(val);
      }
      return typeof p.defval === 'number' ? p.defval : this.getSourceValue('close');
    };

    const baseInput = (...args: unknown[]) => {
      const p = parseInputArgs(args, 'Input');
      if (typeof p.defval === 'boolean') return boolFn(...args);
      if (typeof p.defval === 'string') return stringFn(...args);
      if (typeof p.defval === 'number' && !Number.isInteger(p.defval)) return floatFn(...args);
      return intFn(...args);
    };

    return Object.assign(baseInput, {
      int: intFn,
      float: floatFn,
      price: priceFn,
      bool: boolFn,
      string: stringFn,
      text_area: textAreaFn,
      timeframe: timeframeFn,
      symbol: symbolFn,
      session: sessionFn,
      time: timeFn,
      color: colorFn,
      source: sourceFn,
    });
  }
}
