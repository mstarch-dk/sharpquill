<script setup lang="ts">
import type { ArticleVersionDto, ArticleVersionDetailDto } from '~/types/article'
import { compareVersions, groupByDay, relativeTime, type VersionedFields } from '~/utils/versionDiff'
import { sanitizeHtml } from '#layer/utils/sanitizeHtml'
import { marked } from 'marked'

const props = defineProps<{
  articleId: number
  publishedVersionId?: number
  /** What the editor holds right now (including unsaved changes); versions are compared against it. */
  current?: VersionedFields
  /** Changes when a save may have added a version (e.g. the version count), so the list reloads. */
  refreshKey?: number
}>()

const emit = defineEmits<{
  versionPublished: []
  restore: [version: ArticleVersionDetailDto]
}>()

const { getVersions, getVersion, publishVersion } = useAdminArticles()
const { confirm } = useConfirm()
const toast = useToast()

const versions = ref<ArticleVersionDto[]>([])
const selectedVersion = ref<ArticleVersionDetailDto | null>(null)
const detailView = ref<'changes' | 'content'>('changes')
const isLoading = ref(true)
const isPublishing = ref(false)
const error = ref('')

const latestVersionId = computed(() => versions.value[0]?.id)
const groups = computed(() => groupByDay(versions.value))

async function loadVersions() {
  isLoading.value = versions.value.length === 0
  error.value = ''
  try {
    const response = await getVersions(props.articleId)
    versions.value = response.data
  } catch {
    error.value = 'Failed to load versions'
  } finally {
    isLoading.value = false
  }
}

async function viewVersion(versionId: number) {
  error.value = ''
  try {
    const response = await getVersion(props.articleId, versionId)
    selectedVersion.value = response.data
    detailView.value = 'changes'
  } catch {
    error.value = 'Failed to load version details'
  }
}

/** Differences from this version to the editor's current state. */
const changes = computed(() =>
  selectedVersion.value && props.current ? compareVersions(selectedVersion.value, props.current) : []
)

const renderedContent = computed(() => {
  const content = selectedVersion.value?.content
  return content ? sanitizeHtml(marked.parse(content, { async: false }) as string) : ''
})

async function handlePublish(versionId: number) {
  const version = versions.value.find(v => v.id === versionId)
  const ok = await confirm({
    title: 'Publish this version?',
    message: `Version ${version?.versionNumber ?? ''} becomes what readers see on the site. The editor keeps its current content.`,
    confirmLabel: 'Publish version'
  })
  if (!ok) return

  isPublishing.value = true
  error.value = ''
  try {
    await publishVersion(props.articleId, versionId)
    emit('versionPublished')
    await loadVersions()
    toast.success(`Version ${version?.versionNumber ?? ''} is now published`)
  } catch {
    error.value = 'Failed to publish version'
    toast.error(error.value)
  } finally {
    isPublishing.value = false
  }
}

function handleRestore() {
  if (selectedVersion.value) emit('restore', selectedVersion.value)
}

function closeDetail() {
  selectedVersion.value = null
}

