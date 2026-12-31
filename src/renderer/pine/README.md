# Pine Script v5 -> JavaScript transpiler

`compilePine(source, {maxBars})` (index.mjs) -> `{ok:true, js, meta}` | `{ok:false, diagnostics:[{line,message}]}`.
`js` is a function body: `new Function('env', js)(env)` with `env = {bars:{time(s),open,high,low,close,volume}, inputs:{key:value}, out:sink}`.
Files: `lexer.mjs` (tokens + indent layout), `parser.mjs` (AST), `codegen.mjs` (AST -> JS), `runtime.mjs` (self-contained
`createRuntime(env)`, embedded via `fn.toString()`), `index.mjs`. Tests: `node tools/pine-test/run-tests.mjs`.

Execution model: bar by bar over all bars (no realtime/rollback). na = NaN internally (null in emitted arrays). Top-level variables
are series (history arrays only for variables that are indexed); ta.* keep per-call-site state; user functions get their own state
container per call site. Everything visible is collected and emitted once at the end through `env.out` (plot, hline, fill, marker,
box, line, label, bgcolor, barcolor, alertcondition). `maxBars` > 0 runs only the last maxBars bars (bar indices stay absolute).
Errors thrown at run time carry the Pine line number (`... (Pine 12번째 줄)`).

## Supported
indicator()/study(), input.int/float/bool/string/color/source/timeframe/session + legacy input(); declarations (var/varip, typed, tuples),
`:=` and compound assignment, if / else if / else (statement and expression), for (up/down/by), for-in, while (2,000,000 iteration guard per bar),
break/continue, switch (with/without scrutinee), user functions (expression/block, tuple return, defaults, named args), history `x[n]` on
top-level variables and built-in series, na/nz/fixnan, math.*, str.* (tostring/tonumber/format/length/contains/replace/split/upper/lower/...),
array.* (+ method syntax), color.* (new/rgb/from_gradient/r/g/b/t + palette), ta.* (sma ema rma wma hma vwma swma alma rsi atr tr stdev variance dev
highest lowest highestbars lowestbars sum change mom roc cum cross crossover crossunder barssince valuewhen rising falling pivothigh pivotlow
macd bb cci mfi stoch linreg percentrank median correlation supertrend fixnan), box/line/label (new, getters, setters, delete, method syntax,
max_*_count eviction), plot, plotshape, plotchar, plotarrow, hline, fill, bgcolor, barcolor, alertcondition, constants
(location/size/shape/line.style/plot.style/extend/xloc/yloc/label.style/display/format/position/text/barstate/timeframe/syminfo/chart/dayofweek).

## Not supported (diagnostic with line number, never a crash)
library(), import/export, type (UDT), method, enum, polyline.*, log.*, runtime.*; request.financial/earnings/dividends/splits/economic/quandl/seed return na (warning, no data source).
plotcandle/plotbar/alert (ignored with warning). Indexing `[n]` of function parameters / local variables / call results -> diagnostic.

## Added in 2.4.18
- `map.*`, `matrix.*` (new/get/set/fill/rows/columns/add_row/add_col/remove_*/swap_*/submatrix/concat/sum/diff/mult/transpose/det/inv/pinv/pow/trace/rank/avg/max/min/median/is_*), `ticker.*` (new/modify/standard/inherit; renko/heikinashi etc. return the same ticker).
- `table.*` (new/cell/merge_cells/clear/delete/set_*/cell_set_*): emitted through `sink.table` and painted by `script-objects.mjs` (nine anchor positions).
- `linefill.*`: drawn as a box spanning the two lines.
- `request.security(symbol, tf, expr, gaps, lookahead)`: `expr` is compiled into a function of a sub-runtime that runs over the other series' bars.
  The sandbox has no network: the first run returns `{needs:[{symbol,tf}]}`, the host (`renderer/script-security.mjs`) fetches the bars (stored history, or the chart's own bars
  aggregated) and runs again with `security: {"SYMBOL|TF": columns}`. lookahead_off returns the last completed higher-timeframe bar (the unfinished one only on the last chart bar),
  lookahead_on the bar containing the chart bar (future leak, like TradingView). Tuple expressions work. Variables used inside `expr` are recomputed in the other context
  when they are plain `x = ...` declarations (inputs are read as constants); `var` / `:=` variables and function locals are rejected with a diagnostic.
