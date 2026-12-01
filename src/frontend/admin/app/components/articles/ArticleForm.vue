<script setup lang="ts">
import type { CategoryDto, TagDto } from '~/types/api'
import { countLayoutWords, countWords, readingMinutes } from '~/utils/editorStats'
import { ArticleStatus, ContentType, isScheduled, formatDateTime, getStatusLabel, type ArticleCreateDto, type ArticleUpdateDto, type ArticleAdminDto, type ArticleVersionDetailDto, type FeaturedImageSize, type LayoutInputDto } from '~/types/article'

interface Props {
  article?: ArticleAdminDto
  categories?: CategoryDto[]
  tags?: TagDto[]
  contentType?: ContentType
  loading?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  submit: [data: ArticleCreateDto | ArticleUpdateDto]
  cancel: []
  change: []
}>()

const isEdit = computed(() => !!props.article)
const isPage = computed(() => props.contentType === ContentType.Page)
const entityLabel = computed(() => isPage.value ? 'Page' : 'Article')

// Form state
const title = ref(props.article?.title || '')
const slug = ref(props.article?.slug || '')
const content = ref(props.article?.content || '')
const excerpt = ref(props.article?.excerpt || '')
const metaTitle = ref(props.article?.metaTitle || '')
const metaDescription = ref(props.article?.metaDescription || '')
const categoryId = ref<number | undefined>(props.article?.category?.id)
const selectedTagIds = ref<number[]>(props.article?.tags?.map(t => t.id) || [])
const featuredImageId = ref<number | undefined>(props.article?.featuredImageId)
const featuredImageUrl = ref<string | undefined>(props.article?.featuredImageUrl)
const status = ref<ArticleStatus>(props.article?.status ?? ArticleStatus.Draft)
const commentsEnabled = ref(props.article?.commentsEnabled ?? true)
const requiresSignIn = ref(props.article?.requiresSignIn ?? false)
const pageStyle = ref<string>(props.article?.pageStyle ?? '')
const featuredImageSize = ref<FeaturedImageSize>(props.article?.featuredImageSize ?? 'medium')
const authorName = ref(props.article?.authorName || '')
// <input type="datetime-local"> works in the browser's local time without an offset; the API stores UTC.
function toLocalInputValue(iso: string): string {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const publishedAt = ref(props.article?.publishedAt ? toLocalInputValue(props.article.publishedAt) : '')
const publishedAtIso = computed(() => publishedAt.value ? new Date(publishedAt.value).toISOString() : undefined)
const scheduled = computed(() => isScheduled(status.value, publishedAtIso.value))

// Layout mode
const useLayoutMode = ref(!!props.article?.layout)
const layoutData = ref<LayoutInputDto>(
  props.article?.layout ?? { sections: [] }
)

// Auto-slug toggle (disabled for edit mode by default)
const autoSlug = ref(!isEdit.value)

// Validation errors
const errors = ref<Record<string, string>>({})

// --- Dirty tracking ---
// Snapshot baseline after nextTick to let TipTap normalize markdown→HTML roundtrip
const baseline = ref<string>('')

function buildSnapshot(): string {
  const sortedTags = [...selectedTagIds.value].sort((a, b) => a - b)
  return JSON.stringify({
    title: title.value,
    slug: slug.value,
    content: content.value,
    excerpt: excerpt.value,
    metaTitle: metaTitle.value,
    metaDescription: metaDescription.value,
    categoryId: categoryId.value,
    selectedTagIds: sortedTags,
    featuredImageId: featuredImageId.value,
    featuredImageSize: featuredImageSize.value,
    status: status.value,
    commentsEnabled: commentsEnabled.value,
    requiresSignIn: requiresSignIn.value,
    pageStyle: pageStyle.value,
    useLayoutMode: useLayoutMode.value,
    layoutData: layoutData.value,
    authorName: authorName.value,
    publishedAt: publishedAt.value
  })
}

const isDirty = computed(() => baseline.value !== '' && baseline.value !== buildSnapshot())

onMounted(() => {
  nextTick(() => {
    baseline.value = buildSnapshot()
  })
})

function markClean() {
  baseline.value = buildSnapshot()
}

function getFormData(): ArticleCreateDto | ArticleUpdateDto {
  return {
    title: title.value.trim(),
    slug: slug.value.trim(),
    content: useLayoutMode.value ? undefined : (content.value || undefined),
    layout: useLayoutMode.value && layoutData.value.sections.length > 0
      ? layoutData.value
      : undefined,
    excerpt: excerpt.value.trim() || undefined,
    metaTitle: metaTitle.value.trim() || undefined,
    metaDescription: metaDescription.value.trim() || undefined,
    featuredImageId: featuredImageId.value || undefined,
    categoryId: categoryId.value || undefined,
    tagIds: selectedTagIds.value.length > 0 ? selectedTagIds.value : undefined,
    status: status.value,
    commentsEnabled: commentsEnabled.value,
    requiresSignIn: requiresSignIn.value,
    pageStyle: pageStyle.value || undefined,
    featuredImageSize: featuredImageSize.value,
    authorName: authorName.value.trim() || undefined,
    publishedAt: publishedAtIso.value
  }
}

// Emit change on any field mutation
watch(
  [title, slug, content, excerpt, metaTitle, metaDescription, categoryId, selectedTagIds, featuredImageId, featuredImageSize, status, commentsEnabled, requiresSignIn, pageStyle, useLayoutMode, layoutData, authorName, publishedAt],
  () => { emit('change') },
  { deep: true }
)

// Validates and emits submit; also bound to Ctrl/Cmd+S
function submit() {
  if (props.loading) return
  handleSubmit()
}

// "Publish" next to "Save draft": switch the status, then save
function publishNow() {
  if (props.loading || !validate()) return
  status.value = ArticleStatus.Published
  emit('submit', getFormData())
}

useKeyboardShortcut('mod+s', submit)

/** Loads a saved version's fields into the form; they are saved like any edit (autosave or Save). */
function applyVersion(version: ArticleVersionDetailDto) {
  useLayoutMode.value = !!version.layout?.sections?.length
  if (useLayoutMode.value) layoutData.value = structuredClone(toRaw(version.layout!))
  else content.value = version.content ?? ''
  excerpt.value = version.excerpt ?? ''
  metaTitle.value = version.metaTitle ?? ''
  metaDescription.value = version.metaDescription ?? ''
  pageStyle.value = version.pageStyle ?? ''
  featuredImageSize.value = version.featuredImageSize ?? 'medium'
}

/** The versioned fields as they are in the editor now, for comparing with saved versions. */
const versionedFields = computed(() => ({
  content: useLayoutMode.value ? null : content.value,
  layout: useLayoutMode.value ? layoutData.value : null,
  excerpt: excerpt.value,
  metaTitle: metaTitle.value,
  metaDescription: metaDescription.value,
  pageStyle: pageStyle.value,
  featuredImageSize: featuredImageSize.value
}))

defineExpose({ isDirty, getFormData, markClean, submit, applyVersion, versionedFields })

// Title grows with its text (field-sizing does this natively where supported)
const titleInput = ref<HTMLTextAreaElement | null>(null)
function resizeTitle() {
  const el = titleInput.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}
watch(title, () => nextTick(resizeTitle))
onMounted(resizeTitle)

// --- Action bar ---
const wasPublished = computed(() => props.article?.status === ArticleStatus.Published)

/** The primary button says what the save does: draft, publish, schedule or update the live version. */
const primaryLabel = computed(() => {
  if (status.value === ArticleStatus.Draft) return wasPublished.value ? 'Save as draft' : 'Save draft'
  if (status.value === ArticleStatus.Published) {
    if (scheduled.value) return 'Schedule'
    return wasPublished.value ? 'Update' : 'Publish'
  }
  return 'Save'
})

const wordCount = computed(() => useLayoutMode.value ? countLayoutWords(layoutData.value) : countWords(content.value))
const readingTime = computed(() => readingMinutes(wordCount.value))

// --- SEO snippet preview ---
const publicPath = computed(() => `${isPage.value ? '/' : '/blog/'}${slug.value || 'slug'}`)
const snippetTitle = computed(() => metaTitle.value.trim() || title.value.trim() || `Untitled ${entityLabel.value.toLowerCase()}`)
const snippetDescription = computed(() => metaDescription.value.trim() || excerpt.value.trim())

// Collapsed-section summaries
const categoryName = computed(() => props.categories?.find(c => c.id === categoryId.value)?.name ?? '')
const pageStyleLabel = computed(() => pageStyleOptions.find(o => o.value === pageStyle.value)?.label ?? 'Default')

// Generate slug from title
function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/å/g, 'aa')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Watch title for auto-slug
watch(title, (newTitle) => {
  if (autoSlug.value) {
    slug.value = generateSlug(newTitle)
  }
})

