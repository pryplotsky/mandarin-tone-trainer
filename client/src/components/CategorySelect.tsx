import type { Word } from '../types'
import { categoryMeta, sortCategories } from '../lib/categories'
import { ChevronRight } from 'lucide-react'

export function CategorySelect({
  words,
  onSelect,
}: {
  words: Word[]
  onSelect: (category: string) => void
}) {
  const counts = new Map<string, number>()
  for (const w of words) {
    for (const c of w.categories) counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  const categories = sortCategories([...counts.keys()])

  return (
    <section>
      <h2 className="text-xl font-bold tracking-tight text-ink">
        What do you want to practice?
      </h2>
      <p className="mt-1 mb-4 text-sm text-ink-muted">
        Pick a topic to start drilling tones.
      </p>

      <ul className="grid grid-cols-2 gap-2">
        {categories.map((key) => {
          const meta = categoryMeta(key)
          const Icon = meta.icon
          const count = counts.get(key) ?? 0
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => onSelect(key)}
                className={`group flex w-full items-center gap-3 rounded-2xl border border-border/80 bg-surface p-3 text-left shadow-soft transition-all duration-200 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${meta.accentBg} ${meta.accentBorder}`}
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${meta.iconBg} ${meta.iconColor} transition-transform duration-200 group-active:scale-95`}
                  aria-hidden
                >
                  <Icon className="size-5" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">
                    {meta.label}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {count} words
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-ink-muted/50 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
