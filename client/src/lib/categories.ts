/** Display metadata, icons, and accent colors for category keys. */

import type { LucideIcon } from 'lucide-react'
import {
  BookOpen,
  Hash,
  Plane,
  Tag,
  UtensilsCrossed,
  Users,
  Zap,
} from 'lucide-react'

export interface CategoryMeta {
  label: string
  icon: LucideIcon
  /** Tailwind bg class for icon chip */
  iconBg: string
  /** Tailwind text class for icon */
  iconColor: string
  /** Subtle card tint on hover/active */
  accentBg: string
  accentBorder: string
}

const META: Record<string, CategoryMeta> = {
  numbers: {
    label: 'Numbers',
    icon: Hash,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-cat-numbers',
    accentBg: 'hover:bg-indigo-50/80',
    accentBorder: 'hover:border-indigo-200',
  },
  food: {
    label: 'Food',
    icon: UtensilsCrossed,
    iconBg: 'bg-amber-50',
    iconColor: 'text-cat-food',
    accentBg: 'hover:bg-amber-50/80',
    accentBorder: 'hover:border-amber-200',
  },
  family: {
    label: 'Family',
    icon: Users,
    iconBg: 'bg-pink-50',
    iconColor: 'text-cat-family',
    accentBg: 'hover:bg-pink-50/80',
    accentBorder: 'hover:border-pink-200',
  },
  travel: {
    label: 'Travel',
    icon: Plane,
    iconBg: 'bg-sky-50',
    iconColor: 'text-cat-travel',
    accentBg: 'hover:bg-sky-50/80',
    accentBorder: 'hover:border-sky-200',
  },
  verbs: {
    label: 'Verbs',
    icon: Zap,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-cat-verbs',
    accentBg: 'hover:bg-emerald-50/80',
    accentBorder: 'hover:border-emerald-200',
  },
  hsk1: {
    label: 'HSK 1',
    icon: BookOpen,
    iconBg: 'bg-violet-50',
    iconColor: 'text-cat-hsk1',
    accentBg: 'hover:bg-violet-50/80',
    accentBorder: 'hover:border-violet-200',
  },
}

const ORDER = ['numbers', 'food', 'family', 'travel', 'verbs', 'hsk1']

export function categoryMeta(key: string): CategoryMeta {
  return (
    META[key] ?? {
      label: key,
      icon: Tag,
      iconBg: 'bg-slate-100',
      iconColor: 'text-ink-muted',
      accentBg: 'hover:bg-surface-muted',
      accentBorder: 'hover:border-border',
    }
  )
}

export function sortCategories(keys: string[]): string[] {
  return [...keys].sort((a, b) => {
    const ia = ORDER.indexOf(a)
    const ib = ORDER.indexOf(b)
    if (ia === -1 && ib === -1) return a.localeCompare(b)
    if (ia === -1) return 1
    if (ib === -1) return -1
    return ia - ib
  })
}
