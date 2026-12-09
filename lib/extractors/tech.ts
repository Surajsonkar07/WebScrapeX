import * as cheerio from 'cheerio';
import type { TechDetail } from '@/lib/scraper-types';

export interface DetectedTech {
    name: string;
    version?: string;
}

interface Signature {
    name: string;
    category: string;
    test: (ctx: { $: cheerio.CheerioAPI; html: string; css: string; generator: string; scripts: string[]; links: string[] }) => boolean;
}

const SIGNATURES: Signature[] = [
    // Frameworks
    {
        name: 'Next.js',
        category: 'Framework',
        test: ({ $, html, scripts }) =>
            scripts.some((s) => s.includes('/_next/static') || s.includes('/_next/')) ||
            $('div#__next').length > 0 ||
            html.includes('__next_data__') ||
            html.includes('__next_f') ||
            html.includes('next-head-count'),
    },
    {
        name: 'React',
        category: 'Framework',
        test: ({ $, html, scripts }) =>
            scripts.some((s) => s.includes('react.production') || s.includes('react.development') || s.includes('react-dom') || s.includes('/_next/')) ||
            html.includes('data-reactroot') ||
            $('[data-reactroot]').length > 0 ||
            $('div#__next').length > 0,
    },
    {
        name: 'Vue.js',
        category: 'Framework',
        test: ({ html, scripts }) =>
            /data-v-[0-9a-f]{6,}/i.test(html) ||
            html.includes('__vue__') ||
            scripts.some((s) => /\bvue(?:\.runtime)?(?:\.global)?(?:\.prod)?\.js\b/.test(s)),
    },
    {
        name: 'Nuxt',
        category: 'Framework',
        test: ({ $, html, scripts }) =>
            $('div#__nuxt').length > 0 || html.includes('__nuxt_data__') || scripts.some((s) => s.includes('/_nuxt/')),
    },
    {
        name: 'Svelte',
        category: 'Framework',
        test: ({ html, scripts }) =>
            /class="[^"]*\bsvelte-[a-z0-9]+/.test(html) || html.includes('__sveltekit') || scripts.some((s) => s.includes('/_app/immutable/')),
    },
    {
        name: 'Astro',
        category: 'Framework',
        test: ({ html, generator, scripts }) =>
            generator.includes('astro') || html.includes('astro-island') || scripts.some((s) => s.includes('/_astro/')),
    },
    {
        name: 'Remix',
        category: 'Framework',
        test: ({ html }) => html.includes('__remixcontext') || html.includes('__remixmanifest'),
    },
    {
        name: 'Angular',
        category: 'Framework',
        test: ({ $, html }) => $('[ng-version]').length > 0 || html.includes('_ngcontent-') || html.includes('ng-app='),
    },
    {
        name: 'Gatsby',
        category: 'Framework',
        test: ({ $, generator }) => $('div#___gatsby').length > 0 || generator.includes('gatsby'),
    },
    {
        name: 'Alpine.js',
        category: 'Framework',
        test: ({ html, scripts }) => /\bx-(?:data|show|bind|on|model)=/.test(html) || scripts.some((s) => s.includes('alpinejs')),
    },
    {
        name: 'HTMX',
        category: 'Framework',
        test: ({ html, scripts }) => /\bhx-(?:get|post|swap|target)=/.test(html) || scripts.some((s) => s.includes('htmx.org')),
    },
    {
        name: 'jQuery',
        category: 'Framework',
        test: ({ scripts }) => scripts.some((s) => /jquery(?:-\d+\.\d+\.\d+)?(?:\.min)?\.js/.test(s)),
    },

    // Styling & UI
    {
        name: 'Tailwind CSS',
        category: 'Styling & UI',
        test: ({ css, html, scripts }) =>
            css.includes('--tw-') ||
            scripts.some((s) => s.includes('cdn.tailwindcss.com')) ||
            (/\b(?:flex|grid|items-center|justify-between)\b/.test(html) && /\b(?:px-\d|py-\d|text-(?:sm|base|lg)|bg-\[)/.test(html)),
    },
    {
        name: 'Bootstrap',
        category: 'Styling & UI',
        test: ({ links, scripts, css }) =>
            links.some((l) => l.includes('bootstrap')) || scripts.some((s) => s.includes('bootstrap')) || css.includes('--bs-'),
    },
    {
        name: 'Radix UI',
        category: 'Styling & UI',
        test: ({ html }) => html.includes('data-radix-') || html.includes('radix-themes'),
    },
    {
        name: 'Material UI',
        category: 'Styling & UI',
        test: ({ html, css }) => /\bmuibox-root\b|\bmuibuttonbase-root\b/.test(html) || css.includes('.muitypography'),
    },
    {
        name: 'Chakra UI',
        category: 'Styling & UI',
        test: ({ html, css }) => html.includes('chakra-ui') || css.includes('--chakra-'),
    },

    // Icons & Animation
    {
        name: 'Lucide Icons',
        category: 'Icons & Motion',
        test: ({ html, scripts }) => html.includes('class="lucide ') || html.includes('lucide-') || scripts.some((s) => s.includes('lucide')),
    },
    {
        name: 'Font Awesome',
        category: 'Icons & Motion',
        test: ({ links, scripts, html }) =>
            links.some((l) => l.includes('font-awesome') || l.includes('fontawesome')) ||
            scripts.some((s) => s.includes('fontawesome')) ||
            /\bfa-(?:solid|regular|brands|icon)\b/.test(html),
    },
    {
        name: 'GSAP',
        category: 'Icons & Motion',
        test: ({ scripts }) => scripts.some((s) => s.includes('gsap') || s.includes('scrolltrigger')),
    },
    {
        name: 'Three.js',
        category: 'Icons & Motion',
        test: ({ scripts }) => scripts.some((s) => s.includes('three.min.js') || s.includes('three.module')),
    },
    {
        name: 'Lottie',
        category: 'Icons & Motion',
        test: ({ html, scripts }) => html.includes('<lottie-player') || scripts.some((s) => s.includes('lottie')),
    },

    // CMS & E-commerce
    {
        name: 'WordPress',
        category: 'CMS & Commerce',
        test: ({ html, generator }) =>
            html.includes('/wp-content/') || html.includes('/wp-includes/') || generator.includes('wordpress'),
    },
    {
        name: 'Shopify',
        category: 'CMS & Commerce',
        test: ({ html, scripts, links }) =>
            html.includes('cdn.shopify.com') ||
            html.includes('shopify-section') ||
            scripts.some((s) => s.includes('shopify')) ||
            links.some((l) => l.includes('cdn.shopify.com')),
    },
    {
        name: 'Webflow',
        category: 'CMS & Commerce',
        test: ({ html, generator }) => html.includes('data-wf-page') || html.includes('website-files.com') || generator.includes('webflow'),
    },
    {
        name: 'Framer',
        category: 'CMS & Commerce',
        test: ({ html, generator }) => html.includes('framerusercontent.com') || html.includes('data-framer-') || generator.includes('framer'),
    },
    {
        name: 'Wix',
        category: 'CMS & Commerce',
        test: ({ html, generator }) => html.includes('wixstatic.com') || generator.includes('wix.com'),
    },
    {
        name: 'Squarespace',
        category: 'CMS & Commerce',
        test: ({ html, generator }) => html.includes('squarespace.com') || html.includes('static1.squarespace') || generator.includes('squarespace'),
    },
    {
        name: 'Ghost',
        category: 'CMS & Commerce',
        test: ({ generator, html }) => generator.includes('ghost') || html.includes('ghost-portal'),
    },
    {
        name: 'WooCommerce',
        category: 'CMS & Commerce',
        test: ({ html }) => html.includes('woocommerce'),
    },

    // Analytics & Tagging
    {
        name: 'Google Tag Manager',
        category: 'Analytics',
        test: ({ html, scripts }) => html.includes('googletagmanager.com/gtm.js') || scripts.some((s) => s.includes('googletagmanager.com/gtm.js')),
    },
    {
        name: 'Google Analytics',
        category: 'Analytics',
        test: ({ html, scripts }) =>
            html.includes('google-analytics.com') ||
            html.includes('googletagmanager.com/gtag/js') ||
            scripts.some((s) => s.includes('gtag/js') || s.includes('google-analytics.com')),
    },
    {
        name: 'Plausible',
        category: 'Analytics',
        test: ({ scripts }) => scripts.some((s) => s.includes('plausible.io')),
    },
    {
        name: 'PostHog',
        category: 'Analytics',
        test: ({ html, scripts }) => html.includes('posthog') || scripts.some((s) => s.includes('posthog')),
    },
    {
        name: 'Hotjar',
        category: 'Analytics',
        test: ({ html, scripts }) => html.includes('static.hotjar.com') || scripts.some((s) => s.includes('hotjar')),
    },
    {
        name: 'Meta Pixel',
        category: 'Analytics',
        test: ({ html, scripts }) => html.includes('connect.facebook.net') && html.includes('fbq(') || scripts.some((s) => s.includes('fbevents.js')),
    },
    {
        name: 'Microsoft Clarity',
        category: 'Analytics',
        test: ({ html, scripts }) => html.includes('clarity.ms/tag') || scripts.some((s) => s.includes('clarity.ms')),
    },

    // Auth, Backend & Payments
    {
        name: 'Stripe',
        category: 'Payments & Backend',
        test: ({ scripts }) => scripts.some((s) => s.includes('js.stripe.com')),
    },
    {
        name: 'Razorpay',
        category: 'Payments & Backend',
        test: ({ scripts }) => scripts.some((s) => s.includes('checkout.razorpay.com')),
    },
    {
        name: 'Supabase',
        category: 'Payments & Backend',
        test: ({ html, scripts }) => html.includes('supabase.co') || scripts.some((s) => s.includes('supabase')),
    },
    {
        name: 'Firebase',
        category: 'Payments & Backend',
        test: ({ scripts }) => scripts.some((s) => s.includes('firebasejs') || s.includes('gstatic.com/firebasejs')),
    },
    {
        name: 'Clerk',
        category: 'Payments & Backend',
        test: ({ html, scripts }) => html.includes('clerk.accounts') || scripts.some((s) => s.includes('clerk')),
    },

    // Hosting & Security
    {
        name: 'Cloudflare',
        category: 'Edge & Hosting',
        test: ({ html, scripts }) =>
            html.includes('cdn-cgi/') || scripts.some((s) => s.includes('challenges.cloudflare.com') || s.includes('static.cloudflareinsights.com')),
    },
    {
        name: 'Vercel',
        category: 'Edge & Hosting',
        test: ({ html, scripts }) => html.includes('vercel-insights') || html.includes('/_vercel/') || scripts.some((s) => s.includes('/_vercel/')),
    },
];

export function detectTechnologyDetails(html: string, cssContent: string = ''): TechDetail[] {
    const $ = cheerio.load(html);
    const htmlLower = html.toLowerCase();
    const cssLower = cssContent.toLowerCase();
    const generator = ($('meta[name="generator"]').attr('content') ?? '').toLowerCase();
    const scripts = $('script[src]').toArray().map((s) => ($(s).attr('src') ?? '').toLowerCase());
    const links = $('link[href]').toArray().map((l) => ($(l).attr('href') ?? '').toLowerCase());

    const found: TechDetail[] = [];
    const seen = new Set<string>();
    const ctx = { $, html: htmlLower, css: cssLower, generator, scripts, links };

    for (const sig of SIGNATURES) {
        if (!seen.has(sig.name) && sig.test(ctx)) {
            seen.add(sig.name);
            found.push({ name: sig.name, category: sig.category });
        }
    }
    return found;
}

export function detectTechnologies(html: string, cssContent: string = ''): string[] {
    return detectTechnologyDetails(html, cssContent).map((t) => t.name);
}
