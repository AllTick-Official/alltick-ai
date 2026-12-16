# Plans and limits

<!-- Generated from spec/alltick-api.json. -->

Trading status allows one request per minute across exchanges. Bar limits are upstream bounds. Page, size, stream and symbol caps are local safeguards. Coordinate quotas across processes and check your account for plan-specific limits.

- bars → 500
- batchBars → 2
- timeoutMs → 8000
- paceMs → 1100
- streamSeconds → 30
- maxEvents → 100
- symbols → 20
- haltPaceMs → 60000
- haltMaxPage → 10000
- haltMaxSize → 100

## HTTP, WebSocket and application errors

- 400 → Check body, symbol syntax and interval.
- 401 → Check credential configuration.
- 402 → Query invalid. URL-encode the GET query JSON once.
- 403 → Check account permissions and instrument coverage.
- 404 → Check v1 path and halt pagination.
- 405 → Check HTTP method. Quote requires POST.
- 429 → Pause requests and check plan rate limits.
- 500 → Upstream error. Retry later with bounded backoff.
- 503 → Service unavailable. Retry later.
- 600 → Code invalid. Check the instrument code and market prefix.
- 601 → Body empty. Send a complete POST JSON envelope with trace and data.
- 603 → Token level not enough. Reduce the number of instruments or bars to your plan limits.
- 604 → Code unauthorized. Check the entitlement for this specific instrument.
- 605 → Too many requests. Slow down HTTP calls to match plan rate limits.
- 606 → Too many requests and connection will be closed. Check WebSocket connection limits and space requests at least three seconds apart.
