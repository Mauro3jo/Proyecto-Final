# Frontend security regression checks

The tests load only local vendored JavaScript in a fresh headless Chromium-compatible browser; all page network requests are blocked. No ASP.NET host, database, credentials or deployment is required.

Requirements: Node 24 and the isolated, locked Playwright 1.62.1 test dependency. Install it with `npm ci --prefix tests --ignore-scripts`, then set `BROWSER_EXECUTABLE` to an installed Chromium-compatible browser if available; otherwise install the Playwright Chromium browser from the tests directory. The CI workflow checks out only `wwwroot/` and `tests/`, prefers a runner-installed browser, and falls back to the official Playwright Chromium installer.

```powershell
$env:BROWSER_EXECUTABLE = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm --prefix tests test
```

The tests check both source and minified JavaScript independently, including normal, malformed and bounded long URL inputs, jQuery Unobtrusive required/email validation and selection of an element whose hash includes a literal backslash and other existing escaped punctuation.

## Vendor provenance

* jQuery Validation 1.23.0: official [release](https://github.com/jquery-validation/jquery-validation/releases/tag/1.23.0), `jquery-validation-1.23.0.zip`, SHA-256 `a562040fe393f76c82124f12a18e54d1dba6290a5c6f0c1534b0ea40159820d5`. The four `dist` JavaScript files are copied from the verified archive. MIT licensing is retained. See [upstream URL validator advisory](https://github.com/jquery-validation/jquery-validation/security/advisories/GHSA-ffmh-x56j-9rc3).
* Materialize 1.0.0: retain the existing MIT-licensed vendor files and add only backslash to the set of characters escaped by `M.escapeHash`, in both source and minified variants. This is a targeted correction, not an assertion that all vulnerabilities in this legacy version are resolved.

## Scope and pending validation

These checks cover the frontend source files only. The tracked `bin/` and `obj/` artifacts (including duplicate JavaScript and published `web.config`) remain unchanged. ASP.NET Core 5 runtime, a reproducible backend build/publish, header protection and regenerated output require separate validation. The official .NET 5 support ended in May 2022 and it is not installed on the test PC. Code scanning findings are not counted as closed until the relevant corrected source and artifacts are verified by GitHub.
