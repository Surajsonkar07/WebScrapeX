const GENERIC_FAMILIES = new Set([
    'inherit',
    'initial',
    'unset',
    'revert',
    'serif',
    'sans-serif',
    'monospace',
    'cursive',
    'fantasy',
    'system-ui',
    '-apple-system',
    'blinkmacsystemfont',
    'segoe ui',
    'ui-sans-serif',
    'ui-serif',
    'ui-monospace',
    'ui-rounded',
    'emoji',
    'math',
    'fangsong',
]);

function addFont(fonts: Set<string>, raw: string) {
    const cleaned = raw.trim().replace(/^['"]|['"]$/g, '').trim();
    if (!cleaned || cleaned.length < 2) return;
    if (/^(var\(|env\()/i.test(cleaned)) return;
    if (GENERIC_FAMILIES.has(cleaned.toLowerCase())) return;
    fonts.add(cleaned);
}

/**
 * Extracts declared font families from Google Fonts v1/v2 links, @font-face rules, and CSS font-family properties.
 */
export function extractFonts(cssContent: string, htmlContent: string = ''): string[] {
    const fonts = new Set<string>();
    const combined = `${htmlContent}\n${cssContent}`;

    // 1. Google Fonts v1 (`|`) and v2 (repeated `family=Name:wght@...` params)
    const googleFontPattern = /https:\/\/fonts\.googleapis\.com\/css2?\?([^"'>\s)]+)/g;
    let gfMatch: RegExpExecArray | null;
    while ((gfMatch = googleFontPattern.exec(combined)) !== null) {
        const query = gfMatch[1].replace(/&amp;/g, '&');
        const params = new URLSearchParams(query);
        for (const fam of params.getAll('family')) {
            for (const part of fam.split('|')) {
                const name = part.split(':')[0]?.replace(/\+/g, ' ');
                if (name) addFont(fonts, name);
            }
        }
    }

    // 2. @font-face blocks (supports multi-word names like 'IBM Plex Sans')
    const fontFaceBlocks = cssContent.match(/@font-face\s*\{[^}]*\}/g) || [];
    for (const block of fontFaceBlocks) {
        const m = block.match(/font-family:\s*['"]?([^;'"}\n]+)['"]?/i);
        if (m?.[1]) addFont(fonts, m[1]);
    }

    // 3. font-family declarations (inspect fallbacks too until first non-generic family)
    const fontFamilyPattern = /font-family:\s*([^;!}\n]+)/gi;
    let match: RegExpExecArray | null;
    while ((match = fontFamilyPattern.exec(cssContent)) !== null) {
        for (const candidate of match[1].split(',')) {
            addFont(fonts, candidate);
        }
    }

    return Array.from(fonts).slice(0, 30);
}
