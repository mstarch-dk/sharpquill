<script setup lang="ts">
import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type {
  ArticleAdminDto,
  ArticleListFilters,
  ArticleListSort,
  ArticleListStatusFilter
} from '~/types/article'
import type { ApiError } from '~/types/api'

definePageMeta({
  middleware: 'auth'
})

useHead({
  title: 'Articles'
})

const route = useRoute()
const router = useRouter()
const { getArticles, deleteArticle } = useAdminArticles()
const { getCategories } = useAdminCategories()
const { getAuthors } = useAdminAuthors()
const { isAdmin } = useAuth()

const pageSize = 10

const statusOptions: { value: ArticleListStatusFilter, label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'archived', label: 'Archived' }
]

// Relevance is the default while searching (the empty choice), so it needs no option of its own.
const sortOptions: { value: ArticleListSort, label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'title', label: 'Title A-Z' }
]

const { siteUrl } = useSiteSettings()

const categoryOptions = ref<{ value: number, label: string }[]>([])
const authorOptions = ref<{ value: number, label: string }[]>([])

// The URL query is the source of truth for page and filters, so reload, links and back/forward restore the list.
function queryString(query: LocationQuery, key: string): string | undefined {
  const value = query[key]
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' && first.trim() !== '' ? first.trim() : undefined
}

function queryNumber(query: LocationQuery, key: string): number | undefined {
  const value = Number(queryString(query, key))
  return Number.isInteger(value) && value > 0 ? value : undefined
}

function oneOf<T extends string>(value: string | undefined, allowed: { value: T }[]): T | undefined {
  return allowed.find(o => o.value === value)?.value
}

const filters = computed<ArticleListFilters>(() => ({
  search: queryString(route.query, 'search'),
  status: oneOf(queryString(route.query, 'status'), statusOptions),
  categoryId: queryNumber(route.query, 'categoryId'),
  authorId: queryNumber(route.query, 'authorId'),
  sort: oneOf(queryString(route.query, 'sort'), sortOptions)
}))

const currentPage = computed({
  get: () => queryNumber(route.query, 'page') ?? 1,
  set: (page: number) => updateQuery({ page: page > 1 ? page : undefined }, false)
})

// Without a search the empty choice already means newest first, so that option is not listed twice.
const sortSelectOptions = computed(() =>
  filters.value.search ? sortOptions : sortOptions.filter(o => o.value !== 'newest'))
const sortSelectValue = computed(() =>
  !filters.value.search && filters.value.sort === 'newest' ? undefined : filters.value.sort)

const hasFilters = computed(() => Object.values(filters.value).some(v => v !== undefined))

/** Writes changes into the URL query; a filter change starts again at page 1. */
function updateQuery(changes: Partial<Record<keyof ArticleListFilters | 'page', string | number | undefined>>, resetPage = true) {
  const query: LocationQueryRaw = { ...route.query, ...changes }
  if (resetPage) delete query.page
  for (const key of Object.keys(query)) {
    if (query[key] === undefined || query[key] === '') delete query[key]
  }
  router.push({ query })
}

function clearFilters() {
  searchInput.value = ''
  router.push({ query: {} })
}

// Search box: typed text goes into the URL after a short pause, and follows the URL on back/forward.
const searchInput = ref(filters.value.search ?? '')
let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(searchInput, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (value.trim() !== (filters.value.search ?? '')) updateQuery({ search: value.trim() || undefined })
  }, 300)
})

watch(() => filters.value.search, (search) => {
  if ((search ?? '') !== searchInput.value.trim()) searchInput.value = search ?? ''
})

onBeforeUnmount(() => clearTimeout(searchTimer))

