'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { m, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import {
    ArrowRight,
    ChevronDown,
    CircleAlert,
    Layers,
    Plus,
    RotateCcw,
    Trash2,
    Wand,
    Globe,
    Cpu,
    Scan,
    Rocket,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label, Select } from '@/components/ui/field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/overlay';
import { Badge } from '@/components/ui/misc';
import { MODES, scrapeRequestSchema } from '@/lib/scrape/schema';
import { readDefaults } from '@/lib/use-defaults';
import { cn } from '@/lib/utils';
import { PreflightPanel } from './preflight';
import { PRESETS } from './presets';
import { RunProgress } from './run-progress';

type FormIn = z.input<typeof scrapeRequestSchema>;
type FormOut = z.output<typeof scrapeRequestSchema>;

const MODE_CONFIG: Record<string, { icon: React.ElementType; desc: string }> = {
    full: { icon: Scan, desc: 'Metadata, SEO, links, images, colours, fonts, tech stack' },
    content: { icon: Globe, desc: 'Main article text, headings and readable content' },
    social: { icon: Globe, desc: 'Open Graph, Twitter cards, social handles' },
    design: { icon: Cpu, desc: 'Colours, fonts, logos, icons and components' },
    custom: { icon: Rocket, desc: 'Your CSS selectors → structured rows' },
};

