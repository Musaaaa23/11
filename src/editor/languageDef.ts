export type DocCategory =
  | 'ta'
  | 'inputs'
  | 'plotting'
  | 'drawings'
  | 'strategy'
  | 'market'
  | 'utils';

export interface ScriptCommandDoc {
  id: string;
  label: string;
  insertText: string;
  category: DocCategory;
  signature: string;
  descAr: string;
  descEn: string;
  example: string;
}

export const SCRIPT_KEYWORDS = new Set([
  'indicator',
  'strategy',
  'study',
  'var',
  'varip',
  'let',
  'const',
  'type',
  'enum',
  'method',
  'export',
  'import',
  'series',
  'simple',
  'int',
  'float',
  'bool',
  'string',
  'color',
  'if',
  'else',
  'switch',
  'for',
  'to',
  'by',
  'in',
  'while',
  'break',
  'continue',
  'return',
  'and',
  'or',
  'not',
  'true',
  'false',
  'null',
  'na',
]);

export const SCRIPT_BUILTINS = new Set([
  'open',
  'high',
  'low',
  'close',
  'volume',
  'time',
  'time_close',
  'last_bar_time',
  'timenow',
  'hl2',
  'hlc3',
  'ohlc4',
  'hlcc4',
  'bar_index',
  'last_bar_index',
  'hour',
  'minute',
  'second',
  'dayofmonth',
  'dayofweek',
  'month',
  'year',
  'barstate',
  'syminfo',
  'timeframe',
  'session',
]);

export const SCRIPT_NAMESPACES = new Set([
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
  'order',
  'position',
  'strategy',
  'log',
  'request',
  'runtime',
  'location',
  'shape',
  'extend',
  'display',
  'format',
  'scale',
  'size',
  'text',
  'xloc',
  'yloc',
  'plot',
  'hline',
  'plotshape',
  'plotchar',
  'plotcandle',
  'plotbar',
  'fill',
  'bgcolor',
  'barcolor',
  'alert',
  'alertcondition',
  'fixnan',
  'nz',
  'na',
  'timestamp',
]);

