<script setup lang="ts">
import { type ArticleAdminDto, ArticleStatus, isScheduled, formatDateTime } from '~/types/article'

const props = defineProps<{
  articles: ArticleAdminDto[]
  loading?: boolean
  /** Search or filters are active: the empty state says nothing matched instead of inviting a first article. */
  filtered?: boolean
  /** Public website base URL (site setting); when set, live articles get a "view on site" link. */
  siteUrl?: string
}>()

const emit = defineEmits<{
  edit: [article: ArticleAdminDto]
  delete: [article: ArticleAdminDto]
}>()

function editPath(article: ArticleAdminDto): string {
  return `/articles/${article.id}/edit`
}

/** Live URL on the public site, only for articles that are published and not scheduled. */
function publicUrl(article: ArticleAdminDto): string | null {
  if (!props.siteUrl) return null
  if (article.status !== ArticleStatus.Published || isScheduled(article.status, article.publishedAt)) return null
  return `${props.siteUrl.replace(/\/+$/, '')}/blog/${article.slug}`
}

/** A click anywhere on the row opens the editor, except on its own links and buttons or while selecting text. */
function onRowClick(event: MouseEvent, article: ArticleAdminDto) {
  if ((event.target as HTMLElement).closest('a, button')) return
  if (window.getSelection()?.toString()) return
  emit('edit', article)
}

function formatDate(dateString: string | undefined): string {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}
</script>

<template>
  <div class="bg-white dark:bg-gray-800 shadow dark:shadow-gray-900/30 rounded-lg overflow-hidden">
    <!-- Loading state -->
    <div v-if="loading" class="p-8 text-center text-gray-500 dark:text-gray-400">
      <UiLoadingSpinner class="h-8 w-8 mx-auto text-primary-600" />
      <p class="mt-2">Loading articles...</p>
    </div>

    <!-- Empty state -->
    <div v-else-if="articles.length === 0" class="p-8 text-center text-gray-500 dark:text-gray-400">
      <UiIcon name="document-text" class="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
      <p class="mt-2">No articles found</p>
      <p class="text-sm">{{ filtered ? 'No articles match the search and filters.' : 'Get started by creating a new article.' }}</p>
    </div>

    <!-- Table -->
    <div v-else class="overflow-x-auto">
    <table class="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
      <thead class="bg-gray-50 dark:bg-gray-700">
        <tr>
          <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Title
          </th>
          <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Author
          </th>
          <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Category
          </th>
          <th scope="col" class="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Public
          </th>
          <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Status
          </th>
          <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Date
          </th>
          <th scope="col" class="relative px-6 py-3">
            <span class="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody class="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
        <tr
          v-for="article in articles"
          :key="article.id"
          class="group cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700"
          @click="onRowClick($event, article)"
        >
          <td class="px-6 py-4">
            <NuxtLink
              :to="editPath(article)"
              class="block text-sm font-medium text-gray-900 dark:text-gray-100 truncate max-w-xs group-hover:text-primary-700 dark:group-hover:text-primary-300 focus:outline-none focus-visible:underline"
            >
              {{ article.title }}
            </NuxtLink>
            <div class="text-sm text-gray-500 dark:text-gray-400 truncate max-w-xs">
              /{{ article.slug }}
            </div>
          </td>
          <td class="px-6 py-4 whitespace-nowrap">
            <div class="text-sm text-gray-900 dark:text-gray-100">{{ article.authorName || article.author?.name || '-' }}</div>
          </td>
          <td class="px-6 py-4 whitespace-nowrap">
            <div class="text-sm text-gray-900 dark:text-gray-100">{{ article.category?.name || '-' }}</div>
          </td>
          <td class="px-6 py-4 whitespace-nowrap text-center">
            <UiIcon v-if="!article.requiresSignIn" name="check" class="w-5 h-5 text-green-500" />
            <UiIcon v-else name="lock" class="w-5 h-5 text-gray-400 dark:text-gray-500" title="Requires sign-in" />
          </td>
          <td class="px-6 py-4 whitespace-nowrap">
            <ArticlesArticleStatusBadge :status="article.status" :published-at="article.publishedAt" />
          </td>
          <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
            <template v-if="isScheduled(article.status, article.publishedAt)">
              <span class="text-blue-700 dark:text-blue-300">{{ formatDateTime(article.publishedAt!) }}</span>
            </template>
            <template v-else>
              {{ formatDate(article.publishedAt || article.createdAt) }}
            </template>
          </td>
          <td class="px-6 py-4 whitespace-nowrap text-right">
            <div class="flex items-center justify-end gap-1">
              <a
                v-if="publicUrl(article)"
                :href="publicUrl(article)!"
                target="_blank"
                rel="noopener"
                class="p-1.5 rounded-md text-gray-400 hover:text-primary-600 hover:bg-gray-100 dark:text-gray-500 dark:hover:text-primary-300 dark:hover:bg-gray-600"
                :title="`View “${article.title}” on the site`"
                :aria-label="`View ${article.title} on the site`"
              >
                <UiIcon name="external-link" class="w-4 h-4" />
              </a>
              <button
                type="button"
                class="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 dark:text-gray-500 dark:hover:text-red-400 dark:hover:bg-red-900/30"
                :title="`Delete “${article.title}”`"
                :aria-label="`Delete ${article.title}`"
                @click="emit('delete', article)"
              >
                <UiIcon name="trash" class="w-4 h-4" />
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    </div>
  </div>
</template>
