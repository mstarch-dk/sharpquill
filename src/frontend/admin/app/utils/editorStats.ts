import type { SectionInputDto } from '#layer/types/layout'

/** Words in a Markdown text, ignoring syntax: images, link targets, code fences, heading/list/quote markers. */
export function countWords(markdown: string | null | undefined): number {
  if (!markdown) return 0
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')          // fenced code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')     // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')   // links: keep the text
    .replace(/<[^>]+>/g, ' ')                 // inline HTML
    .replace(/[#>*_`~|-]+/g, ' ')              // markers
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu)
  return words ? words.length : 0
}

/** Words in the text-bearing fields of a layout, including blocks nested in containers. Code blocks are skipped. */
export function countLayoutWords(layout: { sections: SectionInputDto[] } | null | undefined): number {
  if (!layout) return 0
  let total = 0
  for (const section of layout.sections) {
    for (const block of section.blocks) {
      if (block.type !== 'code') {
        total += countWords(block.content) + countWords(block.title) + countWords(block.heading)
          + countWords(block.description) + countWords(block.caption)
        for (const item of block.items ?? []) {
          total += countWords(item.title) + countWords(item.description)
        }
      }
      if (block.sections) total += countLayoutWords({ sections: block.sections })
    }
  }
  return total
}

/** Minutes to read at about 230 words per minute; at least 1 when there is any text. */
export function readingMinutes(words: number): number {
  return words === 0 ? 0 : Math.max(1, Math.round(words / 230))
}
