#!/usr/bin/env node

// packages/core/src/cli.ts
import { parseArgs } from "node:util";

// spec/alltick-api.json
var alltick_api_default = {
  origin: "https://quote.alltick.co",
  auth: "Send X-API-Key over HTTPS. POST uses application/json. GET kline uses a single URL-encoded query parameter named query.",
  routes: {
    stock: {
      http: "quote-stock-b-api",
      ws: "quote-stock-b-ws-api"
    },
    other: {
      http: "quote-b-api",
      ws: "quote-b-ws-api"
    }
  },
  routing: {
    suffixes: ["US", "HK", "SH", "SZ"],
    indices: [
      ".DJI.US",
      ".IXIC.US",
      ".SPX.US",
      "SPX.US",
      "HSI.HK",
      "HSCEI.HK",
      "HSTECH.HK",
      "000300.SH",
      "000001.SH",
      "399001.SZ"
    ],
    cfd: ["US30", "US500", "NAS100", "HK50", "UK100", "GER40", "JP225"],
    rule: "Stocks and major exchange indices use stock. Unsuffixed FX, crypto, metals, commodities and CFD indices use other. Routing does not establish availability. Confirm unfamiliar codes with the instrument catalog.",
    ambiguities: {
      SPX500: "Use .SPX.US for the S&P 500 cash index or US500 for the CFD. Confirm the intended market before requesting data."
    }
  },
  aliases: {
    \u817E\u8BAF: "700.HK",
    \u817E\u8BAF\u63A7\u80A1: "700.HK",
    Tencent: "700.HK",
    \u82F9\u679C: "AAPL.US",
    Apple: "AAPL.US",
    AAPL: "AAPL.US",
    \u8305\u53F0: "600519.SH",
    \u8D35\u5DDE\u8305\u53F0: "600519.SH",
    Moutai: "600519.SH",
    \u9EC4\u91D1: "GOLD",
    XAUUSD: "GOLD",
    Gold: "GOLD",
    \u767D\u94F6: "Silver",
    XAGUSD: "Silver",
    Silver: "Silver",
    BTC: "BTCUSDT",
    \u6BD4\u7279\u5E01: "BTCUSDT",
    Bitcoin: "BTCUSDT",
    ETH: "ETHUSDT",
    "EUR/USD": "EURUSD",
    \u6B27\u5143\u7F8E\u5143: "EURUSD",
    \u6052\u751F\u6307\u6570: "HSI.HK",
    \u6807\u666E500: ".SPX.US",
    "S&P 500": ".SPX.US",
    \u9053\u743C\u65AF: ".DJI.US",
    \u7EB3\u65AF\u8FBE\u514B\u7EFC\u5408\u6307\u6570: ".IXIC.US"
  },
  intervals: {
    "1m": 1,
    "5m": 2,
    "15m": 3,
    "30m": 4,
    "1h": 5,
    "2h": 6,
    "4h": 7,
    "1d": 8,
    "1w": 9,
    "1M": 10
  },
  exchanges: ["sse", "nyse", "nasdaq"],
  limits: {
    bars: 500,
    batchBars: 2,
    timeoutMs: 8e3,
    paceMs: 1100,
    streamSeconds: 30,
    maxEvents: 100,
    symbols: 20,
    plans: "Trading status allows one request per minute across exchanges. Bar limits are upstream bounds. Page, size, stream and symbol caps are local safeguards. Coordinate quotas across processes and check your account for plan-specific limits.",
    haltPaceMs: 6e4,
    haltMaxPage: 1e4,
    haltMaxSize: 100
  },
  endpoints: {
    quote: {
      method: "POST",
      path: "/{market}/v1/quote",
      input: "symbol_list",
      result: "tick_list",
      description: "Latest trade quotes for one or more symbols"
    },
    kline: {
      method: "GET",
      path: "/{market}/v1/kline",
      pathNote: "Recommended: GET /{market}/v1/kline?query=<encodedJSON>. The server also accepts the path form GET /{market}/v1/kline/{encodedJSON}, but prefer the query parameter.",
      input: "query",
      result: "kline_list",
      description: "Historical candles for one code. End 0 selects latest."
    },
    "batch-kline": {
      method: "POST",
      path: "/{market}/v1/batch-kline",
      input: "symbol_list",
      result: "kline_list",
      description: "Latest two bars per symbol and interval. Use symbol_list for v1. The stock endpoint also accepted data_list in a live comparison"
    },
    depth: {
      method: "POST",
      path: "/{market}/v1/depth",
      input: "symbol_list",
      result: "tick_list",
      description: "Order book bids and asks"
    },
    "stock-info": {
      method: "POST",
      path: "/quote-stock-b-api/v1/stock-info",
      input: "symbol_list",
      result: "static_info_list",
      description: "US, HK and mainland equities only"
    },
    halts: {
      method: "GET",
      path: "/v1/trading-status/{exchange}/{page}/{size}",
      input: "path",
      result: "data",
      description: "Trading halts. Check success, totalCount and data. Trace may be absent"
    }
  },
  errors: {
    "400": "Check body, symbol syntax and interval.",
    "401": "Check credential configuration.",
    "403": "Check account permissions and instrument coverage.",
    "404": "Check v1 path and halt pagination.",
    "405": "Check HTTP method. Quote requires POST.",
    "429": "Pause requests and check plan rate limits.",
    "500": "Upstream error. Retry later with bounded backoff.",
    "503": "Service unavailable. Retry later.",
    "402": "Query invalid. URL-encode the GET query JSON once.",
    "600": "Code invalid. Check the instrument code and market prefix.",
    "601": "Body empty. Send a complete POST JSON envelope with trace and data.",
    "603": "Token level not enough. Reduce the number of instruments or bars to your plan limits.",
    "604": "Code unauthorized. Check the entitlement for this specific instrument.",
    "605": "Too many requests. Slow down HTTP calls to match plan rate limits.",
    "606": "Too many requests and connection will be closed. Check WebSocket connection limits and space requests at least three seconds apart."
  },
  ws: {
    heartbeatSeconds: 10,
    commands: {
      heartbeat: 22e3,
      heartbeatAck: 22001,
      depth: 22002,
      depthAck: 22003,
      trade: 22004,
      tradeAck: 22005,
      unsubscribe: 22006,
      unsubscribeAck: 22007,
      tradePush: 22998,
      depthPush: 22999
    },
    rule: "Each subscription replaces the channel list. Re-send the full list on every reconnect. Authenticate with the token query parameter over WSS only. Never log the URL."
  },
  legacy: [
    "/trade-tick",
    "/kline",
    "/batch-kline",
    "/depth-tick",
    "/static_info",
    "/api/suspension/{exchange}?page=&size="
  ],
  examples: {
    symbol_list: {
      symbol_list: [
        {
          code: "AAPL.US"
        }
      ]
    },
    query: {
      code: "AAPL.US",
      kline_type: 8,
      kline_timestamp_end: 0,
      query_kline_num: 50,
      adjust_type: 0
    },
    path: "/v1/trading-status/nasdaq/1/2",
    "batch-kline": {
      symbol_list: [
        {
          code: "AAPL.US",
          kline_type: 8,
          kline_timestamp_end: 0,
          query_kline_num: 2,
          adjust_type: 0
        }
      ]
    }
  },
  stockUnsupportedIntervals: [6, 7],
  marketIntervalLimits: {
    "quote-stock-b-api": {
      excludedIntervals: ["2h", "4h"],
      excludedTypes: [6, 7],
      allowedIntervals: ["1m", "5m", "15m", "30m", "1h", "1d", "1w", "1M"]
    },
    "quote-b-api": {
      excludedIntervals: [],
      excludedTypes: [],
      allowedIntervals: ["1m", "5m", "15m", "30m", "1h", "2h", "4h", "1d", "1w", "1M"]
    }
  },
  searchTerms: {
    kline: ["k\u7EBF", "k-line", "k\u7EBF\u56FE", "\u8721\u70DB", "\u5386\u53F2\u884C\u60C5", "candlestick"],
    "batch-kline": ["\u6279\u91CF", "\u6279\u91CFk\u7EBF", "batch kline"],
    quote: ["\u884C\u60C5", "\u62A5\u4EF7", "\u6700\u65B0\u4EF7", "\u5B9E\u65F6", "quotes"],
    halts: ["\u505C\u590D\u724C", "\u505C\u724C", "\u590D\u724C", "trading status", "suspension"],
    depth: ["\u76D8\u53E3", "\u6DF1\u5EA6", "\u8BA2\u5355\u7C3F", "orderbook"],
    "stock-info": ["\u80A1\u7968", "\u4E2A\u80A1", "\u80A1\u672C", "\u80A1\u7968\u8D44\u6599", "stock info"],
    ws: ["\u5FC3\u8DF3", "\u63A8\u9001", "\u8BA2\u9605", "websocket"],
    limits: ["\u9650\u6D41", "\u9650\u9891", "\u9891\u7387", "\u5957\u9910", "rate limit"],
    errors: ["\u9519\u8BEF\u7801", "\u62A5\u9519", "\u8BCA\u65AD"],
    routing: ["\u8DEF\u7531", "\u4EE3\u7801\u8868", "\u6807\u7684"]
  }
};

