import * as React from 'react';
import { cn } from '@/lib/utils';

const control =
    'w-full rounded-md border border-border bg-card px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/60 transition-[border-color,box-shadow,background-color] duration-200 hover:border-border-strong focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:opacity-50 disabled:cursor-not-allowed aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:border-danger';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
    <input ref={ref} className={cn(control, 'h-11', className)} {...props} />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(control, 'min-h-[120px] py-2.5 leading-relaxed resize-none', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
    <select
        ref={ref}
        className={cn(
            control,
            'h-11 appearance-none bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-10',
            "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5'/%3E%3C/svg%3E\")]",
            className,
        )}
        {...props}
    >
        {children}
    </select>
));
Select.displayName = 'Select';

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
    return <label className={cn('text-[13px] font-medium text-foreground mb-1.5 block', className)} {...props} />;
}

export function FieldError({ children }: { children?: React.ReactNode }) {
    if (!children) return null;
    return (
        <p role="alert" className="mt-1.5 text-[12px] text-danger">
            {children}
        </p>
    );
}

export function Field({
    label,
    helper,
    error,
    children,
    className,
}: {
    label?: string;
    helper?: string;
    error?: string;
    children?: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('space-y-1', className)}>
            {label && <Label>{label}</Label>}
            {children}
            {helper && <p className="text-[12px] text-muted-foreground">{helper}</p>}
            {error && <FieldError>{error}</FieldError>}
        </div>
    );
}
Field.displayName = 'Field';
