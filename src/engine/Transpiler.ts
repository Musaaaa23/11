export interface TranspileResult {
  ok: boolean;
  version: number;
  jsBody: string;
  slotVars: string[];
  varVars: string[];
  errorLine?: number;
  errorMessage?: string;
}

const FORBIDDEN_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /\b(window|document|globalThis|self)\b/, reason: 'Access to browser globals is forbidden in sandboxed scripts' },
  { re: /\b(fetch|XMLHttpRequest|WebSocket|EventSource|navigator|indexedDB|localStorage|sessionStorage)\b/, reason: 'Network and storage APIs are forbidden in sandboxed scripts' },
  { re: /\b(eval|Function|importScripts|Worker|SharedWorker)\b/, reason: 'Dynamic code evaluation and workers are forbidden' },
  { re: /(__proto__|constructor\s*\[|prototype\b)/, reason: 'Prototype manipulation is forbidden' },
];

const BUILTIN_SERIES = new Set([
  'open',
  'high',
  'low',
  'close',
  'volume',
  'time',
  'time_close',
  'hl2',
  'hlc3',
  'ohlc4',
  'hlcc4',
  'bar_index',
  'hour',
  'minute',
  'second',
  'dayofmonth',
  'dayofweek',
  'month',
  'year',
]);

const RESERVED_WORDS = new Set([
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'default',
  'break',
  'continue',
  'return',
  'function',
  'const',
  'let',
  'var',
  'varip',
  'true',
  'false',
  'null',
  'undefined',
  'typeof',
  'new',
  'in',
  'of',
  'and',
  'or',
  'not',
  'type',
  'enum',
  'method',
  'export',
  'import',
]);

const KNOWN_NAMESPACES = new Set([
  'ta',
  'math',
  'str',
  'color',
  'input',
  'box',
  'line',
  'label',
  'table',
  'polyline',
  'linefill',
  'chart',
  'array',
  'map',
  'matrix',
  'strategy',
  'log',
  'request',
  'runtime',
  'timeframe',
  'syminfo',
  'session',
  'barstate',
  'order',
  'position',
  'location',
  'shape',
  'extend',
  'plot',
  'hline',
  'display',
  'format',
  'scale',
  'size',
  'text',
  'xloc',
  'yloc',
  'alert',
  'currency',
  'adjustment',
  'barmerge',
  'dividends',
  'earnings',
  'splits',
  'dayofweek',
  '__rt',
]);

const TA_SITE_METHODS = new Set([
  'sma',
  'ema',
  'rma',
  'wma',
  'vwma',
  'hma',
  'swma',
  'alma',
  'cog',
  'rsi',
  'tr',
  'atr',
  'macd',
  'stdev',
  'variance',
  'dev',
  'median',
  'mode',
  'percentile_linear_interpolation',
  'percentile_nearest_rank',
  'percentrank',
  'correlation',
  'bb',
  'kc',
  'stoch',
  'highest',
  'lowest',
  'highestbars',
  'lowestbars',
  'range',
  'max',
  'min',
  'pivothigh',
  'pivotlow',
  'crossover',
  'crossunder',
  'cross',
  'change',
  'valuewhen',
  'barssince',
  'rising',
  'falling',
  'cum',
  'fixnan',
  'vwap',
  'supertrend',
  'dmi',
  'sar',
  'mfi',
  'obv',
  'pvt',
  'accdist',
  'wad',
  'tsi',
  'cmo',
  'wpr',
  'cci',
  'mom',
  'roc',
  'linreg',
]);

const PLOT_SITE_FNS = new Set(['plot', 'hline', 'plotshape', 'plotchar', 'plotcandle', 'plotbar']);
const RT_GLOBAL_FNS = new Set([
  'fill',
  'bgcolor',
  'barcolor',
  'indicator',
  'strategy',
  'study',
  'alert',
  'alertcondition',
  'nz',
  'na',
  'fixnan',
  'timestamp',
  'int',
  'float',
  'bool',
  'string',
  'color',
  'time',
  'hour',
  'minute',
  'second',
  'dayofmonth',
  'dayofweek',
  'month',
  'year',
]);

const TYPE_QUALIFIERS = /^(?:series|simple|const|input)\s+/;
const BASE_TYPE_NAMES =
  '(?:int|float|bool|string|color|box|line|label|table|polyline|linefill|chart\\.point|array<[^>]+>|matrix<[^>]+>|map<[^>]+>)';

interface PlaceholderToken {
  placeholder: string;
  raw: string;
}

function maskStringsAndComments(line: string): {
  masked: string;
  tokens: PlaceholderToken[];
} {
  const tokens: PlaceholderToken[] = [];
  let out = '';
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === '/' && line[i + 1] === '/') {
      const ph = `__STR_${tokens.length}__`;
      tokens.push({ placeholder: ph, raw: line.slice(i) });
      out += ph;
      break;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\') {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      const ph = `__STR_${tokens.length}__`;
      tokens.push({ placeholder: ph, raw: line.slice(i, j) });
      out += ph;
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return { masked: out, tokens };
}

function unmaskStringsAndComments(masked: string, tokens: PlaceholderToken[]): string {
  let out = masked;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const raw = tokens[i].raw;
    out = out.replace(tokens[i].placeholder, () => raw);
  }
  return out;
}

function stripTrailingComment(maskedLine: string, tokens: PlaceholderToken[]): { code: string; comment: string } {
  const m = maskedLine.match(/(__STR_\d+__)$/);
  if (m) {
    const tok = tokens.find((t) => t.placeholder === m[1]);
    if (tok && tok.raw.startsWith('//')) {
      return {
        code: maskedLine.slice(0, maskedLine.length - m[1].length).trim(),
        comment: ' ' + tok.raw,
      };
    }
  }
  return { code: maskedLine.trim(), comment: '' };
}

function indentOf(line: string): number {
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ' ') count += 1;
    else if (line[i] === '\t') count += 4;
    else break;
  }
  return count;
}

