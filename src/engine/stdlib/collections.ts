import { toBool, toNum } from '../Series';

export const orderConstants = {
  ascending: 'ascending',
  descending: 'descending',
} as const;

const MAX_COLLECTION_SIZE = 50000;

function resolveArrayIndex(len: number, idxRaw: unknown): number {
  const idx = Math.trunc(Number(idxRaw) || 0);
  return idx < 0 ? len + idx : idx;
}

function numericValues(arr: unknown[]): number[] {
  const out: number[] = [];
  for (const v of arr) {
    const n = toNum(v);
    if (n !== null) out.push(n);
  }
  return out;
}

function makePineArray<T = unknown>(sizeRaw?: unknown, initialVal?: T): T[] {
  const size = Math.max(0, Math.min(MAX_COLLECTION_SIZE, Math.trunc(Number(sizeRaw ?? 0) || 0)));
  const out = new Array<T>(size);
  const fillVal = (initialVal === undefined ? null : initialVal) as T;
  for (let i = 0; i < size; i++) out[i] = fillVal;
  return out;
}

export function makeArrayNamespace() {
  const ns = {
    new_float: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_int: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_bool: (size?: unknown, initial: unknown = false) => makePineArray(size, initial),
    new_string: (size?: unknown, initial: unknown = '') => makePineArray(size, initial),
    new_color: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_box: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_line: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_label: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_table: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_linefill: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new_generic: (_typeName: string, size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    new: (size?: unknown, initial: unknown = null) => makePineArray(size, initial),
    from: (...items: unknown[]) => items.slice(0, MAX_COLLECTION_SIZE),
    size(arr: unknown[] | null): number {
      return Array.isArray(arr) ? arr.length : 0;
    },
    get<T>(arr: T[] | null, idxRaw: unknown): T | null {
      if (!Array.isArray(arr)) return null;
      const idx = resolveArrayIndex(arr.length, idxRaw);
      if (idx < 0 || idx >= arr.length) return null;
      const v = arr[idx];
      return v === undefined ? null : v;
    },
    set<T>(arr: T[] | null, idxRaw: unknown, val: T): void {
      if (!Array.isArray(arr)) return;
      const idx = resolveArrayIndex(arr.length, idxRaw);
      if (idx >= 0 && idx < arr.length) {
        arr[idx] = val;
      }
    },
    push<T>(arr: T[] | null, val: T): void {
      if (!Array.isArray(arr) || arr.length >= MAX_COLLECTION_SIZE) return;
      arr.push(val);
    },
    pop<T>(arr: T[] | null): T | null {
      if (!Array.isArray(arr) || arr.length === 0) return null;
      return arr.pop() ?? null;
    },
    shift<T>(arr: T[] | null): T | null {
      if (!Array.isArray(arr) || arr.length === 0) return null;
      return arr.shift() ?? null;
    },
    unshift<T>(arr: T[] | null, val: T): void {
      if (!Array.isArray(arr) || arr.length >= MAX_COLLECTION_SIZE) return;
      arr.unshift(val);
    },
    insert<T>(arr: T[] | null, idxRaw: unknown, val: T): void {
      if (!Array.isArray(arr) || arr.length >= MAX_COLLECTION_SIZE) return;
      const idx = Math.max(0, Math.min(arr.length, resolveArrayIndex(arr.length, idxRaw)));
      arr.splice(idx, 0, val);
    },
    remove<T>(arr: T[] | null, idxRaw: unknown): T | null {
      if (!Array.isArray(arr) || arr.length === 0) return null;
      const idx = resolveArrayIndex(arr.length, idxRaw);
      if (idx < 0 || idx >= arr.length) return null;
      return arr.splice(idx, 1)[0] ?? null;
    },
    clear(arr: unknown[] | null): void {
      if (Array.isArray(arr)) arr.length = 0;
    },
    copy<T>(arr: T[] | null): T[] {
      return Array.isArray(arr) ? arr.slice() : [];
    },
    slice<T>(arr: T[] | null, fromIdx: unknown, toIdx?: unknown): T[] {
      if (!Array.isArray(arr)) return [];
      const s = resolveArrayIndex(arr.length, fromIdx);
      const e = toIdx === undefined ? arr.length : resolveArrayIndex(arr.length, toIdx);
      return arr.slice(s, e);
    },
    reverse(arr: unknown[] | null): void {
      if (Array.isArray(arr)) arr.reverse();
    },
    fill(arr: unknown[] | null, val: unknown, fromIdx = 0, toIdx?: number): void {
      if (!Array.isArray(arr)) return;
      arr.fill(val, fromIdx, toIdx ?? arr.length);
    },
    concat<T>(a: T[] | null, b: T[] | null): T[] {
      const left = Array.isArray(a) ? a : [];
      const right = Array.isArray(b) ? b : [];
      return left.concat(right).slice(0, MAX_COLLECTION_SIZE);
    },
    sort(arr: unknown[] | null, orderRaw: unknown = orderConstants.ascending): void {
      if (!Array.isArray(arr)) return;
      const desc = String(orderRaw || '').toLowerCase() === 'descending';
      arr.sort((a, b) => {
        if (a === null || a === undefined) return 1;
        if (b === null || b === undefined) return -1;
        if (typeof a === 'number' && typeof b === 'number') {
          return desc ? b - a : a - b;
        }
        const sa = String(a);
        const sb = String(b);
        return desc ? sb.localeCompare(sa) : sa.localeCompare(sb);
      });
    },
    sort_indices(arr: unknown[] | null, orderRaw: unknown = orderConstants.ascending): number[] {
      if (!Array.isArray(arr)) return [];
      const desc = String(orderRaw || '').toLowerCase() === 'descending';
      return arr
        .map((v, i) => ({ v, i }))
        .sort((a, b) => {
          const na = toNum(a.v) ?? -Infinity;
          const nb = toNum(b.v) ?? -Infinity;
          return desc ? nb - na : na - nb;
        })
        .map((x) => x.i);
    },
    includes(arr: unknown[] | null, val: unknown): boolean {
      return Array.isArray(arr) ? arr.includes(val) : false;
    },
    indexof(arr: unknown[] | null, val: unknown, startFrom = 0): number {
      if (!Array.isArray(arr)) return -1;
      return arr.indexOf(val, startFrom);
    },
    lastindexof(arr: unknown[] | null, val: unknown, startFrom?: number): number {
      if (!Array.isArray(arr)) return -1;
      return startFrom === undefined ? arr.lastIndexOf(val) : arr.lastIndexOf(val, startFrom);
    },
    first<T>(arr: T[] | null): T | null {
      return Array.isArray(arr) && arr.length > 0 ? (arr[0] ?? null) : null;
    },
    last<T>(arr: T[] | null): T | null {
      return Array.isArray(arr) && arr.length > 0 ? (arr[arr.length - 1] ?? null) : null;
    },
    join(arr: unknown[] | null, sep = ''): string {
      if (!Array.isArray(arr)) return '';
      return arr.map((v) => (v === null || v === undefined ? 'na' : String(v))).join(String(sep ?? ''));
    },
    sum(arr: unknown[] | null): number {
      if (!Array.isArray(arr)) return 0;
      return numericValues(arr).reduce((a, b) => a + b, 0);
    },
    avg(arr: unknown[] | null): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr);
      return nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    },
    min(arr: unknown[] | null): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr);
      return nums.length > 0 ? Math.min(...nums) : null;
    },
    max(arr: unknown[] | null): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr);
      return nums.length > 0 ? Math.max(...nums) : null;
    },
    range(arr: unknown[] | null): number | null {
      const mx = ns.max(arr);
      const mn = ns.min(arr);
      return mx !== null && mn !== null ? mx - mn : null;
    },
    stdev(arr: unknown[] | null, biased = true): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr);
      if (nums.length === 0) return null;
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      const denom = biased ? nums.length : Math.max(1, nums.length - 1);
      const v = nums.reduce((acc, x) => acc + (x - mean) ** 2, 0) / denom;
      return Math.sqrt(v);
    },
    variance(arr: unknown[] | null, biased = true): number | null {
      const sd = ns.stdev(arr, biased);
      return sd === null ? null : sd * sd;
    },
    median(arr: unknown[] | null): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr).sort((a, b) => a - b);
      if (nums.length === 0) return null;
      const mid = Math.floor(nums.length / 2);
      return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
    },
    mode(arr: unknown[] | null): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr);
      if (nums.length === 0) return null;
      const counts = new Map<number, number>();
      let best = nums[0];
      let bestCnt = 0;
      for (const n of nums) {
        const c = (counts.get(n) ?? 0) + 1;
        counts.set(n, c);
        if (c > bestCnt) {
          bestCnt = c;
          best = n;
        }
      }
      return best;
    },
    percentile_linear_interpolation(arr: unknown[] | null, pct: number): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr).sort((a, b) => a - b);
      if (nums.length === 0) return null;
      const p = Math.max(0, Math.min(100, Number(pct) || 0)) / 100;
      const idx = p * (nums.length - 1);
      const lo = Math.floor(idx);
      const hi = Math.ceil(idx);
      const frac = idx - lo;
      return nums[lo] + (nums[hi] - nums[lo]) * frac;
    },
    percentile_nearest_rank(arr: unknown[] | null, pct: number): number | null {
      if (!Array.isArray(arr)) return null;
      const nums = numericValues(arr).sort((a, b) => a - b);
      if (nums.length === 0) return null;
      const p = Math.max(0, Math.min(100, Number(pct) || 0));
      const idx = Math.max(0, Math.min(nums.length - 1, Math.ceil((p / 100) * nums.length) - 1));
      return nums[idx];
    },
    covariance(arr1: unknown[] | null, arr2: unknown[] | null, biased = true): number | null {
      if (!Array.isArray(arr1) || !Array.isArray(arr2)) return null;
      const len = Math.min(arr1.length, arr2.length);
      if (len === 0) return null;
      const pairs: [number, number][] = [];
      for (let i = 0; i < len; i++) {
        const a = toNum(arr1[i]);
        const b = toNum(arr2[i]);
        if (a !== null && b !== null) pairs.push([a, b]);
      }
      if (pairs.length === 0) return null;
      const meanA = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
      const meanB = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
      const denom = biased ? pairs.length : Math.max(1, pairs.length - 1);
      return pairs.reduce((s, p) => s + (p[0] - meanA) * (p[1] - meanB), 0) / denom;
    },
    standardize(arr: unknown[] | null): (number | null)[] {
      if (!Array.isArray(arr)) return [];
      const avg = ns.avg(arr);
      const sd = ns.stdev(arr, true);
      if (avg === null || sd === null || sd === 0) return arr.map(() => 0);
      return arr.map((v) => {
        const n = toNum(v);
        return n === null ? null : (n - avg) / sd;
      });
    },
    abs(arr: unknown[] | null): (number | null)[] {
      if (!Array.isArray(arr)) return [];
      return arr.map((v) => {
        const n = toNum(v);
        return n === null ? null : Math.abs(n);
      });
    },
    every(arr: unknown[] | null): boolean {
      return Array.isArray(arr) && arr.length > 0 && arr.every((v) => toBool(v));
    },
    some(arr: unknown[] | null): boolean {
      return Array.isArray(arr) && arr.some((v) => toBool(v));
    },
    binary_search(arr: unknown[] | null, val: number): number {
      if (!Array.isArray(arr)) return -1;
      let lo = 0;
      let hi = arr.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const mv = Number(arr[mid]);
        if (mv === val) return mid;
        if (mv < val) lo = mid + 1;
        else hi = mid - 1;
      }
      return -1;
    },
    binary_search_leftmost(arr: unknown[] | null, val: number): number {
      if (!Array.isArray(arr)) return 0;
      let lo = 0;
      let hi = arr.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (Number(arr[mid]) < val) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    },
    binary_search_rightmost(arr: unknown[] | null, val: number): number {
      if (!Array.isArray(arr)) return -1;
      let lo = 0;
      let hi = arr.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (Number(arr[mid]) <= val) lo = mid + 1;
        else hi = mid;
      }
      return lo - 1;
    },
  };
  return ns;
}

