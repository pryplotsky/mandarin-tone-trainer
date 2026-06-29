export function KeyboardHints({
  practice = false,
  showSkip = !practice,
}: {
  practice?: boolean
  showSkip?: boolean
}) {
  const kbd =
    'rounded-lg border border-border/80 bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted shadow-soft'

  return (
    <p className="pt-1 text-center text-[11px] text-ink-muted/80">
      <kbd className={kbd}>R</kbd> record · <kbd className={kbd}>H</kbd> hear
      {showSkip && (
        <>
          {' '}
          · <kbd className={kbd}>S</kbd> skip
        </>
      )}
      {practice && (
        <>
          {' '}
          · <kbd className={kbd}>←</kbd> <kbd className={kbd}>→</kbd> navigate
        </>
      )}
    </p>
  )
}
