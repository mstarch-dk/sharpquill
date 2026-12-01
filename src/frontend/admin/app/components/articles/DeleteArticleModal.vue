<script setup lang="ts">
import type { ArticleAdminDto } from '~/types/article'

interface Props {
  open: boolean
  article: ArticleAdminDto | null
  loading?: boolean
  /** Shown inside the dialog when the delete failed, so it stays open with the reason. */
  error?: string
}

defineProps<Props>()

defineEmits<{
  close: []
  confirm: []
}>()
</script>

<template>
  <UiModal :open="open" title="Delete Article" @close="$emit('close')">
    <div class="sm:flex sm:items-start">
      <div class="mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 sm:mx-0 sm:h-10 sm:w-10">
        <UiIcon name="warning" class="h-6 w-6 text-red-600 dark:text-red-400" />
      </div>
      <div class="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left">
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Are you sure you want to delete "<strong>{{ article?.title }}</strong>"? This action cannot be undone.
        </p>
        <p v-if="error" role="alert" class="mt-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md px-3 py-2">
          {{ error }}
        </p>
      </div>
    </div>

    <template #footer>
      <UiButton variant="secondary" @click="$emit('close')">
        Cancel
      </UiButton>
      <UiButton variant="danger" :loading="loading" @click="$emit('confirm')">
        Delete
      </UiButton>
    </template>
  </UiModal>
</template>
