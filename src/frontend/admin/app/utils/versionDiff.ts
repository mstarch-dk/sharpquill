import { diffWordsWithSpace } from 'diff'
import type { SectionInputDto } from '#layer/types/layout'

export interface DiffSegment {
  kind: 'same' | 'added' | 'removed'
  text: string
}

export interface TextDiff {
  segments: DiffSegment[]
  /** Words added and removed, for a "+12 −3" summary. */
  added: number
  removed: number
}

export interface FieldChange {
  field: string
  label: string
  before: string
  after: string
  diff: TextDiff
}

/** The versioned fields of an article, as both the version detail and the current article carry them. */
export interface VersionedFields {
  content?: string | null
  layout?: { sections: SectionInputDto[] } | null
  excerpt?: string | null
  metaTitle?: string | null
  metaDescription?: string | null
  pageStyle?: string | null
  featuredImageSize?: string | null
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

/** Word-level diff from `before` to `after`, keeping whitespace so the result reads as text. */
export function diffText(before: string, after: string): TextDiff {
  const segments: DiffSegment[] = []
  let added = 0
  let removed = 0
  for (const part of diffWordsWithSpace(before, after)) {
    const kind = part.added ? 'added' : part.removed ? 'removed' : 'same'
    if (kind === 'added') added += wordCount(part.value)
    if (kind === 'removed') removed += wordCount(part.value)
    const last = segments.at(-1)
    if (last && last.kind === kind) last.text += part.value
    else segments.push({ kind, text: part.value })
  }
  return { segments, added, removed }
}

const BLOCK_LABELS: Record<string, string> = {
  text: 'Text', image: 'Image', code: 'Code', link: 'Link', tweet: 'Tweet', cards: 'Cards', steps: 'Steps',
  cta: 'Call to action', container: 'Container'
}

/** A readable outline of a layout (one line per text field), so layout versions can be compared as text. */
export function layoutToText(layout: { sections: SectionInputDto[] } | null | undefined, depth = 0): string {
  if (!layout) return ''
  const indent = '  '.repeat(depth)
  const lines: string[] = []
  layout.sections.forEach((section, i) => {
    lines.push(`${indent}— Section ${i + 1} (${section.type})`)
    for (const block of section.blocks) {
      const label = BLOCK_LABELS[block.type] ?? block.type
      const heading = block.heading || block.title || block.url || block.alt || ''
      lines.push(`${indent}[${label}]${heading ? ` ${heading}` : ''}`)
      if (block.content) lines.push(...block.content.split('\n').map(l => `${indent}${l}`))
      if (block.description) lines.push(`${indent}${block.description}`)
      if (block.caption) lines.push(`${indent}${block.caption}`)
      for (const item of block.items ?? []) {
        lines.push(`${indent}• ${[item.title, item.description].filter(Boolean).join(' — ')}`)
      }
      if (block.sections) lines.push(layoutToText({ sections: block.sections }, depth + 1))
    }
  })
  return lines.join('\n')
}

/** The body as text: Markdown content, or the layout outline. */
export function bodyText(fields: VersionedFields): string {
  return fields.layout?.sections?.length ? layoutToText(fields.layout) : (fields.content ?? '')
}

const FIELDS: { field: keyof VersionedFields | 'body', label: string }[] = [
  { field: 'body', label: 'Content' },
  { field: 'excerpt', label: 'Excerpt' },
  { field: 'metaTitle', label: 'Meta title' },
  { field: 'metaDescription', label: 'Meta description' },
  { field: 'pageStyle', label: 'Page style' },
  { field: 'featuredImageSize', label: 'Featured image size' }
]

/** The fields that differ between a version (`before`) and another state (`after`), with word diffs. */
export function compareVersions(before: VersionedFields, after: VersionedFields): FieldChange[] {
  const changes: FieldChange[] = []
  for (const { field, label } of FIELDS) {
    const a = field === 'body' ? bodyText(before) : String(before[field] ?? '')
    const b = field === 'body' ? bodyText(after) : String(after[field] ?? '')
    if (a.trim() === b.trim()) continue
    changes.push({ field, label, before: a, after: b, diff: diffText(a, b) })
  }
  return changes
}

const DAY_MS = 86_400_000

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** "Today", "Yesterday" or a date such as "15 Feb 2026". */
export function dayLabel(iso: string, now = new Date()): string {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / DAY_MS)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Groups items (newest first, as the API returns them) under day labels, keeping their order. */
export function groupByDay<T extends { createdAt: string }>(items: T[], now = new Date()): { label: string, items: T[] }[] {
  const groups: { label: string, items: T[] }[] = []
  for (const item of items) {
    const label = dayLabel(item.createdAt, now)
    const last = groups.at(-1)
    if (last && last.label === label) last.items.push(item)
    else groups.push({ label, items: [item] })
  }
  return groups
}

/** "just now", "5 min ago", "3 h ago", or the time of day for older versions (the day is in the group label). */
export function relativeTime(iso: string, now = new Date()): string {
  const diff = now.getTime() - new Date(iso).getTime()
  if (diff < 60_000) return 'just now'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`
  if (diff < 6 * 3_600_000) return `${Math.floor(diff / 3_600_000)} h ago`
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}