export const COMMAND_DOCS: ScriptCommandDoc[] = [
  // Market & Structure
  {
    id: 'indicator',
    label: 'indicator()',
    insertText: 'indicator("My Script", overlay=true)',
    category: 'market',
    signature: 'indicator(title, shorttitle?, overlay?)',
    descAr: 'تعريف اسم المؤشر وتحديد ما إذا كان يُرسم فوق الشموع (overlay=true) أو في نافذة مستقلة (false).',
    descEn: 'Declares script title and whether it renders over price candles (true) or in a sub-pane (false).',
    example: 'indicator("EMA Sniper", overlay=true)',
  },
  {
    id: 'strategy',
    label: 'strategy()',
    insertText: 'strategy("My Strategy", overlay=true, initial_capital=10000, commission=0.05)',
    category: 'strategy',
    signature: 'strategy(title, overlay?, initial_capital?, commission?, default_qty_value?)',
    descAr: 'تحويل السكربت إلى استراتيجية تداول كاملة مع حساب رأس المال والعمولة وتقرير الأداء.',
    descEn: 'Enables the full backtesting engine with capital, commission, and performance metrics.',
    example: 'strategy("Trend Follow", overlay=true, initial_capital=10000)',
  },
  {
    id: 'history-idx',
    label: 'close[n] / high[n] / low[n]',
    insertText: 'close[1]',
    category: 'market',
    signature: 'series[barsBack]',
    descAr: 'الوصول لقيم الشموع السابقة (0 = الحالية، 1 = السابقة، 2 = قبل شمعتين). يعمل مع أي متغير.',
    descEn: 'Historical reverse bar indexing (0 = current, 1 = previous bar, 2 = 2 bars ago). Works on any variable.',
    example: 'if (low[0] > high[2]) { ... }',
  },
  {
    id: 'var-persist',
    label: 'var',
    insertText: 'var counter = 0',
    category: 'market',
    signature: 'var name = initialValue',
    descAr: 'متغير يحفظ قيمته عبر جميع الشموع دون إعادة ضبط مع كل شمعة جديدة (يُحدّث بـ := أو =).',
    descEn: 'Persistent variable across bars; initialized once on bar 0 and retained across subsequent bars.',
    example: 'var lastHigh = high\nif (high > lastHigh) { lastHigh := high }',
  },
  // Inputs
  {
    id: 'input-int',
    label: 'input.int()',
    insertText: 'len = input.int(14, title="Length", minval=1, maxval=200)',
    category: 'inputs',
    signature: 'input.int(defval, title?, minval?, maxval?, step?)',
    descAr: 'إضافة مدخل رقم صحيح يظهر تلقائياً في لوحة الإعدادات التفاعلية لتعديل المؤشر مباشرة.',
    descEn: 'Adds an integer parameter slider/input to the live Settings UI tab.',
    example: 'fastLen = input.int(9, title="Fast EMA", minval=2, maxval=100)',
  },
  {
    id: 'input-float',
    label: 'input.float()',
    insertText: 'mult = input.float(2.0, title="Multiplier", minval=0.1, maxval=10, step=0.1)',
    category: 'inputs',
    signature: 'input.float(defval, title?, minval?, maxval?, step?)',
    descAr: 'إضافة مدخل رقم عشري يظهر في لوحة المدخلات.',
    descEn: 'Adds a floating-point parameter input to the live Settings UI tab.',
    example: 'factor = input.float(3.0, title="Factor", step=0.5)',
  },
  {
    id: 'input-bool',
    label: 'input.bool()',
    insertText: 'showBoxes = input.bool(true, title="Show Zones")',
    category: 'inputs',
    signature: 'input.bool(defval, title?)',
    descAr: 'إضافة مفتاح تشغيل/إيقاف (Toggle) لتفعيل أو إخفاء أجزاء من المؤشر من الواجهة.',
    descEn: 'Adds a boolean toggle switch to the live Settings UI tab.',
    example: 'showFVG = input.bool(true, title="Show Fair Value Gaps")',
  },
  {
    id: 'input-source',
    label: 'input.source()',
    insertText: 'src = input.source("close", title="Source")',
    category: 'inputs',
    signature: 'input.source(defval, title?)',
    descAr: 'اختيار مصدر السعر (close, open, high, low, hl2, hlc3, ohlc4) من الواجهة.',
    descEn: 'Selects price source (close, open, high, low, hl2, hlc3, ohlc4) from the Inputs panel.',
    example: 'src = input.source("hlc3", title="Source")',
  },
  // Technical Analysis
  {
    id: 'ta-ema',
    label: 'ta.ema()',
    insertText: 'ta.ema(close, 20)',
    category: 'ta',
    signature: 'ta.ema(source, length)',
    descAr: 'المتوسط المتحرك الأسي (EMA).',
    descEn: 'Exponential Moving Average.',
    example: 'fast = ta.ema(close, 9)',
  },
  {
    id: 'ta-sma',
    label: 'ta.sma()',
    insertText: 'ta.sma(close, 50)',
    category: 'ta',
    signature: 'ta.sma(source, length)',
    descAr: 'المتوسط المتحرك البسيط (SMA).',
    descEn: 'Simple Moving Average.',
    example: 'ma = ta.sma(close, 50)',
  },
  {
    id: 'ta-rsi',
    label: 'ta.rsi()',
    insertText: 'ta.rsi(close, 14)',
    category: 'ta',
    signature: 'ta.rsi(source, length)',
    descAr: 'مؤشر القوة النسبية RSI بدقة Wilder RMA.',
    descEn: 'Relative Strength Index using Wilder smoothing.',
    example: 'r = ta.rsi(close, 14)',
  },
  {
    id: 'ta-macd',
    label: 'ta.macd()',
    insertText: '[macdLine, sigLine, hist] = ta.macd(close, 12, 26, 9)',
    category: 'ta',
    signature: 'ta.macd(source, fastlen, slowlen, siglen)',
    descAr: 'إرجاع خط الماكد والإشارة والهيستوجرام بثلاث قيم متزامنة.',
    descEn: 'Returns [macdLine, signalLine, histogram].',
    example: '[m, s, h] = ta.macd(close, 12, 26, 9)',
  },
  {
    id: 'ta-bb',
    label: 'ta.bb()',
    insertText: '[mid, upper, lower] = ta.bb(close, 20, 2)',
    category: 'ta',
    signature: 'ta.bb(source, length, mult)',
    descAr: 'إرجاع خطوط بولينجر باندز [الأوسط، العلوي، السفلي].',
    descEn: 'Returns Bollinger Bands [middle, upper, lower].',
    example: '[m, u, l] = ta.bb(close, 20, 2.0)',
  },
  {
    id: 'ta-supertrend',
    label: 'ta.supertrend()',
    insertText: '[st, dir] = ta.supertrend(3, 10)',
    category: 'ta',
    signature: 'ta.supertrend(factor, atrPeriod)',
    descAr: 'مؤشر سوبرترند: يُرجع القيمة والاتجاه (1 صاعد، -1 هابط).',
    descEn: 'Returns [supertrendValue, direction] (1 = bullish, -1 = bearish).',
    example: '[st, dir] = ta.supertrend(3.0, 10)',
  },
  {
    id: 'ta-pivothigh',
    label: 'ta.pivothigh()',
    insertText: 'ta.pivothigh(high, 5, 5)',
    category: 'ta',
    signature: 'ta.pivothigh(source?, leftbars, rightbars)',
    descAr: 'كشف القمم الهيكلية المؤكدة (Pivot High) لرسم خطوط السيولة والقمم.',
    descEn: 'Detects confirmed swing pivot highs after rightbars.',
    example: 'ph = ta.pivothigh(high, 5, 5)',
  },
  {
    id: 'ta-pivotlow',
    label: 'ta.pivotlow()',
    insertText: 'ta.pivotlow(low, 5, 5)',
    category: 'ta',
    signature: 'ta.pivotlow(source?, leftbars, rightbars)',
    descAr: 'كشف القيعان الهيكلية المؤكدة (Pivot Low).',
    descEn: 'Detects confirmed swing pivot lows after rightbars.',
    example: 'pl = ta.pivotlow(low, 5, 5)',
  },
  {
    id: 'ta-atr',
    label: 'ta.atr()',
    insertText: 'ta.atr(14)',
    category: 'ta',
    signature: 'ta.atr(length)',
    descAr: 'متوسط المدى الحقيقي لقياس التذبذب وحساب وقف الخسارة.',
    descEn: 'Average True Range volatility measure.',
    example: 'a = ta.atr(14)',
  },
  {
    id: 'ta-crossover',
    label: 'ta.crossover()',
    insertText: 'ta.crossover(fast, slow)',
    category: 'ta',
    signature: 'ta.crossover(a, b)',
    descAr: 'يتحقق فقط عند تقاطع السلسلة الأولى للأعلى فوق الثانية.',
    descEn: 'True when series A crosses above series B.',
    example: 'buy = ta.crossover(fast, slow)',
  },
  {
    id: 'ta-crossunder',
    label: 'ta.crossunder()',
    insertText: 'ta.crossunder(fast, slow)',
    category: 'ta',
    signature: 'ta.crossunder(a, b)',
    descAr: 'يتحقق فقط عند كسر السلسلة الأولى للأسفل تحت الثانية.',
    descEn: 'True when series A crosses below series B.',
    example: 'sell = ta.crossunder(fast, slow)',
  },
  {
    id: 'ta-highest',
    label: 'ta.highest() / ta.lowest()',
    insertText: 'ta.highest(high, 20)',
    category: 'ta',
    signature: 'ta.highest(source, length)',
    descAr: 'أعلى أو أدنى قيمة خلال آخر N شمعة.',
    descEn: 'Highest or lowest value over the last N bars.',
    example: 'res = ta.highest(high, 20)',
  },
  // Plotting
  {
    id: 'plot',
    label: 'plot()',
    insertText: 'plot(close, title="Line", color=color.aqua, linewidth=2)',
    category: 'plotting',
    signature: 'plot(series, title?, color?, linewidth?, style?)',
    descAr: 'رسم خط، أعمدة، هيستوجرام، مساحي أو نقاط على الشارت.',
    descEn: 'Plots line, histogram, columns, circles, area, or stepline.',
    example: 'p1 = plot(ema20, color=color.aqua, linewidth=2)',
  },
  {
    id: 'fill',
    label: 'fill()',
    insertText: 'fill(p1, p2, color=color.new(color.blue, 85))',
    category: 'plotting',
    signature: 'fill(plot1, plot2, color?)',
    descAr: 'تظليل المساحة بين خطي plot1 و plot2 بلون شفاف أنيق.',
    descEn: 'Shades the region between two plot() references.',
    example: 'fill(pU, pL, color=color.new(color.aqua, 88))',
  },
  {
    id: 'plotshape',
    label: 'plotshape()',
    insertText: 'plotshape(cond, title="Signal", text="BUY", shape=shape.triangleup, location=location.belowbar, color=color.green)',
    category: 'plotting',
    signature: 'plotshape(series, title?, text?, shape?, location?, color?)',
    descAr: 'رسم إشارات وأيقونات فوق أو تحت الشموع (triangleup, arrowup, diamond, circle).',
    descEn: 'Plots geometric markers and text signals above/below candles.',
    example: 'plotshape(buy, text="BUY", location=location.belowbar, color=color.green)',
  },
  {
    id: 'bgcolor',
    label: 'bgcolor() / barcolor()',
    insertText: 'bgcolor(color.new(color.green, 88))',
    category: 'plotting',
    signature: 'bgcolor(color) / barcolor(color)',
    descAr: 'تلوين خلفية الشمعة أو تلوين جسم الشمعة نفسها بناءً على شروط برمجية.',
    descEn: 'Shades chart background bars or overrides candle body colors.',
    example: 'barcolor(close > ema ? color.green : color.red)',
  },
  // Geometric Drawings
  {
    id: 'box-new',
    label: 'box.new()',
    insertText: 'box.new(left=bar_index - 2, top=low[0], right=bar_index + 8, bottom=high[2], bgcolor=color.new(color.green, 82), border_color=color.green, text="FVG")',
    category: 'drawings',
    signature: 'box.new(left, top, right, bottom, bgcolor?, border_color?, extend?, text?)',
    descAr: 'رسم مستطيلات ديناميكية لمناطق الفجوات السعرية FVG ومناطق الطلب والعرض Order Blocks.',
    descEn: 'Draws dynamic price boxes for Fair Value Gaps, Order Blocks, and zones.',
    example: 'box.new(left=bar_index-2, top=high, right=bar_index+6, bottom=low, bgcolor=color.new(color.aqua, 82))',
  },
  {
    id: 'line-new',
    label: 'line.new()',
    insertText: 'line.new(x1=bar_index - 10, y1=high[10], x2=bar_index, y2=high[10], color=color.red, style=line.style_dashed, extend=extend.right)',
    category: 'drawings',
    signature: 'line.new(x1, y1, x2, y2, color?, width?, style?, extend?)',
    descAr: 'رسم خطوط اتجاه أو مستويات سيولة ممتدة بين نقطتين مع دعم line.set_*.',
    descEn: 'Draws trendlines or liquidity levels with extend and style support.',
    example: 'line.new(x1=bar_index-5, y1=ph, x2=bar_index+10, y2=ph, color=color.red)',
  },
  {
    id: 'label-new',
    label: 'label.new()',
    insertText: 'label.new(x=bar_index, y=high, text="BOS", color=color.blue, textcolor=color.white, style=label.style_label_down)',
    category: 'drawings',
    signature: 'label.new(x, y, text, color?, textcolor?, style?, size?)',
    descAr: 'رسم بطاقات نصوص على أي شمعة وسعر محدد.',
    descEn: 'Draws anchored text callout labels at exact bar index and price.',
    example: 'label.new(x=bar_index, y=low, text="CHoCH", style=label.style_label_up)',
  },
  // Strategy Engine
  {
    id: 'strategy-entry',
    label: 'strategy.entry()',
    insertText: 'strategy.entry("Long", strategy.long)',
    category: 'strategy',
    signature: 'strategy.entry(id, direction, qty?, comment?)',
    descAr: 'فتح صفقة شراء (strategy.long) أو بيع (strategy.short) في محرك اختبار الاستراتيجيات.',
    descEn: 'Opens or reverses a backtest position (strategy.long or strategy.short).',
    example: 'if (ta.crossover(fast, slow)) { strategy.entry("Long", strategy.long) }',
  },
  {
    id: 'strategy-exit',
    label: 'strategy.exit()',
    insertText: 'strategy.exit("Exit", "Long", stop=low[1], limit=close * 1.02)',
    category: 'strategy',
    signature: 'strategy.exit(id, from_entry, stop?, limit?, profit?, loss?)',
    descAr: 'تحديد وقف الخسارة وجني الأرباح للصفقة المفتوحة.',
    descEn: 'Sets stop-loss and take-profit exit triggers for an open position.',
    example: 'strategy.exit("TP/SL", "Long", stop=slPrice, limit=tpPrice)',
  },
  {
    id: 'strategy-close',
    label: 'strategy.close()',
    insertText: 'strategy.close("Long")',
    category: 'strategy',
    signature: 'strategy.close(id?, comment?)',
    descAr: 'إغلاق صفقة محددة بسعر الإغلاق الحالي.',
    descEn: 'Closes the matching open position at current bar close.',
    example: 'if (exitCond) { strategy.close("Long") }',
  },
  // Pine v6 Structures, Types, Collections, Tables & Polylines
  {
    id: 'udt-type',
    label: 'type / method (UDT)',
    insertText: 'type Zone\n    float top\n    float bot\n    bool active = true',
    category: 'utils',
    signature: 'type TypeName\n    fieldType fieldName = defaultVal',
    descAr: 'تعريف نوع بيانات مخصص (User-Defined Type) في Pine v6 مع دعم method و .new() و .copy().',
    descEn: 'Defines a Pine v6 User-Defined Type (struct) supporting .new(), .copy(), and custom method definitions.',
    example: 'type Zone\n    float top\n    float bottom\nz = Zone.new(high, low)',
  },
  {
    id: 'v6-enum',
    label: 'enum (Pine v6)',
    insertText: 'enum SignalMode\n    scalp = "Scalp"\n    swing = "Swing"',
    category: 'utils',
    signature: 'enum EnumName\n    member = value',
    descAr: 'تعريف تعداد ثابت (enum) في Pine Script v6.',
    descEn: 'Declares a strongly named enum type in Pine Script v6.',
    example: 'enum Regime\n    bull = "BULL"\n    bear = "BEAR"',
  },
  {
    id: 'v6-switch',
    label: 'switch',
    insertText: 'labelTxt = switch\n    close > open => "Bull"\n    => "Bear"',
    category: 'utils',
    signature: 'switch expr?\n    case => result',
    descAr: 'جملة switch الشرطية والتعبيرية لاختيار القيم أو تنفيذ فروع متعددة بوضوح.',
    descEn: 'Pine v6 switch statement or expression for clean multi-branch matching.',
    example: 'col = switch\n    rsi > 70 => color.red\n    rsi < 30 => color.green\n    => color.gray',
  },
  {
    id: 'table-new',
    label: 'table.new() / table.cell()',
    insertText: 'var table tbl = table.new(position.top_right, 2, 2, bgcolor=#0F172AE6)\nif barstate.islast\n    table.cell(tbl, 0, 0, "Trend", text_color=color.white)',
    category: 'drawings',
    signature: 'table.new(position, columns, rows, bgcolor?, border_color?, border_width?, frame_color?, frame_width?)',
    descAr: 'إنشاء لوحات وجداول بيانات احترافية في أي ركن من أركان الشارت (top_right, bottom_left...).',
    descEn: 'Creates HUD tables anchored at any corner/edge (position.top_right, bottom_left, etc.).',
    example: 'var table t = table.new(position.top_right, 2, 2)\ntable.cell(t, 0, 0, "RSI", text_color=color.white)',
  },
  {
    id: 'polyline-new',
    label: 'polyline.new()',
    insertText: 'polyline.new(pts, curved=true, closed=false, line_color=color.aqua, line_width=2)',
    category: 'drawings',
    signature: 'polyline.new(points, curved?, closed?, line_style?, line_color?, fill_color?, line_width?)',
    descAr: 'رسم مسارات ومنحنيات متصلة من مصفوفة chart.point مع دعم المنحنيات السلسة والتظليل المغلق.',
    descEn: 'Draws straight or curved multi-vertex paths and filled polygons from chart.point arrays.',
    example: 'polyline.new(pts, curved=true, line_color=#38BDF8, line_width=2)',
  },
  {
    id: 'plotcandle',
    label: 'plotcandle()',
    insertText: 'plotcandle(open, high, low, close, title="Custom Candles", color=close >= open ? color.green : color.red)',
    category: 'plotting',
    signature: 'plotcandle(open, high, low, close, title?, color?, wickcolor?, bordercolor?)',
    descAr: 'رسم شموع يابانية مخصصة (مثل Heikin-Ashi أو شموع التصفية) فوق الشارت أو في نافذة مستقلة.',
    descEn: 'Plots custom OHLC candlesticks on overlay or separate pane.',
    example: 'plotcandle(haOpen, haHigh, haLow, haClose, title="HA", color=col)',
  },
  {
    id: 'array-new',
    label: 'array.new<float>()',
    insertText: 'var array<float> vals = array.new<float>()',
    category: 'utils',
    signature: 'array.new<type>(size?, initial_value?)',
    descAr: 'إنشاء مصفوفات ديناميكية كاملة مع دعم الفهرسة السالبة (-1) ودوال الإحصاء والفرز والبحث.',
    descEn: 'Creates typed dynamic arrays supporting negative indices (-1), sorting, stats, and binary search.',
    example: 'var arr = array.new<float>()\narr.push(close)\nlast = arr.get(-1)',
  },
  {
    id: 'map-new',
    label: 'map.new<K, V>()',
    insertText: 'var map<string, float> levels = map.new<string, float>()',
    category: 'utils',
    signature: 'map.new<keyType, valType>()',
    descAr: 'قاموس المفتاح-القيمة (Key-Value Map) في Pine v6 للتخزين السريع بالاسم أو الفئة.',
    descEn: 'Pine v6 Key-Value dictionary with put/get/keys/values/contains.',
    example: 'm = map.new<string, float>()\nm.put("pivot", high)',
  },
  {
    id: 'matrix-new',
    label: 'matrix.new<float>()',
    insertText: 'm = matrix.new<float>(2, 2, 0.0)',
    category: 'utils',
    signature: 'matrix.new<type>(rows, columns, initial_value?)',
    descAr: 'إنشاء مصفوفات ثنائية الأبعاد (Matrix) مع دعم النقل (transpose) والضرب والإحصاء.',
    descEn: '2D numeric/typed matrices with transpose, mult, row/col operations, and statistics.',
    example: 'mat = matrix.new<float>(2, 2, 1.0)\nmat.set(0, 1, close)',
  },
  {
    id: 'color-new',
    label: 'color.new()',
    insertText: 'color.new(color.green, 80)',
    category: 'utils',
    signature: 'color.new(baseColor, transparency)',
    descAr: 'ضبط شفافية أي لون (0 = معتم بالكامل، 100 = شفاف بالكامل) مع دعم ألوان #RRGGBBAA.',
    descEn: 'Applies transparency (0 opaque .. 100 invisible) to a color; supports #RRGGBBAA.',
    example: 'color.new(#2962FF, 82)',
  },
  {
    id: 'log-info',
    label: 'log.info()',
    insertText: 'log.info("Price:", close)',
    category: 'utils',
    signature: 'log.info(...args)',
    descAr: 'طباعة قيم ورسائل تشخيصية في وحدة التحكم السفلية (Console).',
    descEn: 'Logs diagnostic values to the IDE Console tab.',
    example: 'if barstate.islast\n    log.info("Close=", close)',
  },
];