- `strategy()` (backtest): `strategy.entry/order/close/close_all/exit/cancel/cancel_all`, `strategy.position_size/equity/netprofit/...`, `strategy.opentrades.*(i)`, `strategy.closedtrades.*(i)`.
  Orders placed on a bar fill from the next bar (at the open; limit/stop levels are tested along O->H->L->C or O->L->H->C, the nearer extreme first), or at the close with
  `process_orders_on_close` / `immediately`. Pyramiding, reversal on opposite `strategy.entry`, commissions (percent / cash_per_order / cash_per_contract), slippage (ticks),
  default qty (fixed / cash / percent_of_equity), exits by profit/loss ticks, limit/stop and trailing (activation by the previous bars' extreme). Not modelled: margin calls, OCA groups, bar magnifier.
  Output: entry/exit markers, dashed entry->exit lines, a summary table (bottom right) and `out.strategy` (stats + last 300 trades).

## Breadth sweep (2.4.21)
`tools/pine-test/popular/` holds ~50 scripts written from popular TradingView idioms (corpus.mjs, corpus2.mjs); `node tools/pine-test/popular/run-corpus.mjs` must report 0 failures,
`run-tests3.mjs` checks the values (reference implementations for obv/accdist/pvt/cmo/wpr/tsi/dmi/adx/kc, UDT/method/enum behaviour, time functions, Heikin Ashi, lower timeframe, polyline).
Added: `type` (UDT: Type.new / Type.copy / field read and `:=`), `method` (user methods on UDT and built-in types, also callable as `f(obj, ...)`), `enum` + `input.enum`,
`import TradingView/ta/N` (built in), `ta.requestUpAndDownVolume`, ta.vwap/obv/accdist/pvt/nvi/pvi/wad/wvad/iii/cmo/cog/tsi/wpr/mode/range/max/min/dmi/sar/kc/kcw/bbw/covariance/percentile_*,
`[n]` on any expression (call results, locals), `time()` with sessions, `timestamp()`, `year()/month()/hour()/...(time, tz)`, `timeframe.change/in_seconds/from_seconds`, `str.format_time/match`,
more `array.*` (variance, range, percentile_*, sort_indices, binary_search*, covariance, abs, standardize, min/max nth), `chart.point.*` + `polyline.*` (drawn as segments), `log.*` (ignored),
`plotcandle` / `plotbar` (drawn by the overlay), Heikin Ashi through `request.security(ticker.heikinashi(...))`, `request.security_lower_tf`, comma-separated statements, `strategy.*(..., when=)`, v4 names (`study`, `security`, `iff`, `sar`, bare `obv`/`vwap`/`tr`...).
Time zone: the exchange zone is assumed (6-digit codes = Asia/Seoul, everything else America/New_York) unless a zone is given.

## Compatibility sweep (2.4.22)
About 890 public scripts were compiled and run (the scripts are not included); all but 20 work: about half of those stop on purpose with `runtime.error()`
(wrong chart timeframe / symbol), the rest depend on data this app does not have (see below). What the sweep added or fixed:
- `library()` header (treated as an indicator), `export`, `const/simple/series` qualifiers, one-line bodies with several statements (`=> a := 1, b := 2`, `=> bool x = ...`),
  block values (`x = switch ...`) no longer swallow the next line's `[a, b] = ...`, `runtime.error`, `max_bars_back`, `label(na)` casts, `time_tradingday`, `syminfo.ticker(...)/prefix(...)`.
- History of function locals (`x[1]` = the value the previous bar ENDED with, after all `:=`), parameter history once per bar, windowed `ta.*` with a series length (the window is rebuilt when the length changes),
  `x / 0` is na, `array.new_*(na)` is empty, `array<T> a = na` is an empty array, typed `na` collections accept methods, na receivers of set_/get_ methods are no-ops.
- `fill()`: colour per bar, the 6-argument gradient overload (approximated by the colour at the middle of the filled band), `display`; `plot(display=none)` plots are hidden but still usable by fill();
  `plot(offset=)`; per-bar plot colours keep their alpha; `plotcandle` with an na colour draws nothing.
- Labels: every `label.style_*` (pointer side follows TradingView), multi-line text, `format.percent/volume/mintick/price`; boxes: text size / alignment; `.all` arrays (`line.all`, `box.all` ...),
  `chart.point.now()`, constructors with `chart.point` arguments (`label.new(point, ...)`, `line.new(p1, p2, ...)`, `box.new(tl, br, ...)`), `ta.pivot_point_levels`.
- Same-name functions: overloads by argument count or by declared parameter types, methods overloaded by element type (`label[]` vs `line[]`), a method and a function with one name.
- `request.security` expressions may use locals / parameters of the enclosing function (their values at the first call); `force_overlay=true` makes a pane script's objects draw on the price chart,
  objects of other pane scripts are not painted on the price pane.
Not available: lower-timeframe volume for dates without intraday history (the up/down volume falls back to a close-in-range estimate, `request.security_lower_tf` returns empty arrays),
variables that change inside a `request.security` expression (`var` / `:=`), per-pane drawing of labels and boxes of oscillator scripts.

## Notes
plotchar with char "●" is emitted as marker shape `circle`, other chars as `char`. Marker/box/line/label lists are emitted in
creation order (markers sorted by bar). Time values inside scripts are milliseconds (as in Pine); `xloc.bar_time` x values are converted to seconds on output.

## WP4 (flat panes / v6 semantics)
- `x[n]` on a top-level variable with a series index now returns the CURRENT value for n = 0 (the history array is written at the end of the bar) and truncates a float index (`close[length / 2 + 1]`).
- v6: a variable declared `bool` (or initialised with a boolean expression) is never na: `bool b = na`, `b := na`, `b[1]` before the first bar are false and `na(b)` is false. `and` / `or` short-circuit (lazy). Negative array indices count from the end. `/` is float division, `x / 0` is na. `for` bounds are read once.
  Not done: `array.new<bool>(n)` still starts with na elements (`array.new_bool(n)` starts with false), function parameters / return values declared `bool` are not coerced.
- `request.security` with a series string symbol / timeframe keeps one state per (symbol, timeframe). When the host has no history of the other symbol (empty columns) every value is na, `env.out.notice?.('외부 심볼 데이터가 없어 계산할 수 없습니다: <symbol>', 'warn')` is called once, and a run-time error is prefixed with the same sentence.
- `node tools/pine-test/wp4-tests.mjs`; sweep option `--sec none` answers other-symbol requests with empty columns like the app does; `tools/pine-test/wp4-flat-report.md` lists every flat / all-na script with a verdict.
## Notices, stop conditions, warning policy (WP2)
- Notice channel: the worker reply `data.notices = [{level:'info'|'warn'|'error', text}]` (max 20, deduplicated). Pine runtime: `env.out.notice(text, level)` (`$R.notice`); plain JS indicators call `notice("text", "info"|"warn"|"error")`.
  The host shows them in the script window (storeScript `warnings`) and as a text block at the top-left of the price pane (`script-objects.mjs`, `noticeFrame`); host run errors become an `error` notice there.
- `runtime.error(msg)` throws a marked error (`pineStop`); the generated main loop turns it into `indicator()` + a `warn` notice "이 지표는 현재 차트에서 동작하지 않습니다: msg" and returns without drawing anything
  (not while `request.security` is still waiting for data: then the host gets `needs` first). Every other exception is still an error.
- `empty` (the "nothing drawn" flag) = no visible plot with a non-na value, no box/line/label/marker/candle, no table with content, no fill between plots with values, no bar/background colour, no strategy.
- `warnings.mjs`: `v6Differences(source)` decides whether the "Pine v6 ... v5 기준" warning is attached (else `meta.notes`); `needsOverlayNote()` decides the overlay-colour note.
- `tools/build-script-needs.mjs` writes `renderer/script-library/needs.json|mjs` (`LIB_NEEDS`, `NEED_LABELS`: intraday daily crypto btc realtime external htf) shown as small tags in the indicator picker.