// Validate layout blocks (mirrors backend IsValidLayout)
function validateLayout(): string | null {
  if (!useLayoutMode.value || layoutData.value.sections.length === 0) return null
  for (const section of layoutData.value.sections) {
    if (section.blocks.length === 0) return 'A section has no blocks'
    for (const block of section.blocks) {
      if (block.type === 'text' && !block.content?.trim()) return 'A text block has no content'
      if (block.type === 'image' && !block.mediaId) return 'An image block has no image selected'
      if (block.type === 'link' && !block.url) return 'A link block has no URL'
      if (block.type === 'code' && !block.content?.trim()) return 'A code block has no content'
      if (block.type === 'tweet' && !block.url) return 'A tweet block has no URL'
      if ((block.type === 'cards' || block.type === 'steps') && (!block.items || block.items.length === 0))
        return `A ${block.type} block has no items`
      if (block.type === 'cta' && !block.title?.trim()) return 'A CTA block requires a title'
    }
  }
  return null
}

// Validate form
function validate(): boolean {
  errors.value = {}

  if (!title.value.trim()) {
    errors.value.title = 'Title is required'
  } else if (title.value.length > 200) {
    errors.value.title = 'Title must be less than 200 characters'
  }

  if (!slug.value.trim()) {
    errors.value.slug = 'Slug is required'
  } else if (slug.value.length > 200) {
    errors.value.slug = 'Slug must be less than 200 characters'
  } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.value)) {
    errors.value.slug = 'Slug must contain only lowercase letters, numbers, and hyphens'
  }

  if (excerpt.value && excerpt.value.length > 500) {
    errors.value.excerpt = 'Excerpt must be less than 500 characters'
  }

  if (metaTitle.value && metaTitle.value.length > 70) {
    errors.value.metaTitle = 'Meta title must be less than 70 characters'
  }

  if (metaDescription.value && metaDescription.value.length > 160) {
    errors.value.metaDescription = 'Meta description must be less than 160 characters'
  }

  const layoutError = validateLayout()
  if (layoutError) {
    errors.value.layout = layoutError
  }

  return Object.keys(errors.value).length === 0
}