// packages/core/src/routing.ts
var aliases = new Map(Object.entries(alltick_api_default.aliases).map(([name, code]) => [name.toUpperCase(), code]));
function resolveSymbol(input) {
  const upper = input.trim().toUpperCase();
  const code = aliases.get(upper) ?? aliases.get(upper.replace("/", "")) ?? upper.replace(/^([A-Z]{3})\/([A-Z]{3,4})$/, "$1$2").replace(/^0+(\d+\.HK)$/, "$1");
  if (!/^\.?[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/.test(code) || code.length > 40)
    throw new Error("invalid_symbol");
  const suffix = code.split(".").at(-1);
  const stock2 = code.includes(".") && alltick_api_default.routing.suffixes.includes(suffix) && !alltick_api_default.routing.cfd.includes(code);
  const market2 = stock2 ? "stock" : "other";
  const known = stock2 || alltick_api_default.routing.cfd.includes(code) || aliases.has(upper) || Object.values(alltick_api_default.aliases).includes(code);
  const note = code === "SPX500" ? alltick_api_default.routing.ambiguities.SPX500 : "Inferred route only. Verify the code in the instrument catalog.";
  return {
    code,
    market: market2,
    ...alltick_api_default.routes[market2],
    equity: stock2 && !alltick_api_default.routing.indices.includes(code),
    ...known ? { confidence: "recognized" } : { confidence: "inferred", note }
  };
}

// packages/core/src/redaction.ts
function usableSecret(raw) {
  const value = raw?.trim();
  if (!value || /^\$\{.+\}$/.test(value)) return void 0;
  return value;
}
function credential() {
  return usableSecret(process.env.ALLTICK_API_KEY) || usableSecret(process.env.ALLTICK_API_TOKEN);
}
var fields = new Set(
  "code seq tick_time price volume turnover trade_direction bids asks kline_data kline_type timestamp open_price close_price high_price low_price board bps circulating_shares currency dividend_yield eps eps_ttm exchange hk_shares lot_size name_cn name_en name_hk symbol total_shares symbolName haltDate haltTime haltDateTime haltPeriod sourceExchange haltReason pauseThresholdPrice resumeDate resumeTime resumeDateTime publishDate".split(
    " "
  )
);
function safeText(value) {
  for (const raw of [process.env.ALLTICK_API_KEY, process.env.ALLTICK_API_TOKEN]) {
    const key = raw?.trim();
    if (!key) continue;
    for (const secret of [key, encodeURIComponent(key)]) {
      if (value === secret || key.length >= 8 && value.toLowerCase().includes(secret.toLowerCase()))
        return "[redacted]";
    }
  }
  return /(?:token|x-api-key|authorization)["'\s]*[:=]/i.test(value) ? "[redacted]" : value;
}
function sanitize(value, depth = 0) {
  if (depth > 32) return "[depth-limit]";
  if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).filter(([k]) => fields.has(k)).map(([k, v]) => [k, sanitize(v, depth + 1)])
    );
  return typeof value === "string" ? safeText(value) : value;
}
function output(value) {
  return JSON.stringify(value, (_, v) => typeof v === "string" ? safeText(v) : v);
}

