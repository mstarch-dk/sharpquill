<script setup lang="ts">
// Renders the shared toast stack from useToast(). Mounted once, in the default layout.
const { toasts, dismiss } = useToast()

const styles = {
  success: { icon: 'check-circle', iconClass: 'text-green-500 dark:text-green-400' },
  error: { icon: 'warning', iconClass: 'text-red-500 dark:text-red-400' },
  info: { icon: 'check', iconClass: 'text-primary-500 dark:text-primary-400' }
} as const
</script>

<template>
  <Teleport to="body">
    <div
      aria-live="polite"
      class="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-4 pb-6 sm:items-end sm:pr-6"
    >
      <TransitionGroup
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="translate-y-2 opacity-0"
        leave-active-class="transition duration-150 ease-in"
        leave-to-class="opacity-0"
      >
        <div
          v-for="toast in toasts"
          :key="toast.id"
          :role="toast.kind === 'error' ? 'alert' : 'status'"
          class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg bg-white dark:bg-gray-800 px-4 py-3 shadow-lg ring-1 ring-black/5 dark:ring-white/10"
        >
          <UiIcon :name="styles[toast.kind].icon" class="mt-0.5 h-5 w-5 flex-shrink-0" :class="styles[toast.kind].iconClass" />
          <p class="flex-1 text-sm text-gray-900 dark:text-gray-100">{{ toast.message }}</p>
          <button
            type="button"
            class="rounded p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            aria-label="Dismiss"
            @click="dismiss(toast.id)"
          >
            <UiIcon name="x-mark" class="h-4 w-4" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
