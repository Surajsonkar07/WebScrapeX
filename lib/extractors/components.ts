import * as cheerio from 'cheerio';
import type { DetectedComponent } from '@/lib/scraper-types';

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

interface ComponentSpec {
    kind: string;
    label: string;
    selector: string;
    sampleFrom: ($: cheerio.CheerioAPI, el: cheerio.Cheerio<never>) => string;
}

const SPECS: ComponentSpec[] = [
    {
        kind: 'header',
        label: 'Header & Navigation',
        selector: 'header, nav, [role="navigation"]',
        sampleFrom: ($, el) => {
            const links = el.find('a').slice(0, 5).toArray().map((a) => clean($(a).text())).filter(Boolean);
            return links.join(' · ').slice(0, 90);
        },
    },
    {
        kind: 'hero',
        label: 'Hero / Feature Banner',
        selector: '[class*="hero" i], [id*="hero" i], [class*="banner" i], main > section:first-of-type',
        sampleFrom: ($, el) => clean(el.find('h1, h2').first().text()).slice(0, 90),
    },
    {
        kind: 'button',
        label: 'Buttons & CTAs',
        selector: 'button, a[role="button"], input[type="submit"], a[class*="btn" i], a[class*="button" i]',
        sampleFrom: ($, el) => clean(el.text() || el.attr('value') || el.attr('aria-label') || '').slice(0, 50),
    },
    {
        kind: 'form',
        label: 'Forms & Inputs',
        selector: 'form',
        sampleFrom: ($, el) => {
            const action = el.attr('action') || 'inline form';
            const inputs = el.find('input:not([type="hidden"]), textarea, select').length;
            return `${action} (${inputs} field${inputs === 1 ? '' : 's'})`;
        },
    },
    {
        kind: 'card',
        label: 'Cards & Articles',
        selector: 'article, [class*="card" i], [class*="tile" i]',
        sampleFrom: ($, el) => clean(el.find('h2, h3, h4, strong').first().text() || el.text()).slice(0, 70),
    },
    {
        kind: 'table',
        label: 'Data Tables',
        selector: 'table',
        sampleFrom: ($, el) => {
            const rows = el.find('tr').length;
            const cap = clean(el.find('caption').first().text() || el.attr('aria-label') || '');
            return cap ? `${cap} (${rows} rows)` : `${rows} rows`;
        },
    },
    {
        kind: 'dialog',
        label: 'Dialogs & Modals',
        selector: 'dialog, [role="dialog"], [aria-modal="true"]',
        sampleFrom: ($, el) => clean(el.attr('aria-label') || el.find('h2,h3').first().text() || 'Modal dialog').slice(0, 60),
    },
    {
        kind: 'media',
        label: 'Media & Embeds',
        selector: 'video, audio, iframe, picture',
        sampleFrom: ($, el) => el.prop('tagName')?.toLowerCase() + (el.attr('src') ? `: ${el.attr('src')?.slice(0, 50)}` : ''),
    },
    {
        kind: 'accordion',
        label: 'Accordions / FAQ',
        selector: 'details, [class*="faq" i], [class*="accordion" i]',
        sampleFrom: ($, el) => clean(el.find('summary, h3, h4, button').first().text()).slice(0, 70),
    },
    {
        kind: 'footer',
        label: 'Footer',
        selector: 'footer, [role="contentinfo"]',
        sampleFrom: ($, el) => {
            const links = el.find('a').length;
            return `${links} link${links === 1 ? '' : 's'}`;
        },
    },
];

/**
 * Analyzes structural UI components present on the page (headers, buttons, forms, cards, etc.).
 */
export function extractComponents(html: string): DetectedComponent[] {
    const $ = cheerio.load(html);
    const results: DetectedComponent[] = [];

    for (const spec of SPECS) {
        const matches = $(spec.selector);
        if (!matches.length) continue;

        const samples = new Set<string>();
        matches.slice(0, 12).each((_, el) => {
            if (samples.size >= 4) return;
            const s = spec.sampleFrom($, $(el) as cheerio.Cheerio<never>);
            if (s) samples.add(s);
        });

        results.push({
            kind: spec.kind,
            label: spec.label,
            count: matches.length,
            selector: spec.selector,
            samples: [...samples],
        });
    }

    return results;
}