// Handle form submission
function handleSubmit() {
  if (!validate()) return
  emit('submit', getFormData())
}

// Toggle tag selection
function toggleTag(tagId: number) {
  const index = selectedTagIds.value.indexOf(tagId)
  if (index === -1) {
    selectedTagIds.value.push(tagId)
  } else {
    selectedTagIds.value.splice(index, 1)
  }
}

// Inline tag creation
const localTags = ref<TagDto[]>([...(props.tags ?? [])])
const createTagModalOpen = ref(false)

watch(() => props.tags, (newTags) => {
  if (newTags) {
    // Merge in any tags not already in localTags
    const existingIds = new Set(localTags.value.map(t => t.id))
    for (const tag of newTags) {
      if (!existingIds.has(tag.id)) {
        localTags.value.push(tag)
      }
    }
  }
})

function handleTagCreated(tag: TagDto) {
  localTags.value.push(tag)
  selectedTagIds.value.push(tag.id)
  createTagModalOpen.value = false
}

// Category options for select
const categoryOptions = computed(() =>
  (props.categories ?? []).map(c => ({ value: c.id, label: c.name }))
)

// Status options
const statusOptions = [
  { value: ArticleStatus.Draft, label: 'Draft' },
  { value: ArticleStatus.Published, label: 'Published' },
  { value: ArticleStatus.Archived, label: 'Archived' }
]

