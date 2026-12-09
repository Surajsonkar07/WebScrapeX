import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({
    className,
    children,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                'rounded-xl border border-border bg-card shadow-soft',
                className,
            )}
            {...props}
        >
            {children}
        </div>
    );
}
Card.displayName = 'Card';

export function CardHeader({
    className,
    children,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div className={cn('flex flex-col space-y-1.5 p-6', className)} {...props}>
            {children}
        </div>
    );
}
CardHeader.displayName = 'CardHeader';

export function CardTitle({
    className,
    children,
    ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
    return (
        <h3
            className={cn(
                'text-2xl font-semibold leading-none tracking-tight',
                className,
            )}
            {...props}
        >
            {children}
        </h3>
    );
}
CardTitle.displayName = 'CardTitle';

export function CardDescription({
    className,
    children,
    ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
    return (
        <p className={cn('text-sm text-muted-foreground', className)} {...props}>
            {children}
        </p>
    );
}
CardDescription.displayName = 'CardDescription';

export function CardContent({
    className,
    children,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div className={cn('p-6 pt-0', className)} {...props}>
            {children}
        </div>
    );
}
CardContent.displayName = 'CardContent';

export function CardFooter({
    className,
    children,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                'flex items-center pt-6 px-6 border-t border-border',
                className,
            )}
            {...props}
        >
            {children}
        </div>
    );
}
CardFooter.displayName = 'CardFooter';
