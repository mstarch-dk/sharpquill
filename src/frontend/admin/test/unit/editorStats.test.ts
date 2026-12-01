import { describe, expect, it } from 'vitest'
import { countLayoutWords, countWords, readingMinutes } from '~/utils/editorStats'

describe('countWords', () => {
  it('counts plain words, including Danish letters and contractions', () => {
    expect(countWords('Tidens ånd er svær at få øje på')).toBe(8)
    expect(countWords("It's the reader's turn")).toBe(4)
  })

  it('is 0 for empty input', () => {
    expect(countWords('')).toBe(0)
    expect(countWords(undefined)).toBe(0)
    expect(countWords('   \n ')).toBe(0)
  })

  it('ignores Markdown syntax but keeps link text', () => {
    expect(countWords('## A heading\n\n> quoted **bold** _it_\n\n- one\n- two')).toBe(7)
    expect(countWords('See [the docs](https://example.com/very/long/path) now')).toBe(4)
  })

  it('skips images, code fences and inline HTML', () => {
    expect(countWords('![alt text](/uploads/a.png)\n\n```js\nconst a = 1\n```\n\nafter <br> it')).toBe(2)
  })
})

describe('countLayoutWords', () => {
  it('counts text fields and card items, skips code, and recurses into containers', () => {
    const layout = {
      sections: [{
        type: 'full',
        blocks: [
          { type: 'text', content: 'one two three' },
          { type: 'code', content: 'not counted at all' },
          { type: 'cards', heading: 'Card heading', items: [{ title: 'First', description: 'a b' }] },
          { type: 'container', sections: [{ type: 'full', blocks: [{ type: 'cta', title: 'Join us' }] }] }
        ]
      }]
    }
    // 3 + 2 (heading) + 1 + 2 + 2 (cta)
    expect(countLayoutWords(layout as never)).toBe(10)
  })

  it('is 0 without a layout', () => {
    expect(countLayoutWords(undefined)).toBe(0)
    expect(countLayoutWords({ sections: [] })).toBe(0)
  })
})

describe('readingMinutes', () => {
  it('rounds at about 230 words per minute with a minimum of 1', () => {
    expect(readingMinutes(0)).toBe(0)
    expect(readingMinutes(10)).toBe(1)
    expect(readingMinutes(1150)).toBe(5)
  })
})