// Status tabs with counts. The counts follow search, category and author, but not the status itself.
const statusTabs: { value: ArticleListStatusFilter | undefined, label: string }[] = [
  { value: undefined, label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' }
]
const statusCounts = ref<Record<string, number | undefined>>({})
const countFilters = computed(() => ({
  search: filters.value.search,
  categoryId: filters.value.categoryId,
  authorId: filters.value.authorId
}))
let countRequestId = 0

async function fetchStatusCounts() {
  const thisRequest = ++countRequestId
  try {
    const totals = await Promise.all(statusTabs.map(tab =>
      getArticles(1, 1, { ...countFilters.value, status: tab.value }).then(r => r.meta?.totalCount)))
    if (thisRequest !== countRequestId) return
    statusCounts.value = Object.fromEntries(statusTabs.map((tab, i) => [tab.value ?? 'all', totals[i]]))
  } catch {
    // Counts are a convenience: the tabs still filter without them
  }
}

watch(() => JSON.stringify(countFilters.value), (now, before) => {
  if (now !== before && route.name === listRouteName) fetchStatusCounts()
})

// Data state
const articles = ref<ArticleAdminDto[]>([])
const totalPages = ref(0)
const isLoading = ref(true)
const error = ref('')
const deleteError = ref('')

// Delete modal state
const deleteModalOpen = ref(false)
const articleToDelete = ref<ArticleAdminDto | null>(null)
const isDeleting = ref(false)

// Only the latest request may fill the list, so a slow earlier search cannot overwrite a newer one.
let requestId = 0

async function fetchArticles() {
  const thisRequest = ++requestId
  isLoading.value = true
  error.value = ''

  try {
    const response = await getArticles(currentPage.value, pageSize, filters.value)
    if (thisRequest !== requestId) return
    articles.value = response.data
    totalPages.value = response.meta?.totalPages || 1
  } catch (e) {
    if (thisRequest !== requestId) return
    error.value = 'Failed to load articles'
    console.error('Failed to load articles:', e)
  } finally {
    if (thisRequest === requestId) isLoading.value = false
  }
}

async function loadFilterOptions() {
  try {
    const categories = await getCategories()
    categoryOptions.value = categories.data.map(c => ({ value: c.id, label: c.name }))
  } catch (e) {
    console.error('Failed to load categories:', e)
  }

  // The author list is admin-only; other authors get no author filter.
  if (!isAdmin.value) return
  try {
    const authors = await getAuthors()
    authorOptions.value = authors.data.map(a => ({ value: a.id, label: a.name || a.email }))
  } catch (e) {
    console.error('Failed to load authors:', e)
  }
}

// Refetch when the query changes on this page (not when navigating away to another page).
const listRouteName = route.name
watch(() => route.query, () => {
  if (route.name === listRouteName) fetchArticles()
})

onMounted(() => {
  fetchArticles()
  fetchStatusCounts()
  loadFilterOptions()
})

// Navigation handlers
function handleEdit(article: ArticleAdminDto) {
  router.push(`/articles/${article.id}/edit`)
}

function handleDeleteClick(article: ArticleAdminDto) {
  articleToDelete.value = article
  deleteError.value = ''
  deleteModalOpen.value = true
}

async function handleDeleteConfirm() {
  if (!articleToDelete.value) return

  isDeleting.value = true

  try {
    await deleteArticle(articleToDelete.value.id)
    deleteModalOpen.value = false
    articleToDelete.value = null
    await fetchArticles()
    fetchStatusCounts()
  } catch (e) {
    console.error('Failed to delete article:', e)
    const apiError = e as { data?: ApiError }
    deleteError.value = apiError.data?.error?.message || 'The article could not be deleted. Please try again.'
  } finally {
    isDeleting.value = false
  }
}
</script>

<template>
  <div>
    <!-- Header -->
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-gray-100">Articles</h1>
      <NuxtLink to="/articles/create">
        <UiButton>
          <UiIcon name="plus" class="w-4 h-4 mr-1.5" />
          New Article
        </UiButton>
      </NuxtLink>
    </div>

    <!-- Error -->
    <div v-if="error" class="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg">
      {{ error }}
    </div>

    <!-- Status tabs -->
    <nav class="mb-4 flex flex-wrap gap-x-1 border-b border-gray-200 dark:border-gray-700" aria-label="Filter by status">
      <button
        v-for="tab in statusTabs"
        :key="tab.label"
        type="button"
        class="-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-2.5 text-sm font-medium transition-colors"
        :class="filters.status === tab.value
          ? 'border-primary-600 text-primary-700 dark:border-primary-400 dark:text-primary-300'
          : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-gray-600 dark:hover:text-gray-200'"
        :aria-current="filters.status === tab.value ? 'page' : undefined"
        @click="updateQuery({ status: tab.value })"
      >
        {{ tab.label }}
        <span
          v-if="statusCounts[tab.value ?? 'all'] !== undefined"
          class="rounded-full px-2 py-0.5 text-xs"
          :class="filters.status === tab.value
            ? 'bg-primary-100 text-primary-800 dark:bg-primary-900/50 dark:text-primary-200'
            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'"
        >
          {{ statusCounts[tab.value ?? 'all'] }}
        </span>
      </button>
    </nav>

    <!-- Search and filters -->
    <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div class="sm:col-span-2 lg:col-span-2">
        <ArticlesArticleJumpSearch v-model="searchInput" label="Search" placeholder="Title or text" />
      </div>
      <UiSelect
        :model-value="filters.categoryId"
        :options="categoryOptions"
        label="Category"
        placeholder="All categories"
        @update:model-value="updateQuery({ categoryId: $event })"
      />
      <UiSelect
        v-if="isAdmin"
        :model-value="filters.authorId"
        :options="authorOptions"
        label="Author"
        placeholder="All authors"
        @update:model-value="updateQuery({ authorId: $event })"
      />
      <UiSelect
        :model-value="sortSelectValue"
        :options="sortSelectOptions"
        label="Sort"
        :placeholder="filters.search ? 'Best match' : 'Newest first'"
        @update:model-value="updateQuery({ sort: $event })"
      />
    </div>
    <div v-if="hasFilters" class="mb-4 -mt-1">
      <button
        type="button"
        class="text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
        @click="clearFilters"
      >
        Clear search and filters
      </button>
    </div>

    <!-- Article list -->
    <ArticlesArticleList
      :articles="articles"
      :loading="isLoading"
      :filtered="hasFilters"
      :site-url="siteUrl"
      @edit="handleEdit"
      @delete="handleDeleteClick"
    />

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="mt-6">
      <UiPagination
        v-model:current-page="currentPage"
        :total-pages="totalPages"
      />
    </div>

    <!-- Delete modal -->
    <ArticlesDeleteArticleModal
      :open="deleteModalOpen"
      :article="articleToDelete"
      :loading="isDeleting"
      :error="deleteError"
      @close="deleteModalOpen = false"
      @confirm="handleDeleteConfirm"
    />
  </div>
</template>
