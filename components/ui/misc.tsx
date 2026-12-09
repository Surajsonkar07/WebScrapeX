import * as React from 'react';
import { cn } from '@/lib/utils';

type Tone = 'neutral' | 'primary' | 'accent' | 'danger' | 'warning' | 'success';

const tones: Record<Tone, string> = {
    neutral: 'border-border bg-muted text-muted-foreground',
    primary: 'border-transparent bg-primary-soft text-primary-ink',
    accent: 'border-transparent bg-accent-soft text-accent-ink',
    danger: 'border-transparent bg-danger-soft text-danger',
    warning: 'border-transparent bg-warning-soft text-warning',
    success: 'border-transparent bg-accent-soft text-accent-ink',
};

export function Badge({ tone = 'neutral', className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
    return (
        <span
            className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] font-medium tracking-wide whitespace-nowrap',
                tones[tone],
                className,
            )}
            {...props}
        />
    );
}
Badge.displayName = 'Badge';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return <div aria-hidden className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}
Skeleton.displayName = 'Skeleton';

export function SkeletonText({ count = 3, className }: { count?: number; className?: string }) {
    return (
        <div className={cn('space-y-3', className)}>
            {[...Array(count)].map((_, i) => (
                <div key={i} className="h-4 w-full rounded-md bg-muted animate-pulse" style={{ width: i === count - 1 ? '60%' : '100%' }} />
            ))}
        </div>
    );
}
SkeletonText.displayName = 'SkeletonText';

export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
    return <kbd className={cn('inline-flex h-6 min-w-6 items-center justify-center rounded-sm border border-border-strong bg-card px-1.5 font-mono text-[11px] text-muted-foreground', className)} {...props} />;
}

/** Page heading block used at the top of every screen. */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode }) {
    return (
        <header className="flex flex-col gap-3 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-1">
                {eyebrow && <p className="label-mono">{eyebrow}</p>}
                <h1 className="font-display text-[2.5rem] font-semibold leading-tight tracking-tight">{title}</h1>
                {description && <p className="text-muted-foreground text-sm">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-end gap-2">{actions}</div>}
        </header>
    );
}
PageHeader.displayName = 'PageHeader';

export function EmptyState({ icon, title, children, action }: { icon?: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
    return (
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-card/50 px-8 py-16 text-center">
            {icon && (
                <div className="grid size-14 place-items-center rounded-xl border border-border bg-muted/50 text-muted-foreground [&_svg]:size-6">
                    {icon}
                </div>
            )}
            <h2 className="font-display text-xl font-semibold">{title}</h2>
            {children && <div className="max-w-md text-sm text-muted-foreground">{children}</div>}
            {action}
        </div>
    );
}
EmptyState.displayName = 'EmptyState';

export function StatusDot({ status }: { status: 'completed' | 'failed' | 'scraping' | 'pending' }) {
    const map = {
        completed: 'bg-accent shadow-[0_0_8px_oklch(0.75_0.14_162/0.5)]',
        failed: 'bg-danger shadow-[0_0_8px_oklch(0.5_0.2_25/0.5)]',
        scraping: 'bg-primary animate-pulse shadow-[0_0_8px_oklch(0.62_0.185_42/0.5)]',
        pending: 'bg-border-strong',
    } as const;
    return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', map[status])} />;
}