export interface PineMap<K = unknown, V = unknown> {
  __isPineMap: true;
  store: Map<K, V>;
}

export function makeMapNamespace() {
  const createMap = <K = unknown, V = unknown>(): PineMap<K, V> => ({
    __isPineMap: true,
    store: new Map<K, V>(),
  });
  return {
    new: createMap,
    new_generic: (_kType: string, _vType: string) => createMap(),
    put<K, V>(m: PineMap<K, V> | null, key: K, val: V): V | null {
      if (!m?.store) return null;
      const prev = m.store.has(key) ? (m.store.get(key) ?? null) : null;
      m.store.set(key, val);
      return prev;
    },
    put_all<K, V>(target: PineMap<K, V> | null, source: PineMap<K, V> | null): void {
      if (!target?.store || !source?.store) return;
      for (const [k, v] of source.store.entries()) {
        target.store.set(k, v);
      }
    },
    get<K, V>(m: PineMap<K, V> | null, key: K): V | null {
      if (!m?.store) return null;
      return m.store.has(key) ? (m.store.get(key) ?? null) : null;
    },
    contains<K, V>(m: PineMap<K, V> | null, key: K): boolean {
      return Boolean(m?.store?.has(key));
    },
    remove<K, V>(m: PineMap<K, V> | null, key: K): V | null {
      if (!m?.store || !m.store.has(key)) return null;
      const prev = m.store.get(key) ?? null;
      m.store.delete(key);
      return prev;
    },
    keys<K, V>(m: PineMap<K, V> | null): K[] {
      return m?.store ? Array.from(m.store.keys()) : [];
    },
    values<K, V>(m: PineMap<K, V> | null): V[] {
      return m?.store ? Array.from(m.store.values()) : [];
    },
    size(m: PineMap | null): number {
      return m?.store ? m.store.size : 0;
    },
    clear(m: PineMap | null): void {
      m?.store?.clear();
    },
    copy<K, V>(m: PineMap<K, V> | null): PineMap<K, V> {
      const copy = createMap<K, V>();
      if (m?.store) {
        for (const [k, v] of m.store.entries()) copy.store.set(k, v);
      }
      return copy;
    },
  };
}

