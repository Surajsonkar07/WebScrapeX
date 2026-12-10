'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
    Check, Globe, Loader2, ShieldAlert, Sliders, Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { hostOf } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface Competitor {
    id: string;
    url: string;
    status: 'pending' | 'scraping' | 'completed' | 'failed';
    title?: string;
    tech?: string[];
    words?: number;
    links?: number;
    seoScore?: number;
    error?: string;
    scrapedAt?: string;
}

interface CompetitorsTabProps {
    jobId: string;
    pageUrl: string;
    onCompetitorAdded?: () => void;
}

export function CompetitorsTab({ jobId, pageUrl, onCompetitorAdded }: CompetitorsTabProps) {
    const [competitors, setCompetitors] = useState<Competitor[]>([]);
    const [newUrl, setNewUrl] = useState('');
    const [scraping, setScraping] = useState<string | null>(null);

    const addCompetitor = async (e: React.FormEvent) => {
        e.preventDefault();
        const url = newUrl.trim();
        if (!url) return;

        let parsed: URL;
        try {
            parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
        } catch {
            toast.error('Enter a valid competitor URL');
            return;
        }

        if (parsed.host === hostOf(pageUrl)) {
            toast.error('Cannot add the same site as a competitor');
            return;
        }

        if (competitors.some((c) => c.url === parsed.toString())) {
            toast.error('This competitor is already added');
            return;
        }

        const competitor: Competitor = {
            id: crypto.randomUUID(),
            url: parsed.toString(),
            status: 'pending',
        };

        setCompetitors((prev) => [...prev, competitor]);
        setNewUrl('');
        onCompetitorAdded?.();

        scrapeCompetitor(competitor.id);
    };

    const scrapeCompetitor = async (id: string) => {
        setScraping(id);
        setCompetitors((prev) =>
            prev.map((c) => (c.id === id ? { ...c, status: 'scraping' } : c)),
        );

        try {
            const res = await fetch('/api/v2/scrape', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    url: competitors.find((c) => c.id === id)!.url,
                    mode: 'full',
                    engine: 'static',
                }),
            });
            const body = await res.json();

            if (!res.ok || body.status === 'failed') {
                throw new Error(body.error ?? 'Scrape failed');
            }

            const result = body.summary;
            setCompetitors((prev) =>
                prev.map((c) =>
                    c.id === id
                        ? {
                              ...c,
                              status: 'completed',
                              title: result.title,
                              tech: result.technologies ?? [],
                              words: result.words ?? 0,
                              links: result.links ?? 0,
                              seoScore: result.seoScore ?? 0,
                              scrapedAt: new Date().toISOString(),
                          }
                        : c,
                ),
            );
            toast.success('Competitor scraped');
        } catch (e) {
            setCompetitors((prev) =>
                prev.map((c) =>
                    c.id === id
                        ? { ...c, status: 'failed', error: (e as Error).message }
                        : c,
                ),
            );
            toast.error('Failed to scrape competitor');
        } finally {
            if (scraping === id) setScraping(null);
        }
    };

    const removeCompetitor = (id: string) => {
        setCompetitors((prev) => prev.filter((c) => c.id !== id));
        toast.success('Competitor removed');
    };

    const retryCompetitor = (id: string) => {
        scrapeCompetitor(id);
    };

    const completed = competitors.filter((c) => c.status === 'completed');

    return (
        <div className="space-y-5">
            <Card>
                <CardContent className="p-5">
                    <form onSubmit={addCompetitor} className="flex flex-col sm:flex-row gap-3">
                        <div className="flex-1 min-w-0">
                            <Input
                                placeholder="competitor.com"
                                value={newUrl}
                                onChange={(e) => setNewUrl(e.target.value)}
                                className="font-mono text-[13px]"
                            />
                        </div>
                        <Button type="submit" disabled={!newUrl.trim() || scraping !== null}>
                            {scraping !== null ? (
                                <Loader2 className="size-4 animate-spin mr-2" />
                            ) : null}
                            Add Competitor
                        </Button>
                    </form>
                    <p className="mt-2 text-[12px] text-muted-foreground">
                        Add rival sites to compare SEO, tech stack, content size, and link profile.
                    </p>
                </CardContent>
            </Card>

            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="label-mono">Competitors · {completed.length} analyzed</h3>
                    {completed.length > 0 && (
                        <Button variant="outline" size="sm" asChild>
                            <a
                                href={`/api/v2/jobs/${jobId}/export?format=csv&dataset=competitors`}
                                download
                            >
                                <Sliders className="mr-2 size-3.5" /> Export Comparison
                            </a>
                        </Button>
                    )}
                </div>

                {competitors.length === 0 ? (
                    <Card className="p-8 text-center">
                        <CardContent>
                            <Globe className="mx-auto size-8 mb-3 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">
                                No competitors added yet. Add a rival site to see how you stack up.
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {competitors.map((c) => (
                            <Card key={c.id} className={cn('group hover:shadow-soft transition-shadow duration-200', c.status === 'failed' && 'border-danger/30')}>
                                <CardContent className="p-4">
                                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                        <div className="flex items-start gap-3">
                                            <div className="shrink-0">
                                                {c.status === 'scraping' ? (
                                                    <Loader2 className="size-4 animate-spin text-primary-ink" />
                                                ) : c.status === 'failed' ? (
                                                    <ShieldAlert className="size-4 text-danger" />
                                                ) : c.status === 'completed' ? (
                                                    <Check className="size-4 text-accent-ink" />
                                                ) : (
                                                    <Globe className="size-4 text-muted-foreground" />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <a
                                                        href={c.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer nofollow"
                                                        className="truncate text-sm font-medium text-foreground hover:text-primary-ink transition-colors"
                                                    >
                                                        {hostOf(c.url)}
                                                    </a>
                                                    <span
                                                        className={cn(
                                                            'inline-flex h-6 items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] font-medium tracking-wide whitespace-nowrap',
                                                            c.status === 'completed'
                                                                ? 'border-transparent bg-accent-soft text-accent-ink'
                                                                : c.status === 'failed'
                                                                ? 'border-transparent bg-danger-soft text-danger'
                                                                : 'border-border bg-muted text-muted-foreground',
                                                        )}
                                                    >
                                                        {c.status === 'scraping' ? 'Scraping…' : c.status === 'failed' ? 'Failed' : 'Pending'}
                                                    </span>
                                                </div>
                                                {c.error && (
                                                    <p className="mt-1 text-[11px] text-danger">{c.error}</p>
                                                )}
                                                {c.scrapedAt && (
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Scraped {new Date(c.scrapedAt).toLocaleString()}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {c.status === 'completed' && (
                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-border">
                                                <div className="text-center">
                                                    <p className="text-[10px] text-muted-foreground uppercase">Title</p>
                                                    <p className="text-sm font-mono truncate">{c.title ?? '—'}</p>
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-[10px] text-muted-foreground uppercase">Tech</p>
                                                    <p className="text-sm font-mono">{c.tech?.length ?? 0}</p>
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-[10px] text-muted-foreground uppercase">Words</p>
                                                    <p className="text-sm font-mono tabular-nums">{c.words?.toLocaleString() ?? '—'}</p>
                                                </div>
                                                <div className="text-center">
                                                    <p className="text-[10px] text-muted-foreground uppercase">Links</p>
                                                    <p className="text-sm font-mono tabular-nums">{c.links ?? '—'}</p>
                                                </div>
                                            </div>
                                        )}

                                        <div className="mt-auto flex justify-end gap-2 pt-3 border-t border-border">
                                            {c.status === 'failed' && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => retryCompetitor(c.id)}
                                                    disabled={scraping === c.id}
                                                >
                                                    Retry
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => removeCompetitor(c.id)}
                                                className="text-danger [&_svg]:text-danger"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {completed.length > 1 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Side-by-side comparison</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="scroll-slim max-h-[400px] overflow-auto rounded-lg border border-border bg-card">
                            <table className="w-full min-w-full border-collapse text-left text-[12px]">
                                <thead className="sticky top-0 z-10 bg-muted">
                                    <tr>
                                        <th scope="col" className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium text-muted-foreground uppercase w-24">Metric</th>
                                        <th scope="col" className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium text-muted-foreground uppercase">
                                            {hostOf(pageUrl)} (you)
                                        </th>
                                        {completed.map((c) => (
                                            <th key={c.id} scope="col" className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium text-muted-foreground uppercase truncate">
                                                {hostOf(c.url)}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    <tr className="align-top">
                                        <td className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium text-muted-foreground uppercase">Tech detected</td>
                                        <td className="border-b border-border px-3 py-2.5 text-sm">{'—'}</td>
                                        {completed.map((c) => (
                                            <td key={c.id} className="border-b border-border px-3 py-2.5 text-sm text-muted-foreground/80">
                                                {c.tech?.length ?? '—'}
                                            </td>
                                        ))}
                                    </tr>
                                    <tr className="align-top">
                                        <td className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium text-muted-foreground uppercase">Word count</td>
                                        <td className="border-b border-border px-3 py-2.5 text-sm">{'—'}</td>
                                        {completed.map((c) => (
                                            <td key={c.id} className="border-b border-border px-3 py-2.5 text-sm tabular-nums">
                                                {c.words?.toLocaleString() ?? '—'}
                                            </td>
                                        ))}
                                    </tr>
                                    <tr className="align-top">
                                        <td className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium text-muted-foreground uppercase">Links</td>
                                        <td className="border-b border-border px-3 py-2.5 text-sm">{'—'}</td>
                                        {completed.map((c) => (
                                            <td key={c.id} className="border-b border-border px-3 py-2.5 text-sm tabular-nums">
                                                {c.links ?? '—'}
                                            </td>
                                        ))}
                                    </tr>
                                    <tr className="align-top">
                                        <td className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium text-muted-foreground uppercase">SEO score</td>
                                        <td className="border-b border-border px-3 py-2.5 text-sm">{'—'}</td>
                                        {completed.map((c) => (
                                            <td key={c.id} className="border-b border-border px-3 py-2.5 text-sm tabular-nums">
                                                {c.seoScore ?? '—'}
                                            </td>
                                        ))}
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
