<script setup lang="ts">
// A collapsible card in the editor sidebar. `summary` shows the current value while collapsed.
withDefaults(defineProps<{
  title: string
  summary?: string
  open?: boolean
}>(), {
  summary: '',
  open: true
})
</script>

<template>
  <details
    :open="open"
    class="group bg-white dark:bg-gray-800 shadow dark:shadow-gray-900/30 rounded-lg"
  >
    <summary class="flex cursor-pointer select-none items-center justify-between gap-2 px-4 py-3 list-none [&::-webkit-details-marker]:hidden">
      <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{ title }}</span>
      <span class="flex min-w-0 items-center gap-2">
        <span v-if="summary" class="truncate text-xs text-gray-500 dark:text-gray-400 group-open:hidden">{{ summary }}</span>
        <UiIcon name="chevron-down" class="h-4 w-4 flex-shrink-0 text-gray-400 transition-transform group-open:rotate-180" />
      </span>
    </summary>
    <div class="space-y-4 border-t border-gray-100 dark:border-gray-700 px-4 pb-4 pt-3">
      <slot />
    </div>
  </details>
</template>
