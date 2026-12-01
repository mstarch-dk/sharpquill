<script setup lang="ts">
// Renders the shared confirm dialog from useConfirm(). Mounted once, in the default layout.
const { pending, answer } = useConfirm()
</script>

<template>
  <UiModal :open="!!pending" :title="pending?.title" @close="answer(false)">
    <p class="text-sm text-gray-600 dark:text-gray-300">{{ pending?.message }}</p>
    <template #footer>
      <UiButton variant="secondary" @click="answer(false)">
        {{ pending?.cancelLabel || 'Cancel' }}
      </UiButton>
      <UiButton :variant="pending?.danger ? 'danger' : 'primary'" @click="answer(true)">
        {{ pending?.confirmLabel || 'OK' }}
      </UiButton>
    </template>
  </UiModal>
</template>