export interface PineMatrix<T = unknown> {
  __isPineMatrix: true;
  data: T[][];
}

export function makeMatrixNamespace() {
  const createMatrix = <T = unknown>(rowsRaw = 0, colsRaw = 0, initVal?: T): PineMatrix<T> => {
    const r = Math.max(0, Math.min(500, Math.trunc(Number(rowsRaw) || 0)));
    const c = Math.max(0, Math.min(500, Math.trunc(Number(colsRaw) || 0)));
    const val = (initVal === undefined ? null : initVal) as T;
    const data: T[][] = [];
    for (let i = 0; i < r; i++) {
      data.push(new Array<T>(c).fill(val));
    }
    return { __isPineMatrix: true, data };
  };

  const flattenNums = (m: PineMatrix | null): number[] => {
    if (!m?.data) return [];
    const out: number[] = [];
    for (const row of m.data) {
      for (const cell of row) {
        const n = toNum(cell);
        if (n !== null) out.push(n);
      }
    }
    return out;
  };

  return {
    new: createMatrix,
    new_generic: (_t: string, rows = 0, cols = 0, initVal: unknown = null) =>
      createMatrix(rows, cols, initVal),
    rows: (m: PineMatrix | null): number => m?.data?.length ?? 0,
    columns: (m: PineMatrix | null): number => (m?.data?.[0]?.length ?? 0),
    elements_count: (m: PineMatrix | null): number =>
      (m?.data?.length ?? 0) * (m?.data?.[0]?.length ?? 0),
    get<T>(m: PineMatrix<T> | null, rRaw: unknown, cRaw: unknown): T | null {
      if (!m?.data) return null;
      const r = Math.trunc(Number(rRaw) || 0);
      const c = Math.trunc(Number(cRaw) || 0);
      if (r < 0 || r >= m.data.length || c < 0 || c >= (m.data[r]?.length ?? 0)) return null;
      return m.data[r][c] ?? null;
    },
    set<T>(m: PineMatrix<T> | null, rRaw: unknown, cRaw: unknown, val: T): void {
      if (!m?.data) return;
      const r = Math.trunc(Number(rRaw) || 0);
      const c = Math.trunc(Number(cRaw) || 0);
      if (r >= 0 && r < m.data.length && c >= 0 && c < (m.data[r]?.length ?? 0)) {
        m.data[r][c] = val;
      }
    },
    row<T>(m: PineMatrix<T> | null, rRaw: unknown): T[] {
      if (!m?.data) return [];
      const r = Math.trunc(Number(rRaw) || 0);
      return m.data[r] ? m.data[r].slice() : [];
    },
    col<T>(m: PineMatrix<T> | null, cRaw: unknown): T[] {
      if (!m?.data) return [];
      const c = Math.trunc(Number(cRaw) || 0);
      return m.data.map((r) => (c >= 0 && c < r.length ? r[c] : (null as T)));
    },
    add_row<T>(m: PineMatrix<T> | null, rowIdxRaw?: unknown, values?: T[]): void {
      if (!m?.data) return;
      const cols = m.data[0]?.length ?? values?.length ?? 0;
      const idx = rowIdxRaw === undefined ? m.data.length : Math.max(0, Math.min(m.data.length, Math.trunc(Number(rowIdxRaw) || 0)));
      const newRow = values ? values.slice(0, cols) : new Array<T>(cols).fill(null as T);
      while (newRow.length < cols) newRow.push(null as T);
      m.data.splice(idx, 0, newRow);
    },
    add_col<T>(m: PineMatrix<T> | null, colIdxRaw?: unknown, values?: T[]): void {
      if (!m?.data) return;
      if (m.data.length === 0 && values && values.length > 0) {
        for (const v of values) m.data.push([v]);
        return;
      }
      const cols = m.data[0]?.length ?? 0;
      const idx = colIdxRaw === undefined ? cols : Math.max(0, Math.min(cols, Math.trunc(Number(colIdxRaw) || 0)));
      m.data.forEach((row, rIdx) => {
        const val = values && rIdx < values.length ? values[rIdx] : (null as T);
        row.splice(idx, 0, val);
      });
    },
    remove_row<T>(m: PineMatrix<T> | null, rRaw: unknown): T[] | null {
      if (!m?.data) return null;
      const r = Math.trunc(Number(rRaw) || 0);
      if (r < 0 || r >= m.data.length) return null;
      return m.data.splice(r, 1)[0] ?? null;
    },
    remove_col<T>(m: PineMatrix<T> | null, cRaw: unknown): T[] | null {
      if (!m?.data || m.data.length === 0) return null;
      const c = Math.trunc(Number(cRaw) || 0);
      if (c < 0 || c >= m.data[0].length) return null;
      return m.data.map((row) => row.splice(c, 1)[0]);
    },
    swap_rows(m: PineMatrix | null, r1: number, r2: number): void {
      if (!m?.data) return;
      if (m.data[r1] && m.data[r2]) {
        const tmp = m.data[r1];
        m.data[r1] = m.data[r2];
        m.data[r2] = tmp;
      }
    },
    swap_columns(m: PineMatrix | null, c1: number, c2: number): void {
      if (!m?.data) return;
      for (const row of m.data) {
        if (c1 >= 0 && c1 < row.length && c2 >= 0 && c2 < row.length) {
          const tmp = row[c1];
          row[c1] = row[c2];
          row[c2] = tmp;
        }
      }
    },
    transpose<T>(m: PineMatrix<T> | null): PineMatrix<T> {
      if (!m?.data || m.data.length === 0) return createMatrix<T>(0, 0);
      const rows = m.data.length;
      const cols = m.data[0].length;
      const res = createMatrix<T>(cols, rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          res.data[c][r] = m.data[r][c];
        }
      }
      return res;
    },
    copy<T>(m: PineMatrix<T> | null): PineMatrix<T> {
      if (!m?.data) return createMatrix<T>(0, 0);
      return { __isPineMatrix: true, data: m.data.map((r) => r.slice()) };
    },
    fill<T>(m: PineMatrix<T> | null, val: T, fromRow = 0, toRow?: number, fromCol = 0, toCol?: number): void {
      if (!m?.data) return;
      const rEnd = Math.min(m.data.length, toRow ?? m.data.length);
      for (let r = Math.max(0, fromRow); r < rEnd; r++) {
        const cEnd = Math.min(m.data[r].length, toCol ?? m.data[r].length);
        for (let c = Math.max(0, fromCol); c < cEnd; c++) {
          m.data[r][c] = val;
        }
      }
    },
    sum(m: PineMatrix | null): number {
      return flattenNums(m).reduce((a, b) => a + b, 0);
    },
    avg(m: PineMatrix | null): number | null {
      const nums = flattenNums(m);
      return nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    },
    min(m: PineMatrix | null): number | null {
      const nums = flattenNums(m);
      return nums.length > 0 ? Math.min(...nums) : null;
    },
    max(m: PineMatrix | null): number | null {
      const nums = flattenNums(m);
      return nums.length > 0 ? Math.max(...nums) : null;
    },
    is_square(m: PineMatrix | null): boolean {
      return Boolean(m?.data && m.data.length > 0 && m.data.length === (m.data[0]?.length ?? 0));
    },
    trace(m: PineMatrix | null): number | null {
      if (!m?.data || m.data.length === 0 || m.data.length !== m.data[0].length) return null;
      let s = 0;
      for (let i = 0; i < m.data.length; i++) {
        const v = toNum(m.data[i][i]);
        if (v === null) return null;
        s += v;
      }
      return s;
    },
    mult(a: PineMatrix | null, b: PineMatrix | number | null): PineMatrix | null {
      if (!a?.data) return null;
      if (typeof b === 'number') {
        const res = createMatrix<number>(a.data.length, a.data[0]?.length ?? 0, 0);
        for (let r = 0; r < a.data.length; r++) {
          for (let c = 0; c < (a.data[r]?.length ?? 0); c++) {
            res.data[r][c] = (Number(a.data[r][c]) || 0) * b;
          }
        }
        return res;
      }
      if (!b?.data || (a.data[0]?.length ?? 0) !== b.data.length) return null;
      const rowsA = a.data.length;
      const colsA = a.data[0].length;
      const colsB = b.data[0]?.length ?? 0;
      const res = createMatrix<number>(rowsA, colsB, 0);
      for (let r = 0; r < rowsA; r++) {
        for (let c = 0; c < colsB; c++) {
          let sum = 0;
          for (let k = 0; k < colsA; k++) {
            sum += (Number(a.data[r][k]) || 0) * (Number(b.data[k][c]) || 0);
          }
          res.data[r][c] = sum;
        }
      }
      return res;
    },
  };
}
