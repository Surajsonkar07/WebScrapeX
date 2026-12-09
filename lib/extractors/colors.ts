import tinycolor from 'tinycolor2';

/**
 * Extracts and ranks the most prominent colours from CSS/HTML (hex, rgb/rgba, hsl/hsla, oklch).
 */
export function extractColors(cssContent: string): string[] {
    const hexPattern = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
    const rgbPattern = /rgba?\(\s*\d{1,3}(?:\s*,\s*|\s+)\d{1,3}(?:\s*,\s*|\s+)\d{1,3}(?:\s*(?:,|\/)\s*[0-9.]+%?)?\s*\)/g;
    const hslPattern = /hsla?\(\s*\d{1,3}(?:deg|rad|turn)?(?:\s*,\s*|\s+)\d{1,3}%(?:\s*,\s*|\s+)\d{1,3}%(?:\s*(?:,|\/)\s*[0-9.]+%?)?\s*\)/g;
    const oklchPattern = /oklch\(\s*[0-9.]+%?\s+[0-9.]+\s+[0-9.]+(?:\s*\/\s*[0-9.]+%?)?\s*\)/g;

    const counts = new Map<string, number>();

    const addNormalized = (key: string) => {
        counts.set(key, (counts.get(key) ?? 0) + 1);
    };

    const matches = [
        ...(cssContent.match(hexPattern) || []),
        ...(cssContent.match(rgbPattern) || []),
        ...(cssContent.match(hslPattern) || []),
    ];

    for (const match of matches) {
        // Normalize CSS Color 4 space syntax (`rgb(10 20 30 / 0.5)`) so tinycolor parses it reliably.
        const cleaned = match.replace(/\s*\/\s*/g, ', ').replace(/(\d+%?)\s+(?=\d)/g, '$1, ');
        const color = tinycolor(cleaned);
        if (color.isValid() && color.getAlpha() > 0.05) {
            addNormalized(color.toHexString());
        }
    }

    for (const m of cssContent.match(oklchPattern) || []) {
        addNormalized(m.replace(/\s+/g, ' ').trim());
    }

    return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([color]) => color)
        .slice(0, 25);
}