export function ScrapeConsole({ initialUrl, signedIn }: { initialUrl?: string; signedIn: boolean }) {
    const router = useRouter();
    const [running, setRunning] = useState(false);
    const [failure, setFailure] = useState<{ message: string; jobId?: string } | null>(null);
    const [preflightKey, setPreflightKey] = useState(0);
    const [showFields, setShowFields] = useState(false);
    const urlRef = useRef<HTMLInputElement | null>(null);

    const form = useForm<FormIn, unknown, FormOut>({
        resolver: zodResolver(scrapeRequestSchema),
        defaultValues: { url: initialUrl ?? '', mode: 'full', engine: 'static', fields: [], rowSelector: '' },
    });
    const { register, control, handleSubmit, setValue, reset, formState } = form;
    const fields = useFieldArray({ control, name: 'fields' });
    const [url, mode, engine] = useWatch({ control, name: ['url', 'mode', 'engine'] });

    useEffect(() => {
        const saved = readDefaults();
        if (MODES.some((x) => x.id === saved.mode)) setValue('mode', saved.mode as FormIn['mode']);
        if (saved.engine === 'static' || saved.engine === 'rendered') setValue('engine', saved.engine);
    }, [setValue]);

    const fieldsOpen = showFields || mode === 'custom';

    const applyPreset = (id: string) => {
        const p = PRESETS.find((x) => x.id === id);
        if (!p) return;
        const prevUrl = (url ?? '').trim();
        setShowFields(true);
        fields.replace(p.fields.map((f) => ({ ...f })));
        setValue('rowSelector', p.rowSelector ?? '');
        if (p.url && !prevUrl) setValue('url', p.url);
        if (p.url && prevUrl && prevUrl !== p.url) toast(`Preset “${p.label}” is written for ${new URL(p.url).host}`, { description: 'Selectors may need tweaks for other sites.' });
    };

    const onSubmit = async (values: FormOut) => {
        if (!signedIn) {
            router.push(`/login?next=${encodeURIComponent(`/?url=${values.url}`)}`);
            return;
        }
        setFailure(null);
        setRunning(true);
        try {
            const res = await fetch('/api/v2/scrape', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...values, fields: values.fields.filter((f) => f.name.trim()) }),
            });
            const body = await res.json().catch(() => ({}));
            setPreflightKey((k) => k + 1);
            if (res.status === 429) {
                setFailure({ message: body.error ?? 'Rate limit reached.' });
                toast.error('Rate limit reached', { description: body.error });
                return;
            }
            if (!res.ok && !body.id) {
                setFailure({ message: body.error ?? `Request failed (${res.status})` });
                return;
            }
            if (body.status === 'failed') {
                setFailure({ message: body.error, jobId: body.id });
                router.refresh();
                return;
            }
            toast.success('Scrape finished', { description: body.summary?.title || values.url });
            router.push(`/result/${body.id}`);
        } catch {
            setFailure({ message: 'Network error — is the server running?' });
        } finally {
            setRunning(false);
        }
    };

    const buttonContent = running ? (
        <>
            <m.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} className="inline-block size-4 shrink-0">
                <ArrowRight />
            </m.span>
            Running…
        </>
    ) : signedIn ? (
        <>
            <ArrowRight className="ml-2 size-4" /> Run scrape
        </>
    ) : (
        <>
            <ArrowRight className="ml-2 size-4" /> Sign in to run
        </>
    );

    const { ref: urlRegisterRef, ...urlField } = register('url');

    return (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <form onSubmit={handleSubmit(onSubmit)} className="min-w-0 space-y-6" noValidate aria-busy={running}>
                {/* Command bar card */}
                <Card className="overflow-hidden">
                    <CardContent className="p-0">
                        <div className="p-5">
                            <div className="flex flex-col sm:flex-row sm:items-stretch gap-3">
                                <div className="flex min-w-0 flex-1 items-center relative group">
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground/40 group-focus-within:text-muted-foreground/70 transition-colors">
                                        https://
                                    </div>
                                    <input
                                        id="url"
                                        {...urlField}
                                        ref={(el) => {
                                            urlRegisterRef(el);
                                            urlRef.current = el;
                                        }}
                                        type="text"
                                        inputMode="url"
                                        autoComplete="url"
                                        spellCheck={false}
                                        autoFocus
                                        placeholder="example.com/page"
                                        aria-invalid={!!formState.errors.url}
                                        className={cn(
                                            "pl-11 pr-3 h-12 w-full min-w-0 bg-transparent font-mono text-[15px] outline-none",
                                            "placeholder:text-muted-foreground/50",
                                            formState.errors.url
                                                ? "text-danger border-danger focus-visible:ring-danger/25"
                                                : "text-foreground focus-visible:border-ring focus-visible:ring-ring/25",
                                            "border-b border-border-strong pb-1 transition-all hover:border-border-strong",
                                        )}
                                    />
                                    {formState.errors.url && (
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 size-5 text-danger">
                                            <CircleAlert className="size-4" />
                                        </span>
                                    )}
                                </div>
                                <Button type="submit" size="lg" disabled={running} className="shrink-0 h-12 sm:h-auto sm:px-6">
                                    {buttonContent}
                                </Button>
                            </div>
                            <FieldError>{formState.errors.url?.message}</FieldError>
                        </div>
                    </CardContent>
                </Card>

                {/* Progress strip */}
                <AnimatePresence>{running && <RunProgress mode={mode ?? 'full'} engine={engine ?? 'static'} />}</AnimatePresence>

                {/* Mode card */}
                <Card>
                    <CardHeader>
                        <CardTitle>What to collect</CardTitle>
                        <CardDescription>Choose how deeply the page is analysed.</CardDescription>
                    </CardHeader>
                    <CardContent className="pb-0">
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                            {MODES.map((opt) => {
                                const Icon = MODE_CONFIG[opt.id]?.icon ?? Scan;
                                return (
                                    <label
                                        key={opt.id}
                                        className={cn(
                                            'relative flex min-h-[80px] cursor-pointer flex-col justify-center rounded-xl border border-border bg-card p-4 transition-all hover:border-border-strong hover:shadow-soft hover:-translate-y-0.5',
                                            mode === opt.id && 'border-primary bg-primary-soft/60 shadow-[0_0_0_1px_oklch(0.62_0.185_42/0.2)]',
                                        )}
                                    >
                                        <input type="radio" value={opt.id} {...register('mode')} className="sr-only" />
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground mb-2.5">
                                            <Icon className="size-4" />
                                        </div>
                                        <span className="text-sm font-medium">{opt.label}</span>
                                        <p className="mt-1 text-[11px] text-muted-foreground leading-snug">{MODE_CONFIG[opt.id]?.desc}</p>
                                    </label>
                                );
                            })}
                        </div>
                        <p className="mt-3 text-sm text-muted-foreground">{MODES.find((x) => x.id === mode)?.hint}</p>
                    </CardContent>
                </Card>

                {/* Engine card */}
                <Card>
                    <CardHeader className="pb-0">
                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <CardTitle className="text-sm">Engine</CardTitle>
                                <p className="text-[12px] text-muted-foreground">
                                    {engine === 'rendered' ? 'Headless Chrome runs JavaScript, then captures a screenshot.' : 'Plain HTTP fetch and HTML parse — fast, but misses JavaScript-drawn content.'}
                                </p>
                            </div>
                            <div role="radiogroup" aria-label="Engine" className="inline-flex shrink-0 rounded-xl border border-border bg-muted p-0.5">
                                {(['static', 'rendered'] as const).map((e) => (
                                    <label key={e} className={cn('cursor-pointer rounded-lg px-3 py-1.5 text-sm text-muted-foreground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring', engine === e && 'bg-card text-foreground shadow-sm')}>
                                        <input type="radio" value={e} {...register('engine')} className="sr-only" />
                                        {e === 'static' ? 'Static' : 'Rendered'}
                                    </label>
                                ))}
                            </div>
                        </div>
                    </CardHeader>
                </Card>

                {/* Fields card */}
                <Card>
                    <CardContent className="pt-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-0 py-3 border-b border-border">
                            <button type="button" onClick={() => setShowFields((s) => !s)} aria-expanded={fieldsOpen} className="flex min-h-10 items-center gap-2 text-sm font-medium">
                                <ChevronDown className={cn('size-4 transition-transform', !fieldsOpen && '-rotate-90')} />
                                Fields <span className="font-normal text-muted-foreground">— CSS selectors → columns</span>
                                {fields.fields.length > 0 && <span className="rounded-sm bg-muted px-1.5 font-mono text-[11px]">{fields.fields.length}</span>}
                            </button>
                            <Menu>
                                <MenuTrigger asChild>
                                    <Button type="button" variant="outline" size="sm">
                                        <Wand /> Presets
                                    </Button>
                                </MenuTrigger>
                                <MenuContent className="w-72">
                                    <MenuLabel>Start from</MenuLabel>
                                    {PRESETS.map((p) => (
                                        <MenuItem key={p.id} onSelect={() => applyPreset(p.id)} className="flex-col items-start gap-0 py-2">
                                            <span className="font-medium">{p.label}</span>
                                            <span className="text-xs text-muted-foreground">{p.hint}</span>
                                        </MenuItem>
                                    ))}
                                </MenuContent>
                            </Menu>
                        </div>

                        <AnimatePresence initial={false}>
                            {fieldsOpen && (
                                <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-border pt-4">
                                    <div className="space-y-4 p-4">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center gap-2">
                                                <Label htmlFor="rowSelector" className="flex items-center gap-2">
                                                    <Layers className="size-4 text-muted-foreground" /> Row selector
                                                </Label>
                                                <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                                            </div>
                                            <Input id="rowSelector" {...register('rowSelector')} placeholder="article.product — one row per match" className="font-mono text-[13px]" spellCheck={false} />
                                            <p className="text-[12px] text-muted-foreground">With a row selector, each field is looked up inside every match. Leave a field’s selector empty to read the row element itself.</p>
                                        </div>

                                        <ul className="space-y-3">
                                            <AnimatePresence initial={false}>
                                                {fields.fields.map((f, i) => (
                                                    <m.li key={f.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -8 }} className="flex items-end gap-3 rounded-xl border border-border bg-card p-4 sm:gap-4">
                                                        <div className="shrink-0 text-muted-foreground font-mono text-[11px]">{i + 1}</div>
                                                        <div className="flex-1 space-y-1">
                                                            <div className="grid grid-cols-2 gap-3">
                                                                <div className="space-y-1">
                                                                    <Label htmlFor={`f-${i}-name`} className="text-xs text-muted-foreground">Column</Label>
                                                                    <Input id={`f-${i}-name`} {...register(`fields.${i}.name`)} placeholder="price" className="font-mono text-[13px]" aria-invalid={!!formState.errors.fields?.[i]?.name} />
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <Label htmlFor={`f-${i}-sel`} className="text-xs text-muted-foreground">CSS selector</Label>
                                                                    <Input id={`f-${i}-sel`} {...register(`fields.${i}.selector`)} placeholder=".price" className="font-mono text-[13px]" spellCheck={false} />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-1 mt-2">
                                                                <div className="flex items-center gap-2">
                                                                    <Label htmlFor={`f-${i}-attr`} className="text-xs text-muted-foreground shrink-0">Read</Label>
                                                                    <Select id={`f-${i}-attr`} {...register(`fields.${i}.attribute`)} className="w-auto min-w-[120px] font-mono text-[13px]">
                                                                        <option value="text">text</option>
                                                                        <option value="href">href</option>
                                                                        <option value="src">src</option>
                                                                        <option value="html">html</option>
                                                                        <option value="attr">attr…</option>
                                                                    </Select>
                                                                </div>
                                                                {form.getValues(`fields.${i}.attribute`) === 'attr' && (
                                                                    <Input id={`f-${i}-an`} {...register(`fields.${i}.attrName`)} placeholder="data-id" className="font-mono text-[13px]" />
                                                                )}
                                                            </div>
                                                        </div>
                                                        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove field ${i + 1}`} onClick={() => fields.remove(i)} className="justify-self-end">
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </m.li>
                                                ))}
                                            </AnimatePresence>
                                        </ul>

                                        <div className="flex flex-wrap gap-2 pt-3">
                                            <Button type="button" variant="secondary" size="sm" onClick={() => fields.append({ name: `field_${fields.fields.length + 1}`, selector: '', attribute: 'text' })} disabled={fields.fields.length >= 25}>
                                                <Plus /> Add field
                                            </Button>
                                            {fields.fields.length > 0 && (
                                                <Button type="button" variant="ghost" size="sm" onClick={() => reset({ ...form.getValues(), fields: [], rowSelector: '' })}>
                                                    <RotateCcw /> Clear
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </m.div>
                            )}
                        </AnimatePresence>
                    </CardContent>
                </Card>

                <AnimatePresence>
                    {failure && (
                        <m.div role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4">
                            <CircleAlert className="mt-0.5 size-5 shrink-0 text-danger" />
                            <div className="space-y-1 text-sm">
                                <p className="font-medium text-danger">The scrape did not complete</p>
                                <p className="text-foreground/85">{failure.message}</p>
                                {failure.jobId && (
                                    <Link href={`/result/${failure.jobId}`} className="inline-block pt-1 font-medium text-primary-ink underline-offset-4 hover:underline">
                                        Open the job log
                                    </Link>
                                )}
                            </div>
                        </m.div>
                    )}
                </AnimatePresence>
            </form>

            <div className="grid gap-4 md:grid-cols-2 xl:sticky xl:top-6 xl:block xl:space-y-4 xl:self-start">
                <PreflightPanel url={url ?? ''} refreshKey={preflightKey} />
                <Card className="p-4">
                    <div className="space-y-3">
                        <p className="label-mono">Polite by default</p>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            Requests identify as <span className="font-mono text-[12px]">WebScrapeXBot</span>, obey robots.txt and crawl-delay, and keep at least one second between hits to the same site.
                        </p>
                        <div className="flex items-center gap-2 pt-2 border-t border-border">
                            <Badge tone="success">SSRF protected</Badge>
                            <Badge tone="neutral">Rate limited</Badge>
                            <Badge tone="neutral">robots.txt compliant</Badge>
                        </div>
                    </div>
                </Card>
            </div>
        </div>
    );
}
