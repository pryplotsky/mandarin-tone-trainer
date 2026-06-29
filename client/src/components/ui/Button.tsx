import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const VARIANT: Record<Variant, string> = {
  primary:
    'bg-brand text-white shadow-btn hover:bg-brand-dark active:scale-[0.98] disabled:bg-brand/40',
  secondary:
    'bg-surface text-ink border border-border shadow-soft hover:bg-surface-muted active:scale-[0.98] disabled:opacity-45',
  ghost:
    'text-ink-muted hover:bg-surface-muted hover:text-ink active:scale-[0.98] disabled:opacity-40',
  outline:
    'border border-border bg-surface text-ink shadow-soft hover:border-brand/30 hover:bg-brand-50 active:scale-[0.98] disabled:opacity-40',
  danger:
    'bg-record text-white shadow-btn hover:bg-record-dark active:scale-[0.98] disabled:opacity-45',
}

const SIZE: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-xl',
  md: 'h-11 px-4 text-sm gap-2 rounded-2xl',
  lg: 'h-14 px-6 text-base gap-2.5 rounded-2xl font-semibold',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
