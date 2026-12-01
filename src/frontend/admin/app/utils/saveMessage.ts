import { ArticleStatus, isScheduled } from '~/types/article'

/** Toast text after a manual save, saying what the save did for readers. */
export function saveToastMessage(
  previousStatus: ArticleStatus | undefined,
  status: ArticleStatus,
  publishedAt?: string | null,
  noun = 'Article'
): string {
  if (status === ArticleStatus.Published) {
    if (isScheduled(status, publishedAt)) return `${noun} scheduled`
    return previousStatus === ArticleStatus.Published ? 'Changes published' : `${noun} published`
  }
  if (status === ArticleStatus.Draft) {
    return previousStatus === ArticleStatus.Published ? `${noun} unpublished and saved as draft` : 'Draft saved'
  }
  if (status === ArticleStatus.Archived) return `${noun} archived`
  return 'Saved'
}
