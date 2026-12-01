<script setup lang="ts">
// Autosave / unsaved-changes indicator for the editor action bar
defineProps<{
  status: 'idle' | 'saving' | 'saved' | 'error'
  dirty: boolean
}>()
</script>

<template>
  <span class="flex items-center gap-1.5 whitespace-nowrap text-xs" aria-live="polite">
    <template v-if="status === 'saving'">
      <UiLoadingSpinner class="h-3.5 w-3.5 text-gray-400" />
      <span class="text-gray-500 dark:text-gray-400">Saving…</span>
    </template>
    <template v-else-if="status === 'saved'">
      <UiIcon name="check" class="h-3.5 w-3.5 text-green-500" />
      <span class="text-green-600 dark:text-green-400">Saved</span>
    </template>
    <template v-else-if="status === 'error'">
      <UiIcon name="warning" class="h-3.5 w-3.5 text-red-500" />
      <span class="text-red-600 dark:text-red-400">Autosave failed</span>
    </template>
    <template v-else-if="dirty">
      <span class="relative flex h-2 w-2">
        <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
        <span class="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
      </span>
      <span class="text-amber-600 dark:text-amber-400">Unsaved changes</span>
    </template>
  </span>
</template>