export interface AutocompleteItem {
  label: string;
  insertText: string;
  detail: string;
  kind: 'fn' | 'kw' | 'var' | 'const';
}

export const AUTOCOMPLETE_ITEMS: AutocompleteItem[] = [
  ...COMMAND_DOCS.map((d) => ({
    label: d.label.replace(/\(\)$/, ''),
    insertText: d.insertText,
    detail: d.signature,
    kind: 'fn' as const,
  })),
  { label: 'ta.hma', insertText: 'ta.hma(close, 16)', detail: 'Hull Moving Average', kind: 'fn' },
  { label: 'ta.vwma', insertText: 'ta.vwma(close, 20)', detail: 'Volume Weighted MA', kind: 'fn' },
  { label: 'ta.swma', insertText: 'ta.swma(close)', detail: 'Symmetrically Weighted MA', kind: 'fn' },
  { label: 'ta.alma', insertText: 'ta.alma(close, 9, 0.85, 6)', detail: 'Arnaud Legoux Moving Average', kind: 'fn' },
  { label: 'ta.vwap', insertText: 'ta.vwap(hlc3)', detail: 'Session VWAP', kind: 'fn' },
  { label: 'ta.kc', insertText: '[mid, u, l] = ta.kc(close, 20, 1.5)', detail: 'Keltner Channels', kind: 'fn' },
  { label: 'ta.dmi', insertText: '[diPlus, diMinus, adx] = ta.dmi(14, 14)', detail: 'Directional Movement & ADX', kind: 'fn' },
  { label: 'ta.sar', insertText: 'ta.sar(0.02, 0.02, 0.2)', detail: 'Parabolic SAR', kind: 'fn' },
  { label: 'ta.mfi', insertText: 'ta.mfi(hlc3, 14)', detail: 'Money Flow Index', kind: 'fn' },
  { label: 'ta.obv', insertText: 'ta.obv', detail: 'On Balance Volume', kind: 'var' },
  { label: 'ta.tsi', insertText: 'ta.tsi(close, 13, 25)', detail: 'True Strength Index', kind: 'fn' },
  { label: 'ta.wpr', insertText: 'ta.wpr(14)', detail: 'Williams %R', kind: 'fn' },
  { label: 'ta.cmo', insertText: 'ta.cmo(close, 14)', detail: 'Chande Momentum Oscillator', kind: 'fn' },
  { label: 'ta.cci', insertText: 'ta.cci(hlc3, 20)', detail: 'Commodity Channel Index', kind: 'fn' },
  { label: 'ta.stoch', insertText: 'ta.stoch(close, high, low, 14)', detail: 'Stochastic %K', kind: 'fn' },
  { label: 'ta.linreg', insertText: 'ta.linreg(close, 14, 0)', detail: 'Linear Regression', kind: 'fn' },
  { label: 'ta.barssince', insertText: 'ta.barssince(cond)', detail: 'Bars since condition was true', kind: 'fn' },
  { label: 'ta.valuewhen', insertText: 'ta.valuewhen(cond, high, 0)', detail: 'Source value at last condition', kind: 'fn' },
  { label: 'ta.rising', insertText: 'ta.rising(close, 3)', detail: 'True if rising for N bars', kind: 'fn' },
  { label: 'ta.falling', insertText: 'ta.falling(close, 3)', detail: 'True if falling for N bars', kind: 'fn' },
  { label: 'ta.fixnan', insertText: 'ta.fixnan(series)', detail: 'Forward-fills na gaps', kind: 'fn' },
  { label: 'na', insertText: 'na(val)', detail: 'Checks if value is na/null', kind: 'fn' },
  { label: 'nz', insertText: 'nz(val, 0)', detail: 'Replaces na with fallback', kind: 'fn' },
  { label: 'chart.point.now', insertText: 'chart.point.now(close)', detail: 'Chart point at current bar', kind: 'fn' },
  { label: 'request.security', insertText: 'request.security(syminfo.tickerid, "240", ta.ema(close, 20))', detail: 'Higher timeframe / symbol request', kind: 'fn' },
  { label: 'input.timeframe', insertText: 'tf = input.timeframe("60", title="Timeframe")', detail: 'Timeframe selector input', kind: 'fn' },
  { label: 'hline', insertText: 'hline(50, title="Mid", color=color.gray, linestyle=hline.style_dashed)', detail: 'Horizontal level', kind: 'fn' },
  { label: 'plotchar', insertText: 'plotchar(cond, char="★", location=location.abovebar, color=color.yellow)', detail: 'Character signal', kind: 'fn' },
  { label: 'position.top_right', insertText: 'position.top_right', detail: 'Table top-right anchor', kind: 'const' },
  { label: 'position.bottom_right', insertText: 'position.bottom_right', detail: 'Table bottom-right anchor', kind: 'const' },
  { label: 'color.blue', insertText: 'color.blue', detail: '#2962FF', kind: 'const' },
  { label: 'color.green', insertText: 'color.green', detail: '#089981', kind: 'const' },
  { label: 'color.red', insertText: 'color.red', detail: '#F23645', kind: 'const' },
  { label: 'color.aqua', insertText: 'color.aqua', detail: '#38BDF8', kind: 'const' },
  { label: 'color.orange', insertText: 'color.orange', detail: '#F59E0B', kind: 'const' },
  { label: 'color.purple', insertText: 'color.purple', detail: '#A855F7', kind: 'const' },
  { label: 'color.yellow', insertText: 'color.yellow', detail: '#EAB308', kind: 'const' },
  { label: 'bar_index', insertText: 'bar_index', detail: 'Current candle index (0..N)', kind: 'var' },
  { label: 'barstate.islast', insertText: 'barstate.islast', detail: 'True on latest candle', kind: 'var' },
  { label: 'barstate.isfirst', insertText: 'barstate.isfirst', detail: 'True on first candle', kind: 'var' },
  { label: 'syminfo.ticker', insertText: 'syminfo.ticker', detail: 'Current chart symbol', kind: 'var' },
  { label: 'strategy.long', insertText: 'strategy.long', detail: 'Long entry direction', kind: 'const' },
  { label: 'strategy.short', insertText: 'strategy.short', detail: 'Short entry direction', kind: 'const' },
  { label: 'location.belowbar', insertText: 'location.belowbar', detail: 'Below candle', kind: 'const' },
  { label: 'location.abovebar', insertText: 'location.abovebar', detail: 'Above candle', kind: 'const' },
  { label: 'shape.triangleup', insertText: 'shape.triangleup', detail: 'Up triangle', kind: 'const' },
  { label: 'shape.triangledown', insertText: 'shape.triangledown', detail: 'Down triangle', kind: 'const' },
  { label: 'extend.right', insertText: 'extend.right', detail: 'Extend right', kind: 'const' },
];

