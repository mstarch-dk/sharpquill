<script setup lang="ts">
// ⌘K / Ctrl+K: jump to any admin section, start a new article or page, or open an article by title.
import { getStatusLabel } from '~/types/article'

interface PaletteItem {
  key: string
  group: 'Actions' | 'Go to' | 'Articles'
  label: string
  href: string
  icon: string
  hint?: string
}

const router = useRouter()
const navigation = useAdminSections()
const { isOpen, open, close } = useCommandPalette()
const { suggestions, update, clear } = useArticleSuggestions()

const query = ref('')
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)
const listId = useId()

useKeyboardShortcut('mod+k', () => (isOpen.value ? close() : open()))

const actions: PaletteItem[] = [
  { key: 'new-article', group: 'Actions', label: 'New article', href: '/articles/create', icon: 'plus' },
  { key: 'new-page', group: 'Actions', label: 'New page', href: '/pages/create', icon: 'plus' }
]

const items = computed<PaletteItem[]>(() => {
  const q = query.value.trim().toLowerCase()
  const matches = (label: string) => !q || label.toLowerCase().includes(q)
  const nav: PaletteItem[] = navigation.value.map(n => ({
    key: `nav-${n.href}`, group: 'Go to', label: n.name, href: n.href, icon: n.icon
  }))
  const articles: PaletteItem[] = q.length >= 2
    ? suggestions.value.map(a => ({
        key: `article-${a.id}`,
        group: 'Articles',
        label: a.title,
        href: `/articles/${a.id}/edit`,
        icon: 'document-text',
        hint: getStatusLabel(a.status, a.publishedAt)
      }))
    : []
  return [...actions.filter(a => matches(a.label)), ...nav.filter(n => matches(n.label)), ...articles]
})

const groups = computed(() => {
  const result: { name: string, items: { item: PaletteItem, index: number }[] }[] = []
  items.value.forEach((item, index) => {
    const group = result.find(g => g.name === item.group)
    if (group) group.items.push({ item, index })
    else result.push({ name: item.group, items: [{ item, index }] })
  })
  return result
})

watch(query, (value) => {
  activeIndex.value = 0
  update(value)
})
watch(items, () => {
  if (activeIndex.value >= items.value.length) activeIndex.value = 0
})

watch(isOpen, (value) => {
  if (value) {
    query.value = ''
    activeIndex.value = 0
    nextTick(() => inputRef.value?.focus())
  } else {
    clear()
  }
})

function optionId(index: number) {
  return `${listId}-${index}`
}

function choose(item: PaletteItem | undefined) {
  if (!item) return
  close()
  router.push(item.href)
}

function onKeydown(event: KeyboardEvent) {
  const count = items.value.length
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (count) activeIndex.value = (activeIndex.value + 1) % count
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (count) activeIndex.value = (activeIndex.value - 1 + count) % count
  } else if (event.key === 'Enter') {
    event.preventDefault()
    choose(items.value[activeIndex.value])
  } else if (event.key === 'Escape') {
    event.preventDefault()
    close()
  }
}

watch(activeIndex, (index) => {
  nextTick(() => document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' }))
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="ease-out duration-150"
      enter-from-class="opacity-0"
      leave-active-class="ease-in duration-100"
      leave-to-class="opacity-0"
    >
      <div v-if="isOpen" class="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
        <div class="fixed inset-0 bg-gray-500/75 dark:bg-gray-950/80" @click="close" />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          class="relative w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-black/5 dark:bg-gray-800 dark:ring-white/10"
        >
          <div class="flex items-center gap-3 border-b border-gray-200 px-4 dark:border-gray-700">
            <UiIcon name="magnifying-glass" class="h-5 w-5 text-gray-400" />
            <input
              ref="inputRef"
              v-model="query"
              type="text"
              role="combobox"
              aria-expanded="true"
              :aria-controls="listId"
              :aria-activedescendant="items.length ? optionId(activeIndex) : undefined"
              placeholder="Go to a section, or search articles…"
              class="h-12 w-full border-0 bg-transparent text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-0 dark:text-gray-100"
              @keydown="onKeydown"
            />
            <kbd class="hidden rounded border border-gray-300 px-1.5 py-0.5 text-[10px] font-medium text-gray-500 dark:border-gray-600 dark:text-gray-400 sm:inline">Esc</kbd>
          </div>

          <ul :id="listId" role="listbox" class="max-h-80 overflow-y-auto py-2">
            <li v-if="items.length === 0" class="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
              Nothing matches “{{ query }}”.
            </li>
            <template v-for="group in groups" :key="group.name">
              <li class="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400" role="presentation">
                {{ group.name }}
              </li>
              <li
                v-for="{ item, index } in group.items"
                :id="optionId(index)"
                :key="item.key"
                role="option"
                :aria-selected="index === activeIndex"
                class="mx-2 flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm"
                :class="index === activeIndex
                  ? 'bg-primary-50 text-primary-900 dark:bg-primary-900/40 dark:text-primary-100'
                  : 'text-gray-700 dark:text-gray-300'"
                @mousemove="activeIndex = index"
                @click="choose(item)"
              >
                <UiIcon :name="item.icon" class="h-4 w-4 flex-shrink-0 opacity-70" />
                <span class="flex-1 truncate">{{ item.label }}</span>
                <span v-if="item.hint" class="text-xs text-gray-500 dark:text-gray-400">{{ item.hint }}</span>
              </li>
            </template>
          </ul>

          <div class="flex items-center gap-4 border-t border-gray-200 px-4 py-2 text-[11px] text-gray-500 dark:border-gray-700 dark:text-gray-400">
            <span><kbd class="font-sans">↑↓</kbd> to move</span>
            <span><kbd class="font-sans">Enter</kbd> to open</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
