import * as cheerio from 'cheerio';
import type { AnyNode } from 'domhandler';
import type { BrandLogo, ExtractedSvg, SiteIcon } from '@/lib/scraper-types';

function absolutize(raw: string | undefined, baseUrl: string): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed || /^javascript:/i.test(trimmed)) return null;
    if (trimmed.startsWith('data:image/')) return trimmed;
    try {
        const u = new URL(trimmed, baseUrl);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
        return u.toString();
    } catch {
        return null;
    }
}

function sanitizeSvg($: cheerio.CheerioAPI, node: AnyNode): string | null {
    const clone = cheerio.load($.html(node) ?? '', { xml: false });
    const root = clone('svg').first();
    if (!root.length) return null;

    root.find('script,foreignObject,iframe,object,embed').remove();
    root.find('*').addBack().each((_, el) => {
        const elem = clone(el);
        const attribs = (el as { attribs?: Record<string, string> }).attribs;
        if (!attribs) return;
        for (const [k, v] of Object.entries(attribs)) {
            if (/^on/i.test(k) || ((k === 'href' || k === 'xlink:href') && /^\s*(javascript|vbscript):/i.test(v))) {
                elem.removeAttr(k);
            }
        }
    });

    if (!root.attr('xmlns')) root.attr('xmlns', 'http://www.w3.org/2000/svg');
    const out = clone.html(root)?.trim();
    if (!out || out.length > 24_000) return null;
    if (!/<(path|circle|rect|polygon|polyline|line|ellipse|text|use)\b/i.test(out)) return null;
    return out;
}

function jsonLdLogos($: cheerio.CheerioAPI): string[] {
    const found: string[] = [];
    $('script[type="application/ld+json"]').each((_, el) => {
        const text = $(el).text().trim();
        if (!text) return;
        try {
            const parsed = JSON.parse(text);
            const visit = (node: unknown) => {
                if (!node || typeof node !== 'object') return;
                if (Array.isArray(node)) {
                    node.forEach(visit);
                    return;
                }
                const rec = node as Record<string, unknown>;
                if (rec.logo) {
                    if (typeof rec.logo === 'string') found.push(rec.logo);
                    else if (typeof rec.logo === 'object' && rec.logo !== null) {
                        const logoObj = rec.logo as Record<string, unknown>;
                        if (typeof logoObj.url === 'string') found.push(logoObj.url);
                        else if (typeof logoObj.contentUrl === 'string') found.push(logoObj.contentUrl);
                    }
                }
                Object.values(rec).forEach((v) => {
                    if (v && typeof v === 'object') visit(v);
                });
            };
            visit(parsed);
        } catch {
            /* ignore invalid JSON-LD */
        }
    });
    return found;
}

export interface BrandExtraction {
    logos: BrandLogo[];
    icons: SiteIcon[];
    svgs: ExtractedSvg[];
}

/**
 * Extracts site logos, link/meta icons, and sanitized inline SVG assets from HTML.
 */
