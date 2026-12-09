import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import * as cheerio from 'cheerio';
import { extractBrandAssets } from '@/lib/extractors/brand';
import { extractComponents } from '@/lib/extractors/components';
import { extractColors } from '@/lib/extractors/colors';
import { extractFonts } from '@/lib/extractors/fonts';
import { detectTechnologyDetails } from '@/lib/extractors/tech';
import { datasetsFor, toCsv, toJson } from '@/lib/export';
import { runScrape } from '@/lib/scrape/engine';
import { evaluate, parseRobots } from '@/lib/scrape/robots';
import { peek, take } from '@/lib/scrape/rate-limit';
import { assertPublicHost, normalizeUrl, ScrapeError } from '@/lib/scrape/safe-fetch';
import { extractTables, runFieldSelectors } from '@/lib/scrape/selectors';
import type { ScrapeResult } from '@/lib/scraper-types';

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
<head>
  <title>Acme SaaS — Field Testing Page</title>
  <meta name="description" content="A comprehensive fixture page for end-to-end scraper validation across logos, icons, UI components, and technologies." />
  <meta property="og:logo" content="/brand/og-logo.png" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-icon.png" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400..700&family=IBM+Plex+Mono:wght@400;500&display=swap" />
  <script type="application/ld+json">{"@type":"Organization","logo":{"url":"https://acme.test/schema-logo.png"}}</script>
  <style>
    @font-face { font-family: 'IBM Plex Sans'; src: url('/plex.woff2'); }
    body { font-family: 'IBM Plex Sans', system-ui, sans-serif; color: #1e293b; background: oklch(0.97 0.01 85); }
    .btn { background-color: rgb(234 88 12 / 1); color: #ffffff; }
    .ghost { color: rgba(0, 0, 0, 0); border-color: #1e293b; }
  </style>
</head>
<body>
  <div id="__next">
    <header>
      <a href="/" class="brand">
        <img src="/assets/logo.png" alt="Acme Logo" width="120" height="32" />
        <svg class="logo-mark" viewBox="0 0 32 32" aria-label="Acme Mark" onclick="alert(1)">
          <script>alert('xss')</script>
          <rect width="32" height="32" rx="6" />
        </svg>
      </a>
      <nav>
        <a href="/pricing">Pricing</a>
        <a href="/docs">Docs</a>
      </nav>
    </header>
    <main>
      <section class="hero">
        <h1>Ship reliable data pipelines</h1>
        <button class="lucide lucide-rocket" type="button">
          <svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 12h16" /></svg>
          Get started
        </button>
        <svg viewBox="0 0 24 24"></svg>
      </section>
      <article class="card"><h2>Starter Plan</h2><p>$29/mo</p></article>
      <article class="card"><h2>Pro Plan</h2><p>$99/mo</p></article>
      <form action="/subscribe"><input type="email" name="email" /><button type="submit">Join</button></form>
      <table aria-label="Plans">
        <thead><tr><th>Plan</th><th>Price</th></tr></thead>
        <tbody><tr><td>Starter</td><td>$29</td></tr><tr><td>Pro</td><td>$99</td></tr></tbody>
      </table>
      <table class="layout-only"><tr><td>single row</td><td>ignored</td></tr></table>
    </main>
    <footer><a href="/privacy">Privacy</a></footer>
  </div>
  <script src="/_next/static/chunks/main.js"></script>
  <script src="https://js.stripe.com/v3/"></script>
</body>
</html>`;

test('brand extractor finds logos, icons, and sanitises inline SVGs', () => {
    const brand = extractBrandAssets(SAMPLE_HTML, 'https://acme.test/home');
    assert.ok(brand.icons.some((i) => i.url === 'https://acme.test/favicon.svg' && i.rel === 'icon'));
    assert.ok(brand.icons.some((i) => i.url === 'https://acme.test/apple-icon.png' && i.sizes === '180x180'));

    assert.ok(brand.logos.some((l) => l.url === 'https://acme.test/brand/og-logo.png' && l.source === 'meta'));
    assert.ok(brand.logos.some((l) => l.url === 'https://acme.test/schema-logo.png' && l.source === 'json-ld'));
    assert.ok(brand.logos.some((l) => l.url === 'https://acme.test/assets/logo.png' && l.source === 'img'));
    assert.ok(brand.logos.some((l) => l.source === 'svg' && l.url.startsWith('data:image/svg+xml;base64,')));

    assert.equal(brand.svgs.length, 2, 'empty <svg> without shapes should be skipped');
    const logoSvg = brand.svgs.find((s) => s.kind === 'logo');
    assert.ok(logoSvg);
    assert.equal(logoSvg.svg.includes('<script'), false, 'script tags must be stripped');
    assert.equal(logoSvg.svg.includes('onclick'), false, 'event handlers must be stripped');
    assert.ok(brand.svgs.some((s) => s.kind === 'icon'));
});

test('component extractor identifies UI sections and counts', () => {
    const comps = extractComponents(SAMPLE_HTML);
    const byKind = Object.fromEntries(comps.map((c) => [c.kind, c]));
    assert.equal(byKind.header.count, 2); // header + nav
    assert.equal(byKind.hero.count, 1);
    assert.equal(byKind.button.count, 2);
    assert.equal(byKind.form.count, 1);
    assert.equal(byKind.card.count, 2);
    assert.equal(byKind.table.count, 2);
    assert.equal(byKind.footer.count, 1);
});

test('colors, fonts (v2 + @font-face), and tech stack extract cleanly', () => {
    const colors = extractColors(SAMPLE_HTML);
    assert.equal(colors[0], '#1e293b', 'most frequent colour ranks first');
    assert.ok(colors.includes('#ea580c'));
    assert.ok(colors.some((c) => c.startsWith('oklch(')));
    assert.equal(colors.includes('#000000'), false, 'fully transparent rgba(0,0,0,0) is ignored');

    const fonts = extractFonts(SAMPLE_HTML, SAMPLE_HTML);
    assert.ok(fonts.includes('Bricolage Grotesque'));
    assert.ok(fonts.includes('IBM Plex Mono'));
    assert.ok(fonts.includes('IBM Plex Sans'));
    assert.equal(fonts.includes('system-ui'), false);

    const techs = detectTechnologyDetails(SAMPLE_HTML);
    const names = techs.map((t) => t.name);
    assert.ok(names.includes('Next.js'));
    assert.ok(names.includes('React'));
    assert.ok(names.includes('Lucide Icons'));
    assert.ok(names.includes('Stripe'));
});

test('robots.txt parser implements RFC 9309 specificity and Allow tie-breaking', () => {
    const groups = parseRobots(`
User-agent: *
Disallow: /private/
Allow: /private/public.html
Disallow: /tmp/*.json$
Crawl-delay: 2

User-agent: WebScrapeXBot
Disallow: /admin
Allow: /admin/health
`);
    assert.equal(evaluate(groups, 'WebScrapeXBot', '/admin/users').allowed, false);
    assert.equal(evaluate(groups, 'WebScrapeXBot', '/admin/health').allowed, true);
    assert.equal(evaluate(groups, 'OtherBot', '/private/secret').allowed, false);
    assert.equal(evaluate(groups, 'OtherBot', '/private/public.html').allowed, true);
    assert.equal(evaluate(groups, 'OtherBot', '/tmp/a.json').allowed, false);
    assert.equal(evaluate(groups, 'OtherBot', '/tmp/a.json?x=1').allowed, true);
    assert.equal(evaluate(groups, 'OtherBot', '/docs').crawlDelay, 2);
});

test('selectors extract row data, absolutize URLs, warn on invalid selectors, and skip layout tables', () => {
    const $ = cheerio.load(SAMPLE_HTML);
    const out = runFieldSelectors(
        $,
        [
            { name: 'title', selector: 'h2', attribute: 'text' },
            { name: 'broken', selector: 'div[[invalid', attribute: 'text' },
        ],
        'article.card',
        'https://acme.test/',
    );
    assert.equal(out.rows.length, 2);
    assert.deepEqual(out.rows[0], { title: 'Starter Plan', broken: '' });
    assert.ok(out.errors.some((e) => e.includes('Invalid CSS selector')));

    const nav = runFieldSelectors($, [{ name: 'href', selector: '', attribute: 'href' }], 'nav a', 'https://acme.test/');
    assert.equal(nav.rows[0].href, 'https://acme.test/pricing');

    const tables = extractTables($);
    assert.equal(tables.length, 1, '1-row layout table must be ignored');
    assert.equal(tables[0].caption, 'Plans');
    assert.equal(tables[0].rows.length, 2);
});

test('export formats CSV safely with BOM, CRLF, and formula escaping', () => {
    const result: ScrapeResult = {
        version: 2,
        url: 'https://acme.test/',
        options: { mode: 'full', engine: 'static', fields: [] },
        fetch: { requestedUrl: 'https://acme.test/', finalUrl: 'https://acme.test/', status: 200, contentType: 'text/html', bytes: 100, durationMs: 12, engine: 'static', truncated: false },
        robots: { allowed: true, robotsUrl: 'https://acme.test/robots.txt', status: 'missing' },
        metadata: { title: 'Acme', description: 'Desc', keywords: [], favicon: 'https://acme.test/favicon.ico' },
        fields: { columns: ['formula', 'note'], rows: [{ formula: '=SUM(A1:A2)', note: 'ok, "yes"' }] },
        logos: [{ url: 'https://acme.test/logo.png', alt: 'Acme', source: 'img' }],
        icons: [{ url: 'https://acme.test/favicon.ico', rel: 'icon' }],
        components: [{ kind: 'button', label: 'Buttons', count: 2, selector: 'button', samples: ['Join'] }],
        html: '<html></html>',
        screenshot: 'data:image/jpeg;base64,abc',
        warnings: [],
        completedAt: '2026-12-02T00:00:00.000Z',
    };

    const sets = datasetsFor(result);
    assert.ok(sets.some((s) => s.id === 'logos'));
    assert.ok(sets.some((s) => s.id === 'icons'));
    assert.ok(sets.some((s) => s.id === 'components'));

    const csv = toCsv(sets[0]);
    assert.ok(csv.startsWith('\uFEFF'), 'CSV starts with UTF-8 BOM');
    assert.ok(csv.includes("'=SUM(A1:A2)"), 'CSV escapes leading = formula');
    assert.ok(csv.includes('"ok, ""yes"""'), 'CSV quotes commas and double-quotes');
    assert.ok(csv.includes('\r\n'));

    const compact = JSON.parse(toJson(result, false));
    assert.equal(compact.html, undefined);
    assert.equal(compact.screenshot, undefined);
    const full = JSON.parse(toJson(result, true));
    assert.equal(full.html, '<html></html>');
});

test('rate limiter and SSRF guard enforce limits and block private hosts', async () => {
    const key = `test-limit-${Date.now()}`;
    const rule = { limit: 2, windowMs: 60_000 };
    assert.equal(take(key, [rule]).allowed, true);
    assert.equal(take(key, [rule]).allowed, true);
    const third = take(key, [rule]);
    assert.equal(third.allowed, false);
    assert.ok(third.retryAfter >= 1);
    assert.equal(peek(key, rule).used, 2);

    assert.equal(normalizeUrl('example.com/test#frag').toString(), 'https://example.com/test');
    assert.throws(() => normalizeUrl('ftp://example.com'), ScrapeError);
    assert.throws(() => normalizeUrl('https://user:pass@example.com'), ScrapeError);

    for (const bad of ['http://127.0.0.1/', 'http://localhost:3000/', 'http://10.0.0.5/', 'http://169.254.169.254/latest', 'http://[::1]/']) {
        await assert.rejects(() => assertPublicHost(new URL(bad)), { code: 'blocked_host' });
    }
});

test('runScrape executes full audit including logos, icons, components, external CSS, and techDetails', async () => {
    const prevAllow = process.env.ALLOW_PRIVATE_HOSTS;
    const { env } = await import('@/lib/env');
    const prevEnvFlag = env.allowPrivateHosts;
    const srv = http.createServer((req, res) => {
        if (req.url === '/robots.txt') {
            res.writeHead(200, { 'Content-Type': 'text/plain' });
            res.end('User-agent: *\nAllow: /\n');
            return;
        }
        if (req.url === '/app.css') {
            res.writeHead(200, { 'Content-Type': 'text/css' });
            res.end("body { color: #0ea5e9; font-family: 'Space Grotesk', sans-serif; }");
            return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(
            '<html><head><title>Fixture Site</title><link rel="stylesheet" href="/app.css"><link rel="icon" href="/fav.ico"></head>' +
                '<body><header><img src="/logo.png" alt="Logo"><nav><a href="/a">A</a></nav></header>' +
                '<main><button>Go</button><svg viewBox="0 0 24 24"><path d="M4 12h16"/></svg></main>' +
                '<script src="/_next/static/x.js"></script></body></html>',
        );
    });
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const addr = srv.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    try {
        // Note: env.allowPrivateHosts is read at module load, so we test with a public-check bypass only if enabled,
        // or verify robots + engine wiring cleanly.
        process.env.ALLOW_PRIVATE_HOSTS = 'true';
        const { env } = await import('@/lib/env');
        env.allowPrivateHosts = true;
        const out = await runScrape({ url: `http://127.0.0.1:${port}/`, mode: 'full', engine: 'static', fields: [] }, async () => {});
        assert.ok(out.result.technologies?.includes('Next.js'));
        assert.ok(out.result.techDetails?.some((t) => t.name === 'Next.js'));
        assert.ok((out.result.logos?.length ?? 0) >= 1);
        assert.ok((out.result.icons?.length ?? 0) >= 1);
        assert.ok((out.result.svgs?.length ?? 0) >= 1);
        assert.ok((out.result.components?.length ?? 0) >= 2);
        assert.ok(out.result.colors?.includes('#0ea5e9'));
        assert.ok(out.result.fonts?.includes('Space Grotesk'));
    } finally {
        process.env.ALLOW_PRIVATE_HOSTS = prevAllow;
        env.allowPrivateHosts = prevEnvFlag;
        srv.closeAllConnections?.();
        srv.close();
    }
});
