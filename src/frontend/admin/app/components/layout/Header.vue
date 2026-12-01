<script setup lang="ts">
const emit = defineEmits<{
  toggleSidebar: []
}>()

const { isCollapsed, toggle: toggleCollapse } = useSidebarCollapse()
const { open: openPalette } = useCommandPalette()
const { siteUrl } = useSiteSettings()

// Shortcut hint in the platform's own notation
const modKey = ref('Ctrl')
onMounted(() => {
  if (/Mac|iPhone|iPad/.test(navigator.platform)) modKey.value = '⌘'
})
</script>

<template>
  <header class="sticky top-0 z-10 bg-white dark:bg-gray-800 shadow dark:shadow-gray-900/30">
    <div class="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
      <div class="flex items-center gap-2">
        <!-- Mobile menu button -->
        <button
          type="button"
          class="lg:hidden -m-2.5 p-2.5 text-gray-700 dark:text-gray-300"
          @click="emit('toggleSidebar')"
        >
          <span class="sr-only">Open sidebar</span>
          <UiIcon name="bars" class="h-6 w-6" />
        </button>

        <!-- Desktop expand sidebar button (shown when collapsed) -->
        <button
          v-if="isCollapsed"
          type="button"
          class="hidden lg:flex items-center gap-2 -m-2.5 p-2.5 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
          title="Expand sidebar (Ctrl+B)"
          @click="toggleCollapse"
        >
          <UiIcon name="chevron-double-right" class="h-5 w-5" />
        </button>

        <!-- The mark stands in for the sidebar logo while the sidebar is hidden (mobile, or collapsed on desktop) -->
        <NuxtLink to="/" class="ml-2 flex h-7 items-center" :class="isCollapsed ? '' : 'lg:hidden'">
          <BrandMark class="h-7" />
        </NuxtLink>
      </div>

      <div class="flex items-center gap-2 sm:gap-3">
        <!-- Command palette -->
        <button
          type="button"
          class="flex items-center gap-2 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-500 hover:border-gray-400 hover:text-gray-700 dark:border-gray-600 dark:text-gray-400 dark:hover:border-gray-500 dark:hover:text-gray-200"
          :title="`Search and jump (${modKey}+K)`"
          @click="openPalette"
        >
          <UiIcon name="magnifying-glass" class="h-4 w-4" />
          <span class="hidden sm:inline">Search</span>
          <kbd class="hidden rounded border border-gray-300 px-1 text-[10px] font-medium dark:border-gray-600 sm:inline">{{ modKey }} K</kbd>
        </button>

        <!-- Public site -->
        <a
          v-if="siteUrl"
          :href="siteUrl"
          target="_blank"
          rel="noopener"
          class="hidden items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-100 sm:flex"
          title="Open the public website"
        >
          <UiIcon name="external-link" class="h-4 w-4" />
          View site
        </a>

        <LayoutUserMenu />
      </div>
    </div>
  </header>
</template>
