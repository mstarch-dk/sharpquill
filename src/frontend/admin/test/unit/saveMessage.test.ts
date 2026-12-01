import { describe, expect, it } from 'vitest'
import { ArticleStatus } from '~/types/article'
import { saveToastMessage } from '~/utils/saveMessage'

const future = new Date(Date.now() + 86_400_000).toISOString()
const past = '2020-01-01T00:00:00Z'

describe('saveToastMessage', () => {
  it('describes a first publish, an update of a live article and a schedule', () => {
    expect(saveToastMessage(ArticleStatus.Draft, ArticleStatus.Published, past)).toBe('Article published')
    expect(saveToastMessage(undefined, ArticleStatus.Published, null)).toBe('Article published')
    expect(saveToastMessage(ArticleStatus.Published, ArticleStatus.Published, past)).toBe('Changes published')
    expect(saveToastMessage(ArticleStatus.Draft, ArticleStatus.Published, future)).toBe('Article scheduled')
  })

  it('describes drafts, unpublishing and archiving', () => {
    expect(saveToastMessage(ArticleStatus.Draft, ArticleStatus.Draft)).toBe('Draft saved')
    expect(saveToastMessage(ArticleStatus.Published, ArticleStatus.Draft)).toBe('Article unpublished and saved as draft')
    expect(saveToastMessage(ArticleStatus.Published, ArticleStatus.Archived)).toBe('Article archived')
  })

  it('uses the given noun for pages', () => {
    expect(saveToastMessage(undefined, ArticleStatus.Published, null, 'Page')).toBe('Page published')
  })
})