// packages/core/src/client.ts
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";

// packages/core/src/diagnose.ts
function classify(status, message) {
  switch (status) {
    case 600:
    case 604:
      return "symbol";
    case 603:
      return "plan_limit";
    case 401:
    case 403:
      return "authentication";
    case 429:
    case 605:
    case 606:
      return "rate_limit";
    case 402:
    case 601:
      return "request";
  }
  if (/rate limit|too frequent|too many|频繁/i.test(message)) return "rate_limit";
  if (/symbol|instrument|code invalid|code unauthorized|代码/i.test(message)) return "symbol";
  if (/unauth|invalid token|api key/i.test(message)) return "authentication";
  return "request";
}
function diagnose({
  httpStatus,
  ret,
  message = ""
}) {
  const status = httpStatus && httpStatus !== 200 && !(httpStatus === 400 && ret && ret >= 600) ? httpStatus : ret;
  const reason = classify(status, message);
  const fallback = {
    rate_limit: alltick_api_default.errors[429],
    symbol: alltick_api_default.errors[600],
    authentication: alltick_api_default.errors[401],
    plan_limit: alltick_api_default.errors[603],
    request: "Check the documented return code and contact support with a sanitized trace ID."
  };
  const advice = alltick_api_default.errors[String(status)] ?? fallback[reason];
  return { httpStatus, ret, reason, advice };
}

