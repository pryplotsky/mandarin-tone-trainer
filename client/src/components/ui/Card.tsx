import type { HTMLAttributes, ReactNode } from 'react'

export function Card({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={`rounded-[20px] border border-border/80 bg-surface shadow-card ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