// Page hero style options
const pageStyleOptions = [
  {
    value: '',
    label: 'Default',
    description: 'Header text, then featured image below',
    preview: 'bg-white border-2 border-gray-200'
  },
  {
    value: 'hero-overlay',
    label: 'Hero Overlay',
    description: 'Featured image fills the header with title text overlaid',
    preview: 'bg-gradient-to-b from-gray-600 to-gray-900'
  },
  {
    value: 'blurred-hero',
    label: 'Blurred Hero',
    description: 'Featured image blurred as background behind the header',
    preview: 'bg-gray-300'
  },
  {
    value: 'gradient-header',
    label: 'Gradient Header',
    description: 'Bold theme-color gradient fills the header area',
    preview: 'bg-gradient-to-br from-primary-500 to-primary-700'
  }
]

const featuredImageSizeOptions: { value: FeaturedImageSize; label: string; description: string }[] = [
  {
    value: 'extra-small',
    label: 'Extra small',
    description: 'Compact (about 224px wide), e.g. a portrait or logo.'
  },
  {
    value: 'small',
    label: 'Small',
    description: 'Use thumbnail variant for compact display.'
  },
  {
    value: 'medium',
    label: 'Medium',
    description: 'Use medium variant for balanced quality and size.'
  },
  {
    value: 'original',
    label: 'Original',
    description: 'Use the full-size original image.'
  }
]
</script>