function splitTopLevelCommas(str: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      args.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function findMatchingParen(src: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findMatchingBracket(src: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '[') depth++;
    else if (src[i] === ']') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

interface CompileCtx {
  counters: { ta: number; plot: number; call: number; ign: number; tmp: number };
  declaredInScope: Set<string>;
  slotVars: Set<string>;
  varVars: Set<string>;
  udtNames: Set<string>;
  userFnNames: Set<string>;
  inFunctionScope: boolean;
  hasPineThisParam?: boolean;
}

function rewriteHexLiterals(code: string): string {
  return code.replace(/(^|[^a-zA-Z0-9_"'])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, '$1"#$2"');
}

function rewriteGenericConstructors(code: string): string {
  return code
    .replace(/\b(array|matrix)\.new\s*<\s*([^>]+?)\s*>\s*\(/g, (_m, ns, t) => `${ns}.new_generic("${t.trim()}", `)
    .replace(/\bmap\.new\s*<\s*([^,>]+?)\s*,\s*([^>]+?)\s*>\s*\(/g, (_m, k, v) => `map.new_generic("${k.trim()}", "${v.trim()}"`)
    .replace(/\barray\.from\s*<\s*([^>]+?)\s*>\s*\(/g, 'array.from(');
}

function rewriteBareTaProperties(code: string, ctx: CompileCtx): string {
  return code
    .replace(/\bta\.(obv|accdist|pvt|wad|tr)\b(?!\s*\()/g, (_m, prop) => {
      return `ta.${prop}("__ta_${ctx.counters.ta++}")`;
    })
    .replace(/\bstrategy\.(opentrades|closedtrades)\.([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g, 'strategy.$1_$2(');
}

function rewriteLogicalOperators(code: string): string {
  return code
    .replace(/\band\b/g, '&&')
    .replace(/\bor\b/g, '||')
    .replace(/\bnot\b(?=\s|\()/g, '!')
    .replace(/\bdayofweek\.(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/g, '__dowConst.$1');
}

function transformCallArgsAndSites(
  code: string,
  ctx: CompileCtx,
  varHint?: string
): string {
  let out = '';
  let i = 0;
  while (i < code.length) {
    if (/[a-zA-Z_]/.test(code[i])) {
      let end = i + 1;
      while (end < code.length && /[a-zA-Z0-9_.]/.test(code[end])) end++;
      const ident = code.slice(i, end);
      let ws = end;
      while (ws < code.length && code[ws] === ' ') ws++;
      if (code[ws] === '(') {
        const closeIdx = findMatchingParen(code, ws);
        if (closeIdx !== -1) {
          const innerRaw = code.slice(ws + 1, closeIdx);
          const innerTransformed = transformCallArgsAndSites(innerRaw, ctx);
          const rawArgs = splitTopLevelCommas(innerTransformed);
          const posArgs: string[] = [];
          const kwPairs: string[] = [];

          // If calling input.source(close, ...), quote bare built-in source identifiers
          if (ident === 'input.source' && rawArgs.length > 0) {
            const firstTrim = rawArgs[0].trim();
            if (/^(open|high|low|close|hl2|hlc3|ohlc4|hlcc4|volume)$/.test(firstTrim)) {
              rawArgs[0] = `"${firstTrim}"`;
            } else if (/^defval\s*=\s*(open|high|low|close|hl2|hlc3|ohlc4|hlcc4|volume)$/.test(firstTrim)) {
              rawArgs[0] = firstTrim.replace(/=\s*(.+)$/, '="$1"');
            }
          }

          for (const arg of rawArgs) {
            const kwMatch = arg.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
            if (kwMatch && !arg.startsWith('==') && !kwMatch[2].startsWith('=')) {
              kwPairs.push(`${kwMatch[1]}: ${kwMatch[2]}`);
            } else {
              posArgs.push(arg);
            }
          }

          if (ident.startsWith('input') && varHint) {
            kwPairs.push(`__varHint: "${varHint}"`);
          }

          if (kwPairs.length > 0) {
            posArgs.push(`{ __kw: true, ${kwPairs.join(', ')} }`);
          }

          let callExpr = '';
          if (ident.startsWith('ta.')) {
            const method = ident.slice(3);
            if (TA_SITE_METHODS.has(method)) {
              posArgs.unshift(`"__ta_${ctx.counters.ta++}"`);
            }
            callExpr = `${ident}(${posArgs.join(', ')})`;
          } else if (PLOT_SITE_FNS.has(ident)) {
            posArgs.unshift(`"__plt_${ctx.counters.plot++}"`);
            callExpr = `__rt.${ident}(${posArgs.join(', ')})`;
          } else if (RT_GLOBAL_FNS.has(ident)) {
            const rtName =
              ident === 'int'
                ? 'toInt'
                : ident === 'float'
                  ? 'toFloat'
                  : ident === 'bool'
                    ? 'toBool'
                    : ident === 'string'
                      ? 'toString'
                      : ident === 'color'
                        ? 'toColor'
                        : ident === 'time'
                          ? 'timeFn'
                          : ident === 'dayofweek'
                            ? 'dayofweekFn'
                            : ident;
            if (ident === 'fixnan') {
              posArgs.unshift(`"__ta_${ctx.counters.ta++}"`);
            }
            callExpr = `__rt.${rtName}(${posArgs.join(', ')})`;
          } else if (ctx.userFnNames.has(ident)) {
            callExpr = `__sc("__c_${ctx.counters.call++}", () => ${ident}(${posArgs.join(', ')}))`;
          } else if (ident.includes('.')) {
            const dotParts = ident.split('.');
            const rootNs = dotParts[0];
            const methodName = dotParts[dotParts.length - 1];
            const receiver = dotParts.slice(0, -1).join('.');
            if (KNOWN_NAMESPACES.has(rootNs) || ctx.udtNames.has(rootNs)) {
              callExpr = `${ident}(${posArgs.join(', ')})`;
            } else {
              callExpr = `__callMethod(${receiver}, "${methodName}", [${posArgs.join(', ')}])`;
            }
          } else {
            callExpr = `${ident}(${posArgs.join(', ')})`;
          }

          // Handle immediate chained method calls: expr.method(args)
          let cursor = closeIdx + 1;
          while (cursor < code.length) {
            let p = cursor;
            while (p < code.length && code[p] === ' ') p++;
            if (code[p] !== '.') break;
            let mEnd = p + 1;
            while (mEnd < code.length && /[a-zA-Z0-9_]/.test(code[mEnd])) mEnd++;
            const mName = code.slice(p + 1, mEnd);
            if (!mName) break;
            let mWs = mEnd;
            while (mWs < code.length && code[mWs] === ' ') mWs++;
            if (code[mWs] !== '(') break;
            const mClose = findMatchingParen(code, mWs);
            if (mClose === -1) break;
            const mInner = transformCallArgsAndSites(code.slice(mWs + 1, mClose), ctx);
            const mRawArgs = splitTopLevelCommas(mInner);
            const mPos: string[] = [];
            const mKw: string[] = [];
            for (const a of mRawArgs) {
              const km = a.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
              if (km && !a.startsWith('==') && !km[2].startsWith('=')) {
                mKw.push(`${km[1]}: ${km[2]}`);
              } else {
                mPos.push(a);
              }
            }
            if (mKw.length > 0) mPos.push(`{ __kw: true, ${mKw.join(', ')} }`);
            callExpr = `__callMethod(${callExpr}, "${mName}", [${mPos.join(', ')}])`;
            cursor = mClose + 1;
          }

          out += callExpr;
          i = cursor;
          continue;
        }
      }
      out += ident;
      i = end;
      continue;
    }
    out += code[i];
    i++;
  }
  return out;
}

function transformSubscripts(code: string): string {
  let out = '';
  let i = 0;
  while (i < code.length) {
    if (/[a-zA-Z_]/.test(code[i])) {
      let end = i + 1;
      while (end < code.length && /[a-zA-Z0-9_]/.test(code[end])) end++;
      const ident = code.slice(i, end);
      const prevChar = i > 0 ? code[i - 1] : '';
      if (prevChar !== '.' && !RESERVED_WORDS.has(ident) && code[end] === '[') {
        const closeIdx = findMatchingBracket(code, end);
        if (closeIdx !== -1) {
          let after = closeIdx + 1;
          while (after < code.length && code[after] === ' ') after++;
          const isAssignTarget =
            (code[after] === '=' && code[after + 1] !== '=') ||
            (code[after] === ':' && code[after + 1] === '=') ||
            (['+', '-', '*', '/', '%'].includes(code[after]) && code[after + 1] === '=');
          if (!isAssignTarget) {
            const idxExpr = transformSubscripts(code.slice(end + 1, closeIdx));
            out += `__get(${ident}, (${idxExpr}), "${ident}")`;
            i = closeIdx + 1;
            continue;
          }
        }
      }
      out += ident;
      i = end;
      continue;
    }
    out += code[i];
    i++;
  }
  return out;
}

function rewritePineThis(code: string): string {
  return code.replace(/(^|[^a-zA-Z0-9_.])this\b/g, '$1__pineThis');
}

function transformExpr(raw: string, ctx: CompileCtx, varHint?: string): string {
  const s0 = ctx.hasPineThisParam ? rewritePineThis(raw) : raw;
  const s1 = rewriteHexLiterals(s0);
  const s2 = rewriteGenericConstructors(s1);
  const s3 = rewriteLogicalOperators(s2);
  const s4 = transformCallArgsAndSites(s3, ctx, varHint);
  const s5 = rewriteBareTaProperties(s4, ctx);
  return transformSubscripts(s5);
}

function joinBalancedMultilines(rawLines: string[]): string[] {
  const result = new Array<string>(rawLines.length).fill('');
  let i = 0;
  while (i < rawLines.length) {
    let combined = rawLines[i];
    const checkNeedJoin = (txt: string, nextLine?: string): boolean => {
      const { masked, tokens } = maskStringsAndComments(txt);
      const { code } = stripTrailingComment(masked, tokens);
      let openParens = 0;
      let openBrackets = 0;
      let openBraces = 0;
      const clean = code.replace(/__STR_\d+__/g, '');
      for (const ch of clean) {
        if (ch === '(') openParens++;
        else if (ch === ')') openParens = Math.max(0, openParens - 1);
        else if (ch === '[') openBrackets++;
        else if (ch === ']') openBrackets = Math.max(0, openBrackets - 1);
        else if (ch === '{') openBraces++;
        else if (ch === '}') openBraces = Math.max(0, openBraces - 1);
      }
      if (openParens > 0 || openBrackets > 0 || openBraces > 0) return true;
      if (!code) return false;
      // Trailing binary operator or ternary or comma
      if (/[,\?:+\-*/%]$/.test(code) || /\b(and|or)$/.test(code) || /(\&\&|\|\|)$/.test(code)) {
        // Don't join if line ends with `=>` (that's a function/switch block header)
        if (!code.endsWith('=>')) return true;
      }
      if (nextLine !== undefined) {
        const nm = maskStringsAndComments(nextLine.trim());
        const nc = stripTrailingComment(nm.masked, nm.tokens).code;
        if (nc && /^(\?|:|\.|&&|\|\||\band\b|\bor\b|\+|-(?!\d)|\*|\/)/.test(nc)) {
          return true;
        }
      }
      return false;
    };

    let j = i;
    while (j + 1 < rawLines.length && checkNeedJoin(combined, rawLines[j + 1])) {
      j++;
      const nextTrim = rawLines[j].trim();
      // Strip inline comment before joining previous code if previous ended cleanly
      const { masked: prevM, tokens: prevT } = maskStringsAndComments(combined);
      const prevClean = stripTrailingComment(prevM, prevT);
      if (prevClean.comment) {
        combined = unmaskStringsAndComments(prevClean.code, prevT) + ' ' + nextTrim;
      } else {
        combined += ' ' + nextTrim;
      }
      result[j] = '';
    }
    result[i] = combined;
    i = j + 1;
  }
  return result;
}

interface ParsedLine {
  lineNum: number;
  indent: number;
  code: string;
  comment: string;
  tokens: PlaceholderToken[];
}

function parseLines(balancedLines: string[]): ParsedLine[] {
  return balancedLines.map((raw, idx) => {
    const indent = indentOf(raw);
    const { masked, tokens } = maskStringsAndComments(raw);
    const { code, comment } = stripTrailingComment(masked, tokens);
    return {
      lineNum: idx + 1,
      indent,
      code,
      comment,
      tokens,
    };
  });
}

function collectIndentedBlock(lines: ParsedLine[], headerIdx: number, baseIndent: number): { endIdx: number; bodyIndices: number[] } {
  const bodyIndices: number[] = [];
  let k = headerIdx + 1;
  while (k < lines.length) {
    const ln = lines[k];
    if (!ln.code) {
      k++;
      continue;
    }
    if (ln.indent <= baseIndent) break;
    bodyIndices.push(k);
    k++;
  }
  return { endIdx: k, bodyIndices };
}

function parseTypeStripRegex(udtNames: Set<string>): RegExp {
  const udtPart = udtNames.size > 0 ? `|${Array.from(udtNames).join('|')}` : '';
  return new RegExp(
    `^(?:(?:series|simple|const|input)\\s+)?(?:${BASE_TYPE_NAMES}${udtPart})(?:\\[\\])?\\s+(.+)$`
  );
}

function stripParamType(rawParam: string, udtNames: Set<string>): string {
  let trimmed = rawParam.trim();
  const eqIdx = trimmed.indexOf('=');
  let namePart = eqIdx !== -1 ? trimmed.slice(0, eqIdx).trim() : trimmed;
  const defPart = eqIdx !== -1 ? trimmed.slice(eqIdx + 1).trim() : null;

  namePart = namePart.replace(TYPE_QUALIFIERS, '');
  const udtPart = udtNames.size > 0 ? `|${Array.from(udtNames).join('|')}` : '';
  const typePrefixRe = new RegExp(`^(?:${BASE_TYPE_NAMES}${udtPart})(?:\\[\\])?\\s+([a-zA-Z_][a-zA-Z0-9_]*)$`);
  const m = namePart.match(typePrefixRe);
  if (m) {
    namePart = m[1];
  } else {
    // Handle `TypeName paramName` fallback when multiple space-separated identifiers appear
    const parts = namePart.split(/\s+/);
    if (parts.length >= 2) namePart = parts[parts.length - 1];
  }

  return defPart !== null ? `${namePart} = ${defPart}` : namePart;
}

function compileBlock(
  lines: ParsedLine[],
  startIdx: number,
  endIdx: number,
  ctx: CompileCtx,
  returnLastExpr = false
): string[] {
  const out: string[] = [];
  const push = (rawJs: string, tokens: PlaceholderToken[]) => {
    out.push(unmaskStringsAndComments(rawJs, tokens));
  };

  let i = startIdx;
  const nonEmptyIndices: number[] = [];
  for (let p = startIdx; p < endIdx; p++) {
    if (lines[p].code) nonEmptyIndices.push(p);
  }
  const lastNonEmptyIdx = nonEmptyIndices.length > 0 ? nonEmptyIndices[nonEmptyIndices.length - 1] : -1;

  while (i < endIdx) {
    const ln = lines[i];
    if (!ln.code) {
      if (ln.comment) push(ln.comment.trim(), ln.tokens);
      i++;
      continue;
    }

    const code = ln.code;
    const isLastStmt = returnLastExpr && i === lastNonEmptyIdx;
    const typeStripRe = parseTypeStripRegex(ctx.udtNames);

    // 1. `enum Name` declaration
    const enumMatch = code.match(/^enum\s+([a-zA-Z_][a-zA-Z0-9_]*)$/);
    if (enumMatch) {
      const eName = enumMatch[1];
      const blk = collectIndentedBlock(lines, i, ln.indent);
      const entries: string[] = [];
      for (const bi of blk.bodyIndices) {
        const bLine = lines[bi];
        const fm = bLine.code.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*=\s*(.+))?$/);
        if (fm) {
          const valExpr = fm[2] ? transformExpr(fm[2], ctx) : `"${fm[1]}"`;
          entries.push(`${fm[1]}: ${unmaskStringsAndComments(valExpr, bLine.tokens)}`);
        }
      }
      ctx.declaredInScope.add(eName);
      push(`__line = ${ln.lineNum}; const ${eName} = { ${entries.join(', ')} };${ln.comment}`, ln.tokens);
      i = blk.endIdx;
      continue;
    }

    // 2. `type Name` UDT declaration
    const typeMatch = code.match(/^(?:export\s+)?type\s+([a-zA-Z_][a-zA-Z0-9_]*)$/);
    if (typeMatch) {
      const tName = typeMatch[1];
      ctx.udtNames.add(tName);
      ctx.declaredInScope.add(tName);
      const blk = collectIndentedBlock(lines, i, ln.indent);
      const fields: { name: string; defJs: string }[] = [];
      for (const bi of blk.bodyIndices) {
        const bLine = lines[bi];
        let fc = bLine.code.replace(TYPE_QUALIFIERS, '');
        const tm = fc.match(typeStripRe);
        if (tm) fc = tm[1];
        const fm = fc.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*=\s*(.+))?$/);
        if (fm) {
          const defJs = fm[2] ? unmaskStringsAndComments(transformExpr(fm[2], ctx), bLine.tokens) : 'null';
          fields.push({ name: fm[1], defJs });
        }
      }
      const fieldInits = fields.map(
        (f, idx) =>
          `${f.name}: kw.${f.name} !== undefined ? kw.${f.name} : (pos[${idx}] !== undefined ? pos[${idx}] : (${f.defJs}))`
      );
      push(
        `__line = ${ln.lineNum}; const ${tName} = { new(...__args) { const { pos, kw } = __extractKw(__args); const __obj = { __type: "${tName}", ${fieldInits.join(', ')} }; __obj.copy = () => ({ ...__obj }); return __obj; } };${ln.comment}`,
        ln.tokens
      );
      i = blk.endIdx;
      continue;
    }

    // 3. `export` / `method` / User-Defined Function `fname(params) => body`
    const fnMatch = code.match(
      /^(?:export\s+)?(method\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*=>\s*(.*)$/
    );
    if (fnMatch && !RESERVED_WORDS.has(fnMatch[2])) {
      const isMethod = Boolean(fnMatch[1]);
      const fnName = fnMatch[2];
      const rawParams = splitTopLevelCommas(fnMatch[3]);
      let thisType: string | null = null;
      if (isMethod && rawParams.length > 0) {
        const cleanedFirst = rawParams[0].trim().replace(TYPE_QUALIFIERS, '');
        const firstP = cleanedFirst.split(/\s+/);
        if (firstP.length >= 2) {
          const rawT = firstP[0];
          if (rawT.startsWith('array')) thisType = 'array';
          else if (rawT.startsWith('matrix')) thisType = 'matrix';
          else if (rawT.startsWith('map')) thisType = 'map';
          else thisType = rawT;
        }
      }
      let hasPineThis = false;
      const cleanParams = rawParams.map((p) => {
        const stripped = stripParamType(p, ctx.udtNames);
        const eqIdx = stripped.indexOf('=');
        if (eqIdx === -1) {
          if (stripped === 'this') {
            hasPineThis = true;
            return '__pineThis';
          }
          return stripped;
        }
        const rawPName = stripped.slice(0, eqIdx).trim();
        const pName = rawPName === 'this' ? ((hasPineThis = true), '__pineThis') : rawPName;
        const pDef = transformExpr(stripped.slice(eqIdx + 1).trim(), ctx);
        return `${pName} = ${pDef}`;
      });
      const paramNames = cleanParams.map((p) => p.split('=')[0].trim()).filter(Boolean);

      ctx.userFnNames.add(fnName);
      ctx.declaredInScope.add(fnName);

      const inlineBody = fnMatch[4].trim();
      const fnCtx: CompileCtx = {
        ...ctx,
        declaredInScope: new Set([...ctx.declaredInScope, ...paramNames]),
        inFunctionScope: true,
        hasPineThisParam: hasPineThis || ctx.hasPineThisParam,
      };

      if (inlineBody) {
        const retJs = transformExpr(inlineBody, fnCtx);
        const methodReg = isMethod
          ? ` __regMethod(${thisType ? `"${thisType}"` : 'null'}, "${fnName}", ${fnName});`
          : '';
        push(
          `function ${fnName}(${cleanParams.join(', ')}) { __tick(); return (${retJs}); }${methodReg}${ln.comment}`,
          ln.tokens
        );
        i++;
        continue;
      } else {
        const blk = collectIndentedBlock(lines, i, ln.indent);
        const lastBlockLine = blk.bodyIndices.length > 0 ? blk.bodyIndices[blk.bodyIndices.length - 1] + 1 : i + 1;
        const bodyJs = compileBlock(lines, i + 1, lastBlockLine, fnCtx, true);
        const methodReg = isMethod
          ? ` __regMethod(${thisType ? `"${thisType}"` : 'null'}, "${fnName}", ${fnName});`
          : '';
        push(`function ${fnName}(${cleanParams.join(', ')}) { __tick();`, ln.tokens);
        out.push(...bodyJs);
        out.push(`}${methodReg}`);
        i = blk.endIdx;
        continue;
      }
    }

    // 4. `switch` statement OR `x = switch` expression
    const switchAssignMatch = code.match(
      /^(?:(var|varip|let|const)\s+)?(?:[a-zA-Z0-9_<>\[\].|\s]+\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*(:?=)\s*switch(?:\s+(.+))?$/
    );
    const switchStmtMatch = !switchAssignMatch ? code.match(/^switch(?:\s+(.+))?$/) : null;
    if (switchAssignMatch || switchStmtMatch) {
      const subjRaw = switchAssignMatch ? switchAssignMatch[4] : switchStmtMatch?.[1];
      const subjJs = subjRaw ? transformExpr(subjRaw, ctx) : null;
      const blk = collectIndentedBlock(lines, i, ln.indent);

      // Partition cases at the immediate case indent inside switch block
      const caseGroups: { condRaw: string | null; inlineRhs: string; bodyStart: number; bodyEnd: number; tokens: PlaceholderToken[]; lineNum: number }[] = [];
      let caseIndent = -1;
      for (let b = 0; b < blk.bodyIndices.length; b++) {
        const bi = blk.bodyIndices[b];
        const bLn = lines[bi];
        if (caseIndent === -1) caseIndent = bLn.indent;
        if (bLn.indent === caseIndent && bLn.code.includes('=>')) {
          const arrowIdx = bLn.code.indexOf('=>');
          const lhs = bLn.code.slice(0, arrowIdx).trim();
          const rhs = bLn.code.slice(arrowIdx + 2).trim();
          caseGroups.push({
            condRaw: lhs || null,
            inlineRhs: rhs,
            bodyStart: bi + 1,
            bodyEnd: bi + 1,
            tokens: bLn.tokens,
            lineNum: bLn.lineNum,
          });
        } else if (caseGroups.length > 0) {
          caseGroups[caseGroups.length - 1].bodyEnd = bi + 1;
        }
      }

      const swTmp = `__sw_${ctx.counters.tmp++}`;
      const branches: string[] = [];
      if (subjJs !== null) {
        branches.push(`const ${swTmp} = (${unmaskStringsAndComments(subjJs, ln.tokens)});`);
      }

      caseGroups.forEach((cg, idx) => {
        let condJs = '';
        if (cg.condRaw !== null) {
          if (subjJs !== null) {
            const vals = splitTopLevelCommas(cg.condRaw).map((v) =>
              `${swTmp} === (${unmaskStringsAndComments(transformExpr(v, ctx), cg.tokens)})`
            );
            condJs = vals.join(' || ');
          } else {
            condJs = unmaskStringsAndComments(transformExpr(cg.condRaw, ctx), cg.tokens);
          }
        }
        const prefix = idx === 0 ? `if (${condJs || 'true'})` : cg.condRaw === null ? 'else' : `else if (${condJs})`;
        if (cg.inlineRhs) {
          const rhsJs = unmaskStringsAndComments(transformExpr(cg.inlineRhs, ctx), cg.tokens);
          if (switchAssignMatch || isLastStmt) {
            branches.push(`${prefix} { return (${rhsJs}); }`);
          } else {
            branches.push(`${prefix} { __line = ${cg.lineNum}; ${rhsJs}; }`);
          }
        } else {
          const bodyJs = compileBlock(lines, cg.bodyStart, cg.bodyEnd, ctx, Boolean(switchAssignMatch || isLastStmt));
          branches.push(`${prefix} {\n${bodyJs.join('\n')}\n}`);
        }
      });

      if (switchAssignMatch) {
        const kw = switchAssignMatch[1];
        const vName = switchAssignMatch[2];
        const op = switchAssignMatch[3];
        const isVar = kw === 'var' || kw === 'varip';
        const iife = `(() => { ${branches.join(' ')} return null; })()`;
        if (isVar) {
          ctx.varVars.add(vName);
          ctx.slotVars.add(vName);
          ctx.declaredInScope.add(vName);
          push(`__line = ${ln.lineNum}; let ${vName} = __varGet("${vName}", () => ${iife}); __setSlot("${vName}", ${vName});${ln.comment}`, ln.tokens);
        } else {
          const isReassign = op === ':=' || ctx.declaredInScope.has(vName);
          ctx.declaredInScope.add(vName);
          ctx.slotVars.add(vName);
          const decl = isReassign ? '' : 'let ';
          const varPersist = ctx.varVars.has(vName) ? ` __varSet("${vName}", ${vName});` : '';
          push(`__line = ${ln.lineNum}; ${decl}${vName} = ${iife}; __setSlot("${vName}", ${vName});${varPersist}${ln.comment}`, ln.tokens);
        }
        if (isLastStmt) out.push(`return ${vName};`);
      } else if (isLastStmt) {
        out.push(`return (() => { ${branches.join(' ')} return null; })();`);
      } else {
        out.push(`__line = ${ln.lineNum}; ${branches.join(' ')}`);
      }
      i = blk.endIdx;
      continue;
    }

    // 5. `x = if ...` expression assignment (Pine v5/v6 expression `if`)
    const ifAssignMatch = code.match(
      /^(?:(var|varip|let|const)\s+)?(?:[a-zA-Z0-9_<>\[\].|\s]+\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*(:?=)\s*if\s+(.+)$/
    );
    if (ifAssignMatch && !RESERVED_WORDS.has(ifAssignMatch[2])) {
      const kw = ifAssignMatch[1];
      const vName = ifAssignMatch[2];
      const op = ifAssignMatch[3];
      const condRaw = ifAssignMatch[4].replace(/\{$/, '').trim();
      const condJs = unmaskStringsAndComments(transformExpr(condRaw, ctx), ln.tokens);

      const firstBlk = collectIndentedBlock(lines, i, ln.indent);
      const ifBodyJs = compileBlock(lines, i + 1, firstBlk.endIdx, ctx, true).join('\n');
      const parts: string[] = [`if (${condJs}) {\n${ifBodyJs}\n}`];
      let nextPtr = firstBlk.endIdx;

      while (nextPtr < endIdx) {
        while (nextPtr < endIdx && !lines[nextPtr].code) nextPtr++;
        if (nextPtr >= endIdx) break;
        const nLn = lines[nextPtr];
        if (nLn.indent !== ln.indent) break;
        const elseIfM = nLn.code.match(/^else\s+if\s+(.+?)\s*\{?$/);
        const elseM = nLn.code.match(/^else\s*\{?$/);
        if (elseIfM) {
          const eCond = unmaskStringsAndComments(transformExpr(elseIfM[1], ctx), nLn.tokens);
          const eBlk = collectIndentedBlock(lines, nextPtr, nLn.indent);
          const eBody = compileBlock(lines, nextPtr + 1, eBlk.endIdx, ctx, true).join('\n');
          parts.push(`else if (${eCond}) {\n${eBody}\n}`);
          nextPtr = eBlk.endIdx;
        } else if (elseM) {
          const eBlk = collectIndentedBlock(lines, nextPtr, nLn.indent);
          const eBody = compileBlock(lines, nextPtr + 1, eBlk.endIdx, ctx, true).join('\n');
          parts.push(`else {\n${eBody}\n}`);
          nextPtr = eBlk.endIdx;
          break;
        } else {
          break;
        }
      }

      const iife = `(() => { ${parts.join(' ')} return null; })()`;
      const isVar = kw === 'var' || kw === 'varip';
      if (isVar) {
        ctx.varVars.add(vName);
        ctx.slotVars.add(vName);
        ctx.declaredInScope.add(vName);
        push(`__line = ${ln.lineNum}; let ${vName} = __varGet("${vName}", () => ${iife}); __setSlot("${vName}", ${vName});${ln.comment}`, ln.tokens);
      } else {
        const isReassign = op === ':=' || ctx.declaredInScope.has(vName);
        ctx.declaredInScope.add(vName);
        ctx.slotVars.add(vName);
        const decl = isReassign ? '' : 'let ';
        const varPersist = ctx.varVars.has(vName) ? ` __varSet("${vName}", ${vName});` : '';
        push(`__line = ${ln.lineNum}; ${decl}${vName} = ${iife}; __setSlot("${vName}", ${vName});${varPersist}${ln.comment}`, ln.tokens);
      }
      if (isLastStmt) out.push(`return ${vName};`);
      i = nextPtr;
      continue;
    }

    // 6. Indented / braced control blocks: `if`, `else if`, `else`, `for`, `while`
    const forInTupleMatch = code.match(/^for\s+\[([a-zA-Z_][a-zA-Z0-9_]*)\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\]\s+in\s+(.+?)\s*(\{?)$/);
    if (forInTupleMatch) {
      const idxVar = forInTupleMatch[1];
      const valVar = forInTupleMatch[2];
      const iterJs = transformExpr(forInTupleMatch[3], ctx);
      const hasBrace = Boolean(forInTupleMatch[4]);
      if (hasBrace) {
        push(`for (const [${idxVar}, ${valVar}] of __entries(${iterJs})) { __tick();${ln.comment}`, ln.tokens);
        i++;
      } else {
        const blk = collectIndentedBlock(lines, i, ln.indent);
        const loopCtx: CompileCtx = { ...ctx, declaredInScope: new Set([...ctx.declaredInScope, idxVar, valVar]) };
        push(`for (const [${idxVar}, ${valVar}] of __entries(${iterJs})) { __tick();${ln.comment}`, ln.tokens);
        out.push(...compileBlock(lines, i + 1, blk.endIdx, loopCtx, false));
        out.push('}');
        i = blk.endIdx;
      }
      continue;
    }

    const forInMatch = code.match(/^for\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+in\s+(.+?)\s*(\{?)$/);
    if (forInMatch) {
      const itemVar = forInMatch[1];
      const iterJs = transformExpr(forInMatch[2], ctx);
      const hasBrace = Boolean(forInMatch[3]);
      if (hasBrace) {
        push(`for (const ${itemVar} of __iter(${iterJs})) { __tick();${ln.comment}`, ln.tokens);
        i++;
      } else {
        const blk = collectIndentedBlock(lines, i, ln.indent);
        const loopCtx: CompileCtx = { ...ctx, declaredInScope: new Set([...ctx.declaredInScope, itemVar]) };
        push(`for (const ${itemVar} of __iter(${iterJs})) { __tick();${ln.comment}`, ln.tokens);
        out.push(...compileBlock(lines, i + 1, blk.endIdx, loopCtx, false));
        out.push('}');
        i = blk.endIdx;
      }
      continue;
    }

    const forRangeMatch = code.match(
      /^for\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+?)\s+to\s+(.+?)(?:\s+by\s+(.+?))?\s*(\{?)$/
    );
    if (forRangeMatch) {
      const v = forRangeMatch[1];
      const startJs = transformExpr(forRangeMatch[2], ctx);
      const endJs = transformExpr(forRangeMatch[3], ctx);
      const stepJs = forRangeMatch[4] ? transformExpr(forRangeMatch[4], ctx) : '1';
      const tid = ctx.counters.tmp++;
      const hasBrace = Boolean(forRangeMatch[5]);
      const header = `for (let ${v} = (${startJs}), __end_${tid} = (${endJs}), __stp_${tid} = (${stepJs}); __stp_${tid} >= 0 ? ${v} <= __end_${tid} : ${v} >= __end_${tid}; ${v} += __stp_${tid}) { __tick();`;
      if (hasBrace) {
        push(`${header}${ln.comment}`, ln.tokens);
        i++;
      } else {
        const blk = collectIndentedBlock(lines, i, ln.indent);
        const loopCtx: CompileCtx = { ...ctx, declaredInScope: new Set([...ctx.declaredInScope, v]) };
        push(`${header}${ln.comment}`, ln.tokens);
        out.push(...compileBlock(lines, i + 1, blk.endIdx, loopCtx, false));
        out.push('}');
        i = blk.endIdx;
      }
      continue;
    }

    const ctrlMatch = code.match(/^(if|else\s+if|else|while)\b(.*)$/);
    if (ctrlMatch) {
      const kw = ctrlMatch[1];
      let rest = ctrlMatch[2].trim();
      const hasOpenBrace = rest.endsWith('{');
      if (hasOpenBrace) rest = rest.slice(0, -1).trim();

      const headerCode =
        kw === 'else'
          ? 'else'
          : `${kw} (${transformExpr(rest.replace(/^\((.*)\)$/, '$1'), ctx)})`;

      if (hasOpenBrace) {
        const tick = kw === 'while' ? ' __tick();' : '';
        push(`${headerCode} {${tick}${ln.comment}`, ln.tokens);
        i++;
      } else {
        const blk = collectIndentedBlock(lines, i, ln.indent);
        if (blk.bodyIndices.length > 0) {
          const tick = kw === 'while' ? ' __tick();' : '';
          push(`${headerCode} {${tick}${ln.comment}`, ln.tokens);
          out.push(...compileBlock(lines, i + 1, blk.endIdx, ctx, isLastStmt));
          out.push('}');
          i = blk.endIdx;
        } else {
          push(`${headerCode}${ln.comment}`, ln.tokens);
          i++;
        }
      }
      continue;
    }

    // 7. `var` / `varip` persistent variable declarations
    if (/^(?:var|varip)\s+/.test(code)) {
      let rest = code.replace(/^(?:var|varip)\s+/, '').replace(TYPE_QUALIFIERS, '');
      const tm = rest.match(typeStripRe);
      if (tm) rest = tm[1];
      const vm = rest.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+?);?$/);
      if (vm) {
        const vName = vm[1];
        const rhs = transformExpr(vm[2], ctx, vName);
        ctx.varVars.add(vName);
        ctx.slotVars.add(vName);
        ctx.declaredInScope.add(vName);
        push(
          `__line = ${ln.lineNum}; let ${vName} = __varGet("${vName}", () => (${rhs})); __setSlot("${vName}", ${vName});${ln.comment}`,
          ln.tokens
        );
        if (isLastStmt) out.push(`return ${vName};`);
        i++;
        continue;
      }
    }

    // 8. Tuple destructuring: `[a, _, c] = expr`
    const tupleMatch = code.match(
      /^(?:(?:let|const|var|varip)\s+)?\[([a-zA-Z0-9_,\s]+)\]\s*(:?=)\s*(.+?);?$/
    );
    if (tupleMatch) {
      const rawNames = tupleMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
      const safeTargets: string[] = [];
      const realNames: string[] = [];
      for (const n of rawNames) {
        if (n === '_') {
          safeTargets.push(`__ign_${ctx.counters.ign++}`);
        } else {
          safeTargets.push(n);
          realNames.push(n);
        }
      }
      const rhs = transformExpr(tupleMatch[3], ctx);
      const isReassign = tupleMatch[2] === ':=' || realNames.every((n) => ctx.declaredInScope.has(n));
      if (!isReassign) {
        realNames.forEach((n) => {
          ctx.declaredInScope.add(n);
          ctx.slotVars.add(n);
        });
      } else {
        realNames.forEach((n) => ctx.slotVars.add(n));
      }
      const decls = isReassign
        ? ''
        : safeTargets.map((n) => `let ${n};`).join(' ') + ' ';
      const syncs = realNames
        .map((n) => `__setSlot("${n}", ${n});${ctx.varVars.has(n) ? ` __varSet("${n}", ${n});` : ''}`)
        .join(' ');
      push(
        `__line = ${ln.lineNum}; ${decls}[${safeTargets.join(', ')}] = (${rhs}); ${syncs}${ln.comment}`,
        ln.tokens
      );
      if (isLastStmt) out.push(`return [${realNames.join(', ')}];`);
      i++;
      continue;
    }

    // 9. Object destructuring: `const { a, b } = expr`
    const objDestructMatch = code.match(/^(?:const|let)\s+\{([a-zA-Z0-9_,\s:]+)\}\s*=\s*(.+?);?$/);
    if (objDestructMatch) {
      const names = objDestructMatch[1].split(',').map((s) => s.trim().split(':').pop()!.trim()).filter(Boolean);
      const rhs = transformExpr(objDestructMatch[2], ctx);
      names.forEach((n) => {
        ctx.declaredInScope.add(n);
        ctx.slotVars.add(n);
      });
      const syncs = names.map((n) => `__setSlot("${n}", ${n});`).join(' ');
      push(`__line = ${ln.lineNum}; let {${objDestructMatch[1]}} = (${rhs}); ${syncs}${ln.comment}`, ln.tokens);
      i++;
      continue;
    }

    // 10. Property / Array Element Assignments: `obj.field := val`, `obj.field = val`, `arr[0] := val`
    const propAssignMatch = code.match(/^([a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*|\[[^\]]+\])+)\s*(:=|\+=|-=|\*=|\/=|%=|=)\s*(.+?);?$/);
    if (propAssignMatch) {
      const rawTarget = ctx.hasPineThisParam ? rewritePineThis(propAssignMatch[1]) : propAssignMatch[1];
      const target = transformSubscripts(rawTarget);
      const op = propAssignMatch[2] === ':=' ? '=' : propAssignMatch[2];
      const rhs = transformExpr(propAssignMatch[3], ctx);
      push(`__line = ${ln.lineNum}; ${target} ${op} (${rhs});${ln.comment}`, ln.tokens);
      if (isLastStmt) out.push(`return ${target};`);
      i++;
      continue;
    }

    // 11. Standard variable assignment or compound assignment (`+=`, `-=`, `*=`, `/=`, `%=`, `:=`, `=`)
    let assignCandidate = code.replace(/^(?:let|const)\s+/, '').replace(TYPE_QUALIFIERS, '');
    const strippedTyped = assignCandidate.match(typeStripRe);
    if (strippedTyped) assignCandidate = strippedTyped[1];

    const assignMatch = assignCandidate.match(
      /^([a-zA-Z_][a-zA-Z0-9_]*)\s*(:=|\+=|-=|\*=|\/=|%=|=)\s*(.+?);?$/
    );
    if (assignMatch && !RESERVED_WORDS.has(assignMatch[1])) {
      const vName = assignMatch[1];
      const rawOp = assignMatch[2];
      const rhs = transformExpr(assignMatch[3], ctx, vName);

      const isCompound = ['+=', '-=', '*=', '/=', '%='].includes(rawOp);
      const isExplicitDecl = code.startsWith('let ') || code.startsWith('const ');
      const isReassign = rawOp === ':=' || isCompound || (!isExplicitDecl && ctx.declaredInScope.has(vName));
      ctx.declaredInScope.add(vName);
      ctx.slotVars.add(vName);
      const prefix = isReassign ? '' : 'let ';
      const jsOp = rawOp === ':=' ? '=' : rawOp;
      const varPersist = ctx.varVars.has(vName) ? ` __varSet("${vName}", ${vName});` : '';
      push(
        `__line = ${ln.lineNum}; ${prefix}${vName} ${jsOp} (${rhs}); __setSlot("${vName}", ${vName});${varPersist}${ln.comment}`,
        ln.tokens
      );
      if (isLastStmt) out.push(`return ${vName};`);
      i++;
      continue;
    }

    // 12. Generic statement or implicit return expression
    const transformed = transformExpr(code, ctx);
    const isBlockBoundary =
      transformed === '}' || transformed.endsWith('{') || transformed.startsWith('}');
    if (isLastStmt && !isBlockBoundary && !/^return\b/.test(transformed)) {
      push(`__line = ${ln.lineNum}; return (${transformed.replace(/;$/, '')});${ln.comment}`, ln.tokens);
    } else {
      const lineAssign = isBlockBoundary ? '' : `__line = ${ln.lineNum}; `;
      push(`${lineAssign}${transformed}${ln.comment}`, ln.tokens);
    }
    i++;
  }

  return out;
}

const TRANSPILE_CACHE_LIMIT = 64;
const transpileCache = new Map<string, TranspileResult>();

export function transpileScript(source: string): TranspileResult {
  const cached = transpileCache.get(source);
  if (cached) {
    // Refresh LRU order
    transpileCache.delete(source);
    transpileCache.set(source, cached);
    return cached;
  }

  const rawLines = source.replace(/\r\n/g, '\n').split('\n');

  let version = 6;
  for (let i = 0; i < Math.min(20, rawLines.length); i++) {
    const vm = rawLines[i].trim().match(/^\/\/@version=(\d+)$/);
    if (vm) {
      version = Number(vm[1]) || 6;
      break;
    }
  }

  // Security check line-by-line (preserve accurate error line)
  for (let i = 0; i < rawLines.length; i++) {
    const { masked } = maskStringsAndComments(rawLines[i]);
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.re.test(masked)) {
        const failRes: TranspileResult = {
          ok: false,
          version,
          jsBody: '',
          slotVars: [],
          varVars: [],
          errorLine: i + 1,
          errorMessage: rule.reason,
        };
        if (transpileCache.size >= TRANSPILE_CACHE_LIMIT) {
          const oldest = transpileCache.keys().next().value;
          if (oldest !== undefined) transpileCache.delete(oldest);
        }
        transpileCache.set(source, failRes);
        return failRes;
      }
    }
  }

  const balancedLines = joinBalancedMultilines(rawLines);
  const parsedLines = parseLines(balancedLines);

  const ctx: CompileCtx = {
    counters: { ta: 0, plot: 0, call: 0, ign: 0, tmp: 0 },
    declaredInScope: new Set<string>(BUILTIN_SERIES),
    slotVars: new Set<string>(BUILTIN_SERIES),
    varVars: new Set<string>(),
    udtNames: new Set<string>(),
    userFnNames: new Set<string>(),
    inFunctionScope: false,
  };

  const compiledLines = compileBlock(parsedLines, 0, parsedLines.length, ctx, false);

  const okRes: TranspileResult = {
    ok: true,
    version,
    jsBody: compiledLines.join('\n'),
    slotVars: Array.from(ctx.slotVars),
    varVars: Array.from(ctx.varVars),
  };
  if (transpileCache.size >= TRANSPILE_CACHE_LIMIT) {
    const oldest = transpileCache.keys().next().value;
    if (oldest !== undefined) transpileCache.delete(oldest);
  }
  transpileCache.set(source, okRes);
  return okRes;
}
