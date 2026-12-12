export class SeriesStore {
  private slots = new Map<string, (number | null)[]>();
  private totalBars: number;

  constructor(totalBars: number) {
    this.totalBars = Math.max(0, totalBars);
  }

  public ensureSlot(name: string): (number | null)[] {
    let arr = this.slots.get(name);
    if (!arr) {
      arr = new Array<number | null>(this.totalBars).fill(null);
      this.slots.set(name, arr);
    }
    return arr;
  }

  public set(name: string, barIndex: number, value: unknown): void {
    if (barIndex < 0 || barIndex >= this.totalBars) return;
    const arr = this.ensureSlot(name);
    if (value === null || value === undefined) {
      arr[barIndex] = null;
    } else if (typeof value === 'boolean') {
      arr[barIndex] = value ? 1 : 0;
    } else if (typeof value === 'number') {
      arr[barIndex] = Number.isFinite(value) ? value : null;
    } else {
      const n = Number(value);
      arr[barIndex] = Number.isFinite(n) ? n : null;
    }
  }

  public get(name: string, barIndex: number, offset = 0): number | null {
    const shift = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
    const idx = barIndex - shift;
    if (idx < 0 || idx >= this.totalBars) return null;
    const arr = this.slots.get(name);
    if (!arr) return null;
    const val = arr[idx];
    return val === undefined ? null : val;
  }

  public has(name: string): boolean {
    return this.slots.has(name);
  }

  public getSlotArray(name: string): (number | null)[] {
    return this.ensureSlot(name);
  }
}

export function toNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function toBool(val: unknown): boolean {
  if (val === null || val === undefined || val === false || val === 0 || val === '') {
    return false;
  }
  if (typeof val === 'number') return Number.isFinite(val) && val !== 0;
  return true;
}
