'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';
import { AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { ArrowUpRight, FileDown, MoreHorizontal, RotateCw, Trash2 } from 'lucide-react';
import type { Job } from '@/lib/store/types';
import { hostOf, relativeTime } from '@/lib/format';
import { MODES } from '@/lib/scrape/schema';
import { Badge, StatusDot } from '@/components/ui/misc';
import { Card, CardContent } from '@/components/ui/card';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/overlay';

const modeLabel = (id: string) => MODES.find((m) => m.id === id)?.label ?? id;

export function JobList({ jobs }: { jobs: Job[] }) {
    const router = useRouter();
    const [, start] = useTransition();
    const [visible, removeOptimistic] = useOptimistic(jobs, (state, id: string) => state.filter((j) => j.id !== id));

    const remove = (job: Job) =>
        start(async () => {
            removeOptimistic(job.id);
            const res = await fetch(`/api/v2/jobs/${job.id}`, { method: 'DELETE' });
            if (res.ok) toast.success('Job deleted', { description: hostOf(job.url) });
            else toast.error('Could not delete the job');
            router.refresh();
        });

    return (
        <div className="space-y-3">
            <AnimatePresence initial={false}>
                {visible.map((job) => (
                    <Card key={job.id} className="group hover:shadow-soft transition-shadow duration-200">
                        <CardContent className="p-4">
                            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_140px_100px_120px_48px]">
                                <div className="flex min-w-0 items-center gap-3">
                                    <StatusDot status={job.status} />
                                    <div className="min-w-0">
                                        <Link href={`/result/${job.id}`} className="block truncate text-sm font-medium text-foreground hover:text-primary-ink transition-colors">
                                            {job.title || hostOf(job.url)}
                                        </Link>
                                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                                            {job.status === 'failed' && job.error ? <span className="text-danger">{job.error}</span> : job.url}
                                        </p>
                                    </div>
                                </div>
                                <div className="hidden sm:block">
                                    <Badge>{modeLabel(job.mode)}</Badge>
                                </div>
                                <span className="hidden text-right font-mono text-[12px] tabular-nums sm:block">{job.rows ?? '—'}</span>
                                <time dateTime={job.createdAt} className="hidden text-right font-mono text-[11px] text-muted-foreground sm:block" suppressHydrationWarning>
                                    {relativeTime(job.createdAt)}
                                </time>
                                <div className="relative z-10 justify-self-end">
                                    <Menu>
                                        <MenuTrigger className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors" aria-label={`Actions for ${hostOf(job.url)}`}>
                                            <MoreHorizontal className="size-3.5" />
                                        </MenuTrigger>
                                        <MenuContent>
                                            <MenuItem onSelect={() => router.push(`/result/${job.id}`)}>
                                                <ArrowUpRight className="mr-2 size-3.5" /> Open
                                            </MenuItem>
                                            <MenuItem onSelect={() => router.push(`/?url=${encodeURIComponent(job.url)}`)}>
                                                <RotateCw className="mr-2 size-3.5" /> Scrape again
                                            </MenuItem>
                                            {job.status === 'completed' && (
                                                <MenuItem asChild>
                                                    <a href={`/api/v2/jobs/${job.id}/export?format=json`} download>
                                                        <FileDown className="mr-2 size-3.5" /> Download JSON
                                                    </a>
                                                </MenuItem>
                                            )}
                                            <MenuSeparator />
                                            <MenuItem onSelect={() => remove(job)} className="text-danger [&_svg]:text-danger">
                                                <Trash2 className="mr-2 size-3.5" /> Delete
                                            </MenuItem>
                                        </MenuContent>
                                    </Menu>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </AnimatePresence>
        </div>
    );
}
