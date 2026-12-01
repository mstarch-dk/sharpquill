import { describe, expect, it } from 'vitest'
import { bodyText, compareVersions, dayLabel, diffText, groupByDay, layoutToText, relativeTime } from '~/utils/versionDiff'

describe('diffText', () => {
  it('marks added and removed words and counts them', () => {
    const result = diffText('the quick brown fox', 'the slow brown fox jumps')
    expect(result.segments).toEqual([
      { kind: 'same', text: 'the ' },
      { kind: 'removed', text: 'quick' },
      { kind: 'added', text: 'slow' },
      { kind: 'same', text: ' brown fox' },
      { kind: 'added', text: ' jumps' }
    ])
    expect(result.added).toBe(2)
    expect(result.removed).toBe(1)
  })

  it('returns one unchanged segment for equal texts', () => {
    expect(diffText('same text', 'same text')).toEqual({ segments: [{ kind: 'same', text: 'same text' }], added: 0, removed: 0 })
  })
})

describe('layoutToText', () => {
  it('outlines sections, blocks, items and nested containers', () => {
    const text = layoutToText({
      sections: [{
        type: 'full',
        blocks: [
          { type: 'text', content: 'Hello\nworld' },
          { type: 'cards', heading: 'Features', items: [{ title: 'Fast', description: 'Very' }] },
          { type: 'container', sections: [{ type: 'two-columns', blocks: [{ type: 'link', url: 'https://example.com', description: 'Example' }] }] }
        ]
      }]
    } as never)
    expect(text).toBe([
      '— Section 1 (full)',
      '[Text]',
      'Hello',
      'world',
      '[Cards] Features',
      '• Fast — Very',
      '[Container]',
      '  — Section 1 (two-columns)',
      '  [Link] https://example.com',
      '  Example'
    ].join('\n'))
  })

  it('is empty without a layout', () => {
    expect(layoutToText(null)).toBe('')
  })
})

describe('bodyText', () => {
  it('prefers a non-empty layout over content', () => {
    expect(bodyText({ content: 'md' })).toBe('md')
    expect(bodyText({ content: 'md', layout: { sections: [] } })).toBe('md')
    expect(bodyText({ layout: { sections: [{ type: 'full', blocks: [] }] } as never })).toBe('— Section 1 (full)')
    expect(bodyText({})).toBe('')
  })
})

describe('compareVersions', () => {
  it('lists only the fields that differ, in a fixed order', () => {
    const changes = compareVersions(
      { content: 'old body', excerpt: 'same', metaTitle: null, pageStyle: '' },
      { content: 'new body', excerpt: 'same', metaTitle: 'SEO', pageStyle: '' }
    )
    expect(changes.map(c => c.label)).toEqual(['Content', 'Meta title'])
    expect(changes[0]!.diff.added).toBe(1)
    expect(changes[1]!.before).toBe('')
    expect(changes[1]!.after).toBe('SEO')
  })

  it('ignores surrounding whitespace', () => {
    expect(compareVersions({ content: 'text\n' }, { content: 'text' })).toEqual([])
  })
})

describe('day grouping and relative times', () => {
  const now = new Date('2026-12-01T15:00:00')

  it('labels today, yesterday and older days', () => {
    expect(dayLabel('2026-12-01T08:00:00', now)).toBe('Today')
    expect(dayLabel('2026-11-30T23:30:00', now)).toBe('Yesterday')
    expect(dayLabel('2026-02-15T10:00:00', now)).toBe('15 Feb 2026')
  })

  it('groups consecutive items of the same day', () => {
    const groups = groupByDay([
      { id: 3, createdAt: '2026-12-01T14:00:00' },
      { id: 2, createdAt: '2026-12-01T09:00:00' },
      { id: 1, createdAt: '2026-11-20T09:00:00' }
    ], now)
    expect(groups.map(g => [g.label, g.items.map(i => i.id)])).toEqual([['Today', [3, 2]], ['20 Nov 2026', [1]]])
  })

  it('describes recent times relatively and older ones by time of day', () => {
    expect(relativeTime('2026-12-01T14:59:40', now)).toBe('just now')
    expect(relativeTime('2026-12-01T14:35:00', now)).toBe('25 min ago')
    expect(relativeTime('2026-12-01T12:00:00', now)).toBe('3 h ago')
    expect(relativeTime('2026-11-28T09:05:00', now)).toBe('09:05')
  })
})