function formatFull(dateStr: string): string {
  return new Date(dateStr).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

watch(() => props.refreshKey, loadVersions)
onMounted(loadVersions)
</script>

<template>
  <div>
    <!-- Error -->
    <div v-if="error" class="mb-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg">
      {{ error }}
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="text-center py-8">
      <UiLoadingSpinner class="h-6 w-6 mx-auto text-primary-600" />
    </div>

    <!-- Version detail -->
    <div v-else-if="selectedVersion" class="bg-white dark:bg-gray-800 shadow dark:shadow-gray-900/30 rounded-lg">
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-200 dark:border-gray-700">
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
            aria-label="Back to all versions"
            title="Back to all versions"
            @click="closeDetail"
          >
            <UiIcon name="arrow-uturn-left" class="w-4 h-4" />
          </button>
          <div>
            <h3 class="text-base font-semibold text-gray-900 dark:text-gray-100">
              Version {{ selectedVersion.versionNumber }}
              <span v-if="selectedVersion.id === publishedVersionId" class="ml-1.5 align-middle inline-flex items-center px-2 py-0.5 text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 rounded-full">
                Published
              </span>
            </h3>
            <p class="text-xs text-gray-500 dark:text-gray-400">Saved {{ formatFull(selectedVersion.createdAt) }}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <UiButton
            variant="secondary"
            size="sm"
            :disabled="changes.length === 0"
            title="Puts this version's content back into the editor; it is then saved like any other edit"
            @click="handleRestore"
          >
            Restore to editor
          </UiButton>
          <UiButton
            v-if="selectedVersion.id !== publishedVersionId"
            size="sm"
            :loading="isPublishing"
            @click="handlePublish(selectedVersion.id)"
          >
            Publish this version
          </UiButton>
        </div>
      </div>

      <!-- View switch -->
      <div class="flex gap-1 px-4 pt-3">
        <button
          v-for="view in (['changes', 'content'] as const)"
          :key="view"
          type="button"
          class="px-3 py-1.5 text-sm rounded-md transition-colors"
          :class="detailView === view
            ? 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-medium'
            : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'"
          :aria-pressed="detailView === view"
          @click="detailView = view"
        >
          {{ view === 'changes' ? 'Changes vs. editor' : 'Content' }}
        </button>
      </div>

      <!-- Changes -->
      <div v-if="detailView === 'changes'" class="p-4 space-y-5" data-testid="version-changes">
        <p v-if="changes.length === 0" class="text-sm text-gray-500 dark:text-gray-400">
          Identical to what is in the editor now.
        </p>
        <template v-else>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            <span class="inline-block rounded px-1 bg-red-100 text-red-800 line-through dark:bg-red-900/40 dark:text-red-200">Struck</span>
            text is only in this version;
            <span class="inline-block rounded px-1 bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200">highlighted</span>
            text is only in the editor.
          </p>
          <section v-for="change in changes" :key="change.field">
            <h4 class="mb-1.5 flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
              {{ change.label }}
              <span class="text-xs font-normal text-gray-500 dark:text-gray-400">
                <span class="text-green-700 dark:text-green-400">+{{ change.diff.added }}</span>
                <span class="ml-1 text-red-700 dark:text-red-400">−{{ change.diff.removed }}</span>
                words
              </span>
            </h4>
            <div class="max-h-[60vh] overflow-y-auto rounded-md bg-gray-50 dark:bg-gray-900/50 p-3 text-sm leading-relaxed text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-words">
              <template v-for="(segment, i) in change.diff.segments" :key="i">
                <del v-if="segment.kind === 'removed'" class="rounded-sm bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200">{{ segment.text }}</del>
                <ins v-else-if="segment.kind === 'added'" class="rounded-sm bg-green-100 text-green-800 no-underline dark:bg-green-900/40 dark:text-green-200">{{ segment.text }}</ins>
                <span v-else>{{ segment.text }}</span>
              </template>
            </div>
          </section>
        </template>
      </div>

      <!-- Content as readers saw it -->
      <div v-else class="p-4 space-y-4">
        <div v-if="selectedVersion.excerpt">
          <h4 class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Excerpt</h4>
          <p class="mt-1 text-sm text-gray-900 dark:text-gray-100">{{ selectedVersion.excerpt }}</p>
        </div>
        <!-- eslint-disable-next-line vue/no-v-html -- sanitized above -->
        <div v-if="renderedContent" class="prose prose-base max-w-[70ch] dark:prose-invert" v-html="renderedContent" />
        <p v-else-if="selectedVersion.layout" class="text-sm text-gray-500 dark:text-gray-400">
          This version uses layout mode; see "Changes vs. editor" for its text, or Restore it to see it in the layout editor.
        </p>
        <div v-if="selectedVersion.metaTitle || selectedVersion.metaDescription" class="border-t border-gray-200 dark:border-gray-700 pt-3">
          <h4 class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">SEO</h4>
          <p v-if="selectedVersion.metaTitle" class="mt-1 text-sm text-gray-900 dark:text-gray-100">{{ selectedVersion.metaTitle }}</p>
          <p v-if="selectedVersion.metaDescription" class="mt-0.5 text-sm text-gray-600 dark:text-gray-400">{{ selectedVersion.metaDescription }}</p>
        </div>
      </div>
    </div>

    <!-- Version list, grouped by day -->
    <div v-else>
      <div v-if="versions.length === 0" class="text-center py-8 text-gray-500 dark:text-gray-400">
        No versions found.
      </div>
      <div v-else class="space-y-5">
        <section v-for="group in groups" :key="group.label">
          <h3 class="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{{ group.label }}</h3>
          <ul class="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800 shadow dark:shadow-gray-900/30 rounded-lg">
            <li
              v-for="version in group.items"
              :key="version.id"
              class="group flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50"
              @click="viewVersion(version.id)"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span class="text-sm font-medium text-gray-900 dark:text-gray-100">Version {{ version.versionNumber }}</span>
                <span class="text-sm text-gray-500 dark:text-gray-400" :title="formatFull(version.createdAt)">{{ relativeTime(version.createdAt) }}</span>
                <span v-if="version.id === publishedVersionId" class="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 rounded-full">
                  Published
                </span>
                <span v-if="version.id === latestVersionId" class="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full">
                  Latest
                </span>
              </div>
              <button
                type="button"
                class="flex-shrink-0 rounded-md px-2.5 py-1 text-sm text-primary-700 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-900/30"
                @click.stop="viewVersion(version.id)"
              >
                Compare
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
