import type { ReactNode } from 'react'

/** Subtle enter animation when switching screens — gives app-like page transitions. */
export function ScreenTransition({
  screenKey,
  children,
}: {
  screenKey: string
  children: ReactNode
}) {
  return (
    <div key={screenKey} className="animate-screen-enter flex flex-1 flex-col gap-6">
      {children}
    </div>
  )
}