<template>
  <form class="lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-6" @submit.prevent="handleSubmit">
    <!-- Action bar: sticks under the header while writing -->
    <div class="sticky top-16 z-[5] -mx-4 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-200 bg-gray-100/90 px-4 py-2.5 backdrop-blur dark:border-gray-800 dark:bg-gray-900/90 sm:-mx-6 sm:px-6 lg:col-span-2 lg:-mx-8 lg:px-8">
      <div class="flex min-w-0 flex-1 items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
        <ArticlesArticleStatusBadge :status="status" :published-at="publishedAtIso" />
        <span v-if="wordCount > 0" class="hidden whitespace-nowrap sm:inline" data-testid="word-count">
          {{ wordCount.toLocaleString('en-US') }} {{ wordCount === 1 ? 'word' : 'words' }} · {{ readingTime }} min read
        </span>
        <slot name="status" />
      </div>
      <div class="flex items-center gap-2">
        <slot name="actions" />
        <UiButton type="button" variant="ghost" size="sm" @click="$emit('cancel')">
          Close
        </UiButton>
        <UiButton
          v-if="status === ArticleStatus.Draft"
          type="button"
          variant="secondary"
          size="sm"
          :disabled="loading"
          @click="publishNow"
        >
          Publish
        </UiButton>
        <UiButton type="submit" size="sm" :loading="loading" title="Save (Ctrl+S)">
          {{ primaryLabel }}
        </UiButton>
      </div>
    </div>

    <!-- Writing column -->
    <div class="min-w-0 space-y-4">
      <div class="bg-white dark:bg-gray-800 shadow dark:shadow-gray-900/30 rounded-lg px-6 pb-6 pt-5">
        <!-- Title -->
        <label for="article-title" class="sr-only">Title</label>
        <textarea
          id="article-title"
          ref="titleInput"
          v-model="title"
          rows="1"
          :maxlength="200"
          :placeholder="`${entityLabel} title`"
          class="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-3xl font-bold leading-tight text-gray-900 placeholder-gray-300 focus:outline-none focus:ring-0 dark:text-gray-100 dark:placeholder-gray-600"
          @keydown.enter.prevent
        />
        <p v-if="errors.title" class="mt-1 text-sm text-red-600 dark:text-red-400">{{ errors.title }}</p>

        <!-- Slug -->
        <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <div class="flex min-w-0 flex-1 items-center text-gray-500 dark:text-gray-400">
            <span class="select-none">{{ isPage ? '/' : '/blog/' }}</span>
            <label for="article-slug" class="sr-only">Slug</label>
            <input
              id="article-slug"
              v-model="slug"
              :maxlength="200"
              :disabled="autoSlug"
              placeholder="slug"
              class="min-w-0 flex-1 rounded border-0 bg-transparent px-1 py-0.5 text-gray-700 focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:cursor-not-allowed disabled:text-gray-400 dark:text-gray-300 dark:disabled:text-gray-500"
            />
          </div>
          <label class="flex items-center text-xs text-gray-500 dark:text-gray-400">
            <input
              v-model="autoSlug"
              type="checkbox"
              class="mr-1.5 h-3.5 w-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 dark:border-gray-600"
            />
            Auto from title
          </label>
        </div>
        <p v-if="errors.slug" class="mt-1 text-sm text-red-600 dark:text-red-400">{{ errors.slug }}</p>

        <!-- Content Mode Toggle -->
        <div class="mt-5 mb-3 flex items-center gap-3">
          <label class="relative inline-flex items-center cursor-pointer">
            <input
              v-model="useLayoutMode"
              type="checkbox"
              class="sr-only peer"
            />
            <div class="w-9 h-5 bg-gray-200 dark:bg-gray-600 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 dark:after:border-gray-600 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
          </label>
          <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
            {{ useLayoutMode ? 'Layout Mode' : 'Simple Editor' }}
          </span>
          <span class="text-xs text-gray-500 dark:text-gray-400">
            {{ useLayoutMode ? 'Build structured layouts with sections and blocks' : 'Single content editor' }}
          </span>
        </div>

        <!-- Simple Content Editor -->
        <EditorTipTapEditor
          v-if="!useLayoutMode"
          v-model="content"
          comfortable
          :placeholder="`Write your ${entityLabel.toLowerCase()}...`"
          :error="errors.content"
        />

        <!-- Layout Editor -->
        <div v-else>
          <ArticleLayoutEditor v-model="layoutData" />
          <p v-if="errors.layout" class="mt-2 text-sm text-red-600 dark:text-red-400">{{ errors.layout }}</p>
        </div>
      </div>
    </div>

    <!-- Sidebar -->
    <aside class="mt-4 space-y-4 lg:sticky lg:top-[8.25rem] lg:mt-0 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pb-4">
      <!-- Publish -->
      <ArticlesFormSection title="Publish" :summary="getStatusLabel(status, publishedAtIso)">
        <UiSelect
          v-model="status"
          :options="statusOptions"
          label="Status"
          required
        />
        <div v-if="!isPage">
          <label for="article-published-at" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Publish date</label>
          <input
            id="article-published-at"
            v-model="publishedAt"
            type="datetime-local"
            class="block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
          <p v-if="scheduled" class="mt-1 text-xs font-medium text-blue-700 dark:text-blue-300" data-testid="scheduled-hint">
            Scheduled: goes live {{ formatDateTime(publishedAtIso!) }} (your local time). Hidden on the public site until then.
          </p>
          <p v-else class="mt-1 text-xs text-gray-500 dark:text-gray-400">Empty = the moment it is published. A future date with status Published schedules it.</p>
        </div>
        <template v-if="!isPage">
          <label class="flex items-start gap-2.5 cursor-pointer">
            <input
              v-model="commentsEnabled"
              type="checkbox"
              class="mt-0.5 h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500"
            />
            <span>
              <span class="block text-sm font-medium text-gray-700 dark:text-gray-300">Enable comments</span>
              <span class="block text-xs text-gray-500 dark:text-gray-400">Visitors can comment on this article</span>
            </span>
          </label>
          <label class="flex items-start gap-2.5 cursor-pointer">
            <input
              v-model="requiresSignIn"
              type="checkbox"
              class="mt-0.5 h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500"
            />
            <span>
              <span class="block text-sm font-medium text-gray-700 dark:text-gray-300">Requires sign-in</span>
              <span class="block text-xs text-gray-500 dark:text-gray-400">Only signed-in website users can read it</span>
            </span>
          </label>
        </template>
      </ArticlesFormSection>

      <!-- Organization (articles only) -->
      <ArticlesFormSection v-if="!isPage" title="Organization" :summary="categoryName">
        <UiSelect
          v-model="categoryId"
          :options="categoryOptions"
          label="Category"
          placeholder="Select a category"
        />

        <div>
          <span class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Tags</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="tag in localTags"
              :key="tag.id"
              type="button"
              class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium transition-colors"
              :class="selectedTagIds.includes(tag.id)
                ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-800 dark:text-primary-200 ring-2 ring-primary-500'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'"
              :aria-pressed="selectedTagIds.includes(tag.id)"
              @click="toggleTag(tag.id)"
            >
              {{ tag.name }}
            </button>
            <button
              type="button"
              class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border-2 border-dashed border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-primary-400 hover:text-primary-600 dark:hover:border-primary-500 dark:hover:text-primary-400 transition-colors"
              @click="createTagModalOpen = true"
            >
              <UiIcon name="plus" class="w-3 h-3 mr-1" />
              New tag
            </button>
          </div>
        </div>

        <UiInput
          v-model="authorName"
          label="Author name"
          placeholder="Display name for the author"
          :maxlength="200"
        />

        <ArticlesCreateTagModal
          :open="createTagModalOpen"
          @close="createTagModalOpen = false"
          @created="handleTagCreated"
        />
      </ArticlesFormSection>

      <!-- Featured image -->
      <ArticlesFormSection title="Featured image" :summary="featuredImageId ? 'Set' : 'None'">
        <MediaPickerField
          v-model="featuredImageId"
          :image-url="featuredImageUrl"
          @update:image-url="featuredImageUrl = $event"
        />
        <UiSelect
          v-model="featuredImageSize"
          :options="featuredImageSizeOptions"
          label="Size"
        />
      </ArticlesFormSection>

      <!-- Excerpt -->
      <ArticlesFormSection title="Excerpt" :summary="excerpt ? `${excerpt.length} characters` : 'None'" :open="!!excerpt">
        <UiTextarea
          v-model="excerpt"
          placeholder="Brief summary shown in lists and previews"
          :error="errors.excerpt"
          :hint="`${excerpt.length}/500`"
          :maxlength="500"
          :rows="4"
        />
      </ArticlesFormSection>

      <!-- Page style -->
      <ArticlesFormSection title="Page style" :summary="pageStyleLabel" :open="false">
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="option in pageStyleOptions"
            :key="option.value"
            type="button"
            class="flex flex-col items-start gap-1.5 p-2 rounded-lg border-2 text-left transition-all"
            :class="pageStyle === option.value
              ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30'
              : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'"
            :title="option.description"
            :aria-pressed="pageStyle === option.value"
            @click="pageStyle = option.value"
          >
            <div class="w-full h-7 rounded" :class="option.preview" />
            <span class="text-xs font-medium text-gray-900 dark:text-gray-100">{{ option.label }}</span>
          </button>
        </div>
      </ArticlesFormSection>

      <!-- SEO -->
      <ArticlesFormSection title="SEO" :summary="metaTitle || metaDescription ? 'Custom' : 'From title and excerpt'" :open="false">
        <!-- Search result preview -->
        <div class="rounded-md border border-gray-200 dark:border-gray-700 p-3" data-testid="seo-snippet">
          <p class="truncate text-xs text-gray-500 dark:text-gray-400">{{ publicPath }}</p>
          <p class="mt-0.5 line-clamp-2 text-sm font-medium text-blue-700 dark:text-blue-300">{{ snippetTitle }}</p>
          <p class="mt-0.5 line-clamp-3 text-xs text-gray-600 dark:text-gray-400">
            {{ snippetDescription || 'No description yet: add an excerpt or a meta description.' }}
          </p>
        </div>
        <UiInput
          v-model="metaTitle"
          label="Meta title"
          placeholder="Defaults to the title"
          :error="errors.metaTitle"
          :hint="`${metaTitle.length}/70`"
          :maxlength="70"
        />
        <UiTextarea
          v-model="metaDescription"
          label="Meta description"
          placeholder="Defaults to the excerpt"
          :error="errors.metaDescription"
          :hint="`${metaDescription.length}/160`"
          :maxlength="160"
          :rows="3"
        />
      </ArticlesFormSection>
    </aside>
  </form>
</template>