export function extractBrandAssets(html: string, baseUrl: string): BrandExtraction {
    const $ = cheerio.load(html);

    // 1. Site icons (favicons, apple-touch-icon, mask-icon, TileImage)
    const iconsMap = new Map<string, SiteIcon>();
    $('link[rel]').each((_, el) => {
        const rel = ($(el).attr('rel') ?? '').trim().toLowerCase();
        if (!/\b(icon|apple-touch-icon|apple-touch-icon-precomposed|mask-icon|fluid-icon|shortcut)\b/.test(rel)) return;
        const abs = absolutize($(el).attr('href'), baseUrl);
        if (!abs || iconsMap.has(abs)) return;
        iconsMap.set(abs, {
            url: abs,
            rel,
            sizes: $(el).attr('sizes')?.trim() || undefined,
            type: $(el).attr('type')?.trim() || undefined,
        });
    });

    const tile = absolutize($('meta[name="msapplication-TileImage"]').attr('content'), baseUrl);
    if (tile && !iconsMap.has(tile)) {
        iconsMap.set(tile, { url: tile, rel: 'msapplication-TileImage' });
    }

    // 2. Brand logos (meta, JSON-LD, header/nav/logo images, inline SVG logos)
    const logosMap = new Map<string, BrandLogo>();
    const addLogo = (rawUrl: string | undefined, alt: string, source: BrandLogo['source'], selector?: string) => {
        const abs = absolutize(rawUrl, baseUrl);
        if (!abs || logosMap.has(abs)) return;
        logosMap.set(abs, { url: abs, alt: alt.trim() || 'Site logo', source, selector });
    };

    addLogo($('meta[property="og:logo"]').attr('content'), 'Open Graph logo', 'meta', 'meta[property="og:logo"]');
    addLogo($('meta[name="logo"]').attr('content'), 'Meta logo', 'meta', 'meta[name="logo"]');
    for (const u of jsonLdLogos($)) {
        addLogo(u, 'Schema.org logo', 'json-ld', 'script[type="application/ld+json"]');
    }

    const logoImgSelectors = [
        'header img[class*="logo" i]',
        'header img[alt*="logo" i]',
        'nav img[class*="logo" i]',
        'a[class*="brand" i] img',
        'a[class*="logo" i] img',
        'a[href="/"] img',
        'img[class*="logo" i]',
        'img[id*="logo" i]',
        'img[alt*="logo" i]',
        'img[src*="logo" i]',
    ];
    for (const sel of logoImgSelectors) {
        $(sel).slice(0, 6).each((_, img) => {
            const w = Number($(img).attr('width'));
            const h = Number($(img).attr('height'));
            if ((w > 0 && w <= 2) || (h > 0 && h <= 2)) return;
            const src = $(img).attr('src') || $(img).attr('data-src');
            addLogo(src, $(img).attr('alt') ?? $(img).attr('title') ?? 'Brand logo', 'img', sel);
        });
    }

    // 3. Inline SVGs (logos, icons, illustrations)
    const svgs: ExtractedSvg[] = [];
    const seenSvg = new Set<string>();
    $('svg').each((idx, el) => {
        if (svgs.length >= 60) return;
        const clean = sanitizeSvg($, el);
        if (!clean || seenSvg.has(clean)) return;
        seenSvg.add(clean);

        const node = $(el);
        const cls = (node.attr('class') ?? '').toLowerCase();
        const idAttr = (node.attr('id') ?? '').toLowerCase();
        const aria = node.attr('aria-label')?.trim() || node.find('title').first().text().trim();
        const parentHref = node.closest('a').attr('href') ?? '';
        const parentCls = (node.closest('a,div,span').attr('class') ?? '').toLowerCase();
        const inHeaderOrNav = node.closest('header, nav').length > 0;

        const wAttr = parseFloat(node.attr('width') ?? '');
        const hAttr = parseFloat(node.attr('height') ?? '');
        const viewBox = node.attr('viewBox')?.trim() || undefined;
        let vbWidth = 0;
        let vbHeight = 0;
        if (viewBox) {
            const parts = viewBox.split(/[\s,]+/).map(Number);
            if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3])) {
                vbWidth = parts[2];
                vbHeight = parts[3];
            }
        }
        const maxDim = Math.max(Number.isFinite(wAttr) ? wAttr : 0, Number.isFinite(hAttr) ? hAttr : 0, vbWidth, vbHeight);

        const looksLikeLogo =
            /logo|brand|wordmark/.test(cls) ||
            /logo|brand|wordmark/.test(idAttr) ||
            /logo|brand/.test(parentCls) ||
            (inHeaderOrNav && (parentHref === '/' || parentHref === baseUrl || /logo|brand/i.test(aria ?? '')));

        const kind: ExtractedSvg['kind'] = looksLikeLogo ? 'logo' : maxDim > 120 ? 'illustration' : 'icon';
        const label = aria || node.closest('a,button').text().replace(/\s+/g, ' ').trim().slice(0, 60) || undefined;

        svgs.push({
            id: `svg-${idx + 1}`,
            svg: clean,
            viewBox,
            label: label || undefined,
            kind,
            bytes: Buffer.byteLength(clean, 'utf8'),
        });

        if (kind === 'logo' && logosMap.size < 16) {
            const dataUrl = `data:image/svg+xml;base64,${Buffer.from(clean, 'utf8').toString('base64')}`;
            if (!logosMap.has(dataUrl)) {
                logosMap.set(dataUrl, { url: dataUrl, alt: label || 'Inline SVG logo', source: 'svg', selector: idAttr ? `svg#${idAttr}` : 'header svg' });
            }
        }
    });

    return {
        logos: [...logosMap.values()].slice(0, 20),
        icons: [...iconsMap.values()].slice(0, 24),
        svgs,
    };
}