// packages/core/src/client.ts
var queues = /* @__PURE__ */ new Map();
async function paced(key, halt, fn) {
  const id = createHash("sha256").update(key).digest("hex");
  const send = () => enqueue(id, alltick_api_default.limits.paceMs, fn);
  return halt ? enqueue(id + ":halts", alltick_api_default.limits.haltPaceMs, send) : send();
}
function enqueue(id, delay, fn) {
  const result = (queues.get(id) ?? Promise.resolve(0)).then(async (until) => {
    const remaining = until - performance.now();
    if (remaining > 0) await wait(Math.ceil(remaining));
    return fn();
  });
  function cooldown() {
    const until = performance.now() + delay;
    const cleanup = setTimeout(() => {
      if (queues.get(id) === next) queues.delete(id);
    }, delay);
    cleanup.unref();
    return until;
  }
  const next = result.then(cooldown, cooldown);
  queues.set(id, next);
  return result;
}
var ValidationError = class extends Error {
};
function integer(n, max = Number.MAX_SAFE_INTEGER, min = 1) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error("invalid_number");
  return n;
}
function bar(item, req, batch, http) {
  const interval = item.interval ?? req.interval ?? "1d";
  if (!Object.hasOwn(alltick_api_default.intervals, interval)) throw new Error("invalid_interval");
  const stockLimits = alltick_api_default.marketIntervalLimits["quote-stock-b-api"];
  if (http === alltick_api_default.routes.stock.http && stockLimits.excludedIntervals.includes(interval))
    throw new ValidationError(
      "Stocks do not support " + interval + " candles. Choose " + stockLimits.allowedIntervals.join(", ") + "."
    );
  return {
    code: item.code,
    kline_type: alltick_api_default.intervals[interval],
    kline_timestamp_end: batch ? 0 : integer(req.end ?? 0, Number.MAX_SAFE_INTEGER, 0),
    query_kline_num: batch ? alltick_api_default.limits.batchBars : integer(req.limit ?? 50, alltick_api_default.limits.bars),
    adjust_type: 0
  };
}
function provenance(source, trace) {
  return {
    source,
    readOnly: true,
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    traceId: typeof trace === "string" ? safeText(trace) : null
  };
}
var credentialGuidance = {
  envVar: "ALLTICK_API_KEY",
  fallbackEnvVar: "ALLTICK_API_TOKEN",
  registerUrl: "https://alltick.co/register",
  dashboardUrl: "https://alltick.co/dashboard",
  nextStep: "Register for free at https://alltick.co/register, copy your API Token from https://alltick.co/dashboard, set ALLTICK_API_KEY in your shell or MCP host secret store (never paste it into prompts or committed config files), restart your client, then run verify_connection with live: true."
};
function missingCredential(source = alltick_api_default.origin) {
  return {
    ...provenance(source),
    error: "missing_credential",
    ...credentialGuidance
  };
}
async function request(name, req, items, key) {
  const ep = alltick_api_default.endpoints[name], halt = name === "halts";
  let path = ep.path;
  let body;
  if (halt) {
    const exchange = req.exchange ?? "nasdaq";
    if (!alltick_api_default.exchanges.includes(exchange)) throw new Error("invalid_exchange");
    path = path.replace("{exchange}", exchange).replace("{page}", String(integer(req.page ?? 1, alltick_api_default.limits.haltMaxPage))).replace("{size}", String(integer(req.size ?? 10, alltick_api_default.limits.haltMaxSize)));
  } else {
    const http = resolveSymbol(items[0].code).http;
    path = path.replace("{market}", http);
    const data = name === "kline" ? bar(items[0], req, false, http) : name === "batch-kline" ? { [ep.input]: items.map((i) => bar(i, req, true, http)) } : { symbol_list: items.map(({ code }) => ({ code })) };
    body = JSON.stringify({ trace: randomUUID(), data });
  }
  const source = alltick_api_default.origin + path, url = new URL(source);
  if (ep.input === "query") {
    url.searchParams.set("query", body);
    body = void 0;
  }
  return paced(key, halt, async () => {
    try {
      const response = await fetch(url, {
        method: ep.method,
        headers: { "X-API-Key": key, "Content-Type": "application/json" },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(alltick_api_default.limits.timeoutMs)
      });
      const json = await response.json().catch(() => null);
      const meta = provenance(source, json?.trace);
      const rows = halt ? json?.data : json?.data?.[ep.result];
      if (!response.ok || !(halt ? json?.success === true : json?.ret === 200) || !Array.isArray(rows)) {
        return {
          ...meta,
          error: diagnose({
            httpStatus: response.status,
            ret: typeof json?.ret === "number" ? json.ret : void 0,
            message: typeof json?.msg === "string" ? json.msg : ""
          })
        };
      }
      const missing = halt || name === "kline" ? [] : items.filter(
        (i) => !rows.some(
          (row) => row?.code === i.code || row?.symbol === i.code || name === "stock-info" && row?.symbol === i.code.split(".")[0]
        )
      ).map((i) => i.code);
      return {
        ...meta,
        data: sanitize(rows),
        ...name === "kline" ? { code: items[0].code, interval: req.interval ?? "1d" } : {},
        ...halt ? {
          totalCount: typeof json.totalCount === "number" ? json.totalCount : void 0,
          timestamp: typeof json.timestamp === "string" ? safeText(json.timestamp) : void 0
        } : {},
        ...missing.length ? { missing } : {}
      };
    } catch {
      return { ...provenance(source), error: { reason: "network_or_timeout" } };
    }
  });
}
async function market(name, req = {}) {
  const key = credential();
  if (name === "halts") {
    if (!key) return missingCredential();
    return request(name, req, [], key);
  }
  const items = req.items ?? req.symbols?.map((code) => ({ code })) ?? [];
  integer(items.length, name === "kline" ? 1 : alltick_api_default.limits.symbols);
  const groups = /* @__PURE__ */ new Map();
  const results = [];
  for (const [index, item] of items.entries()) {
    let resolved;
    try {
      resolved = resolveSymbol(item.code);
      if (name === "stock-info" && !resolved.equity) throw new Error();
    } catch {
      results.push({ ...provenance(alltick_api_default.origin), index, error: "invalid_or_unsupported_symbol" });
      continue;
    }
    if (name === "kline" || name === "batch-kline")
      bar({ ...item, code: resolved.code }, req, name === "batch-kline", resolved.http);
    const group = groups.get(resolved.http) ?? [];
    group.push({ ...item, code: resolved.code });
    groups.set(resolved.http, group);
  }
  if (!key) return missingCredential();
  for (const group of groups.values()) {
    const result = await request(name, req, group, key);
    if (group.length > 1 && "error" in result && "httpStatus" in result.error && [200, 400].includes(result.error.httpStatus ?? 0) && result.error.reason === "symbol") {
      for (const item of group)
        results.push({ symbol: item.code, ...await request(name, req, [item], key) });
    } else results.push(result);
  }
  return results.length === 1 ? results[0] : { ...provenance(alltick_api_default.origin), results };
}

