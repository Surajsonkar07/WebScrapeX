'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { DataRow } from '@/lib/scraper-types';
import { Input } from '@/components/ui/field';
import { Card, CardContent } from '@/components/ui/card';

const PAGE = 100;

/** Scrollable preview table. Wide tables scroll inside the frame, never the page. */
export function DataTable({ columns, rows, caption, linkColumns = [] }: { columns: string[]; rows: DataRow[]; caption: string; linkColumns?: string[] }) {
    const [q, setQ] = useState('');
    const [limit, setLimit] = useState(PAGE);
    const filtered = useMemo(() => {
        const s = q.trim().toLowerCase();
        return s ? rows.filter((r) => columns.some((c) => r[c]?.toLowerCase().includes(s))) : rows;
    }, [rows, columns, q]);

    const isLink = (c: string, v: string) => (linkColumns.includes(c) || /^(url|href|link|src|image)$/i.test(c)) && /^https?:\/\//.test(v);

    return (
        <div className="space-y-3">
            {rows.length > 8 && (
                <Card className="p-0 overflow-hidden">
                    <CardContent className="p-3 relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={q}
                            onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }}
                            placeholder={`Filter ${rows.length} rows`}
                            className="pl-10 h-10"
                            aria-label="Filter rows"
                        />
                    </CardContent>
                </Card>
            )}
            <Card className="p-0 overflow-hidden">
                <CardContent className="p-0">
                    <div className="scroll-slim max-h-[560px] overflow-auto rounded-xl border border-border bg-card">
                        <table className="w-full min-w-max border-collapse text-left text-[13px]">
                            <caption className="sr-only">{caption}</caption>
                            <thead className="sticky top-0 z-10 bg-muted">
                                <tr>
                                    <th scope="col" className="w-10 border-b border-border px-3 py-2.5 text-right font-mono text-[11px] font-medium text-muted-foreground uppercase tracking-wider">#</th>
                                    {columns.map((c) => (
                                        <th key={c} scope="col" className="border-b border-border px-3 py-2.5 font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                            {c}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filtered.slice(0, limit).map((r, i) => (
                                    <tr key={i} className="align-top hover:bg-muted/40 transition-colors">
                                        <td className="border-b border-border px-3 py-2.5 text-right font-mono text-[11px] text-muted-foreground tabular-nums">{i + 1}</td>
                                        {columns.map((c) => {
                                            const v = r[c] ?? '';
                                            return (
                                                <td key={c} className="max-w-[420px] border-b border-border px-3 py-2.5">
                                                    {v === '' ? (
                                                        <span className="text-muted-foreground/40">—</span>
                                                    ) : isLink(c, v) ? (
                                                        <a href={v} target="_blank" rel="noopener noreferrer nofollow" className="line-clamp-2 font-mono text-[12px] break-all text-primary-ink underline-offset-2 hover:underline">
                                                            {v}
                                                        </a>
                                                    ) : (
                                                        <span className="line-clamp-3 break-words text-foreground/90">{v}</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {filtered.length === 0 && (
                            <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                                No rows match “{q}”.
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
            {filtered.length > 0 && (
                <div className="flex items-center justify-between font-mono text-[12px] text-muted-foreground">
                    <span>
                        Showing {Math.min(limit, filtered.length)} of {filtered.length}
                        {filtered.length !== rows.length && ` (filtered from ${rows.length})`}
                    </span>
                    {filtered.length > limit && (
                        <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="min-h-8 rounded-md border border-border px-2 py-1 font-medium text-sm text-primary-ink hover:bg-primary-soft/50 transition-colors">
                            Show {Math.min(PAGE, filtered.length - limit)} more
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