export type SyntaxTokenType =
  | 'comment'
  | 'string'
  | 'number'
  | 'keyword'
  | 'namespace'
  | 'builtin'
  | 'operator'
  | 'plain';

export interface SyntaxToken {
  type: SyntaxTokenType;
  text: string;
}

export function tokenizeLine(line: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  const n = line.length;

  while (i < n) {
    const ch = line[i];

    // Comments
    if (ch === '/' && line[i + 1] === '/') {
      tokens.push({ type: 'comment', text: line.slice(i) });
      break;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch;
      let j = i + 1;
      while (j < n) {
        if (line[j] === '\\') {
          j += 2;
          continue;
        }
        if (line[j] === q) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ type: 'string', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Numbers or hex color literals
    if (/\d/.test(ch) || (ch === '#' && /[0-9a-fA-F]/.test(line[i + 1] || ''))) {
      let j = i + 1;
      while (j < n && /[0-9a-fA-FxX._]/.test(line[j])) j++;
      tokens.push({ type: ch === '#' ? 'string' : 'number', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Identifiers
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[a-zA-Z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      let type: SyntaxTokenType = 'plain';
      if (SCRIPT_KEYWORDS.has(word)) type = 'keyword';
      else if (SCRIPT_NAMESPACES.has(word)) type = 'namespace';
      else if (SCRIPT_BUILTINS.has(word)) type = 'builtin';
      tokens.push({ type, text: word });
      i = j;
      continue;
    }

    // Operators / Punctuation
    if (/[=<>!+\-*/%&|?:[\](){},.]/.test(ch)) {
      tokens.push({ type: 'operator', text: ch });
      i++;
      continue;
    }

    // Whitespace / other
    let j = i + 1;
    while (j < n && /\s/.test(line[j]) && /\s/.test(ch)) j++;
    tokens.push({ type: 'plain', text: line.slice(i, j) });
    i = j;
  }

  return tokens;
}