// packages/core/src/verify.ts
var legacy = alltick_api_default.legacy.map((path) => path.split("/{")[0]);
var stock = new RegExp("\\.(" + alltick_api_default.routing.suffixes.join("|") + ")\\b", "i");
var tradingStatusPrefix = /\/(?:quote-stock-b-api|quote-b-api|\{market\})\/v1\/trading-status\b/i;
var pathKline = /\/v1\/kline\/([^\s"'`?#]+)/i;
async function verify(snippet = "", live = true) {
  const issues = /* @__PURE__ */ new Set();
  const rest = snippet.replace(/wss:\/\/[^\s"'`]+/gi, "");
  for (const [url] of rest.matchAll(/https?:\/\/[^\s"'\x60/]+/gi)) {
    if (URL.canParse(url) && new URL(url).origin === alltick_api_default.origin) continue;
    issues.add("Use HTTPS and the REST host " + alltick_api_default.origin + ".");
  }
  if (/[?&](?:token|api_key)\s*=/i.test(rest) || /^\s*(?:token|api_key)\s*=\s*(?!\s|os\.(?:environ|getenv)|process\.env|import\.meta\.env)\S/im.test(rest))
    issues.add("Use the REST authentication header.");
  if (/\b(?:NEXT_PUBLIC|VITE|REACT_APP)_ALLTICK_API_(?:KEY|TOKEN)\b/i.test(snippet) || /\bwindow\s*\.\s*fetch\s*\(/i.test(snippet) && /x-api-key/i.test(snippet))
    issues.add(
      "Keep credentials on a trusted backend. Browser code and public environment variables expose them."
    );
  if (/\bGET\b[^\n]*\/v1\/quote\b/i.test(rest)) issues.add(alltick_api_default.errors[405]);
  if (tradingStatusPrefix.test(rest))
    issues.add(
      "Trading status uses the root path /v1/trading-status/{exchange}/{page}/{size}. Remove the market prefix."
    );
  if (/trading-status[^\n]*\?|\/api\/suspension/.test(rest)) issues.add(alltick_api_default.errors[404]);
  if (pathKline.test(rest))
    issues.add(
      "Prefer GET /{market}/v1/kline?query=<encodedJSON>. The path form GET /{market}/v1/kline/{encodedJSON} is also accepted but must URL-encode the JSON once."
    );
  if (legacy.some((path) => new RegExp("(?<!/v1)" + path + `(?=[/?#\\s"']|$)`, "i").test(rest)))
    issues.add("Migrate legacy paths to REST v1.");
  for (const [, count] of rest.matchAll(/query_kline_num["']?\s*[:=]\s*(\d+)/gi))
    if (Number(count) > alltick_api_default.limits.bars) issues.add("Reduce the candle count.");
  for (const part of rest.split(/[{}]/)) {
    for (const [, raw] of part.matchAll(/kline_type["']?\s*[:=]\s*["']?([^\s,"'}\]]+)/gi)) {
      const type = Number(raw);
      if (!Object.values(alltick_api_default.intervals).includes(type)) issues.add("Use an integer kline_type from 1 to 10.");
      else if (alltick_api_default.stockUnsupportedIntervals.includes(type) && (stock.test(part) || rest.includes(alltick_api_default.routes.stock.http)))
        issues.add("Stocks do not support kline_type 6 (2h) or 7 (4h).");
    }
  }
  const configured = Boolean(credential());
  return {
    configured,
    issues: [...issues],
    ...!configured ? credentialGuidance : {},
    live: live && configured ? await market("quote", { symbols: ["AAPL.US"] }) : null
  };
}

// packages/core/src/stream.ts
import { randomUUID as randomUUID2 } from "node:crypto";
function stream(symbols, channel = "trade", seconds = 5, maxEvents = 10) {
  const key = credential(), list = symbols.map(resolveSymbol), cmd = alltick_api_default.ws.commands;
  if (!list.length || list.length > alltick_api_default.limits.symbols || list.some((i) => i.ws !== list[0].ws) || !["trade", "depth"].includes(channel) || !Number.isInteger(seconds) || seconds < 1 || seconds > alltick_api_default.limits.streamSeconds || !Number.isInteger(maxEvents) || maxEvents < 1 || maxEvents > alltick_api_default.limits.maxEvents)
    throw new Error("invalid_stream");
  const source = alltick_api_default.origin.replace("https:", "wss:") + "/" + list[0].ws;
  if (!key) return Promise.resolve(missingCredential(source));
  return new Promise((resolve) => {
    const socket = new WebSocket(source + "?token=" + encodeURIComponent(key));
    const events = [];
    let heartbeat, finished = false, subscribed = false, seq = 0;
    function finish(error) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearInterval(heartbeat);
      socket.close();
      resolve({
        readOnly: true,
        source,
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
        traceId: null,
        subscribed,
        events,
        error
      });
    }
    const timer = setTimeout(() => finish(subscribed ? void 0 : "subscription_timeout"), seconds * 1e3);
    function send(cmd_id, data) {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ cmd_id, seq_id: ++seq, trace: randomUUID2(), data }));
    }
    socket.onopen = () => {
      if (finished) return;
      heartbeat = setInterval(() => send(cmd.heartbeat, {}), alltick_api_default.ws.heartbeatSeconds * 1e3);
      send(cmd[channel], {
        symbol_list: list.map(({ code }) => channel === "depth" ? { code, depth_level: 5 } : { code })
      });
    };
    socket.onmessage = ({ data }) => {
      if (finished) return;
      try {
        const msg = JSON.parse(data);
        if (msg.cmd_id === cmd[channel === "trade" ? "tradeAck" : "depthAck"]) {
          if (msg.ret !== 200) return finish("subscription_rejected");
          subscribed = true;
        }
        if (msg.cmd_id === cmd[channel === "trade" ? "tradePush" : "depthPush"] && msg.data) {
          subscribed = true;
          events.push(sanitize(msg.data));
          if (events.length >= maxEvents) finish();
        }
      } catch {
        finish("invalid_message");
      }
    };
    socket.onerror = () => finish("socket_error");
    socket.onclose = () => finish("socket_closed");
  });
}

// packages/core/src/cli.ts
var choices = {
  interval: Object.keys(alltick_api_default.intervals),
  exchange: alltick_api_default.exchanges,
  channel: ["trade", "depth"]
};
var UsageError = class extends Error {
};
function validateChoice(name, value) {
  if (value !== void 0 && !choices[name].includes(value))
    throw new UsageError("Invalid " + name + ". Choose " + choices[name].join(", ") + ".");
}
async function run() {
  const {
    values: v,
    positionals: [cmd, ...symbols]
  } = parseArgs({
    allowPositionals: true,
    options: {
      interval: { type: "string" },
      limit: { type: "string" },
      end: { type: "string" },
      exchange: { type: "string" },
      page: { type: "string" },
      size: { type: "string" },
      channel: { type: "string" },
      seconds: { type: "string" },
      "max-events": { type: "string" },
      offline: { type: "boolean" },
      help: { type: "boolean" }
    }
  });
  if (v.help || !cmd)
    return {
      choices,
      auth: {
        envVar: "ALLTICK_API_KEY",
        fallbackEnvVar: "ALLTICK_API_TOKEN",
        registerUrl: "https://alltick.co/register",
        offlineCommands: ["verify --offline", "resolve"]
      },
      usage: "alltick.mjs verify [--offline] | resolve SYMBOL... | quote SYMBOL... | kline CODE [--interval 1d --limit 50 --end 0] | batch-kline CODE:1d,CODE:1h | depth SYMBOL... | stock-info SYMBOL... | halts [--exchange nasdaq --page 1 --size 10] | stream SYMBOL... [--channel trade --seconds 5 --max-events 10]"
    };
  for (const name of Object.keys(choices)) validateChoice(name, v[name]);
  if (cmd === "halts") {
    for (const [field, max] of [
      ["page", alltick_api_default.limits.haltMaxPage],
      ["size", alltick_api_default.limits.haltMaxSize]
    ]) {
      const n = Number(v[field] ?? 1);
      if (!Number.isInteger(n) || n < 1 || n > max)
        throw new UsageError(field + " must be an integer from 1 to " + max + ".");
    }
  }
  if (cmd === "verify") return verify(symbols.join(" "), !v.offline);
  if (cmd === "resolve" && symbols.length) return symbols.map(resolveSymbol);
  if (cmd === "stream")
    return stream(
      symbols,
      v.channel,
      Number(v.seconds ?? 5),
      Number(v["max-events"] ?? 10)
    );
  if (!Object.hasOwn(alltick_api_default.endpoints, cmd)) throw new Error();
  const items = cmd === "batch-kline" ? symbols.flatMap((s) => s.split(",")).map((pair) => {
    const [code, interval, extra] = pair.split(":");
    if (extra !== void 0 || !interval) throw new Error();
    validateChoice("interval", interval);
    return { code, interval };
  }) : void 0;
  return market(cmd, {
    symbols,
    items,
    interval: v.interval,
    limit: Number(v.limit ?? 50),
    end: Number(v.end ?? 0),
    exchange: v.exchange,
    page: Number(v.page ?? 1),
    size: Number(v.size ?? 10)
  });
}
try {
  const result = output(await run());
  console.log(result);
  const parsed = JSON.parse(result);
  if (parsed.error || parsed.live?.error || parsed.results?.every((row) => row.error))
    process.exitCode = 1;
} catch (err) {
  console.log(
    output({
      error: err instanceof UsageError || err instanceof ValidationError ? err.message : "Invalid arguments or configuration. See --help."
    })
  );
  process.exitCode = 1;
}
