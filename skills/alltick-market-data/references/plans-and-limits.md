# Plans and limits

<!-- Generated from spec/alltick-api.json. -->

Entitlements, subscription counts, delays and request rates vary by account. Check the active plan in your dashboard. Only the bar limits are upstream bounds here. Other numeric limits are local safeguards per process.

- bars → 500
- batchBars → 2
- timeoutMs → 8000
- paceMs → 1100
- streamSeconds → 30
- maxEvents → 100
- symbols → 20

## HTTP diagnostics

- 400 → Check body, symbol syntax and interval.
- 401 → Check credential configuration.
- 403 → Check account permissions and instrument coverage.
- 404 → Check v1 path and halt pagination.
- 405 → Check HTTP method. Quote requires POST.
- 429 → Pause requests and check plan rate limits.
- 500 → Upstream error. Retry later with bounded backoff.
- 503 → Service unavailable. Retry later.
