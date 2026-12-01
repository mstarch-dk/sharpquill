<script setup lang="ts">
// Signed-in author with a small menu: who you are, settings, sign out.
const { user, logout } = useAuth()
const router = useRouter()

const isOpen = ref(false)
const isLoggingOut = ref(false)
const root = ref<HTMLElement | null>(null)
const menuId = useId()

const initials = computed(() => {
  const name = user.value?.name || user.value?.email || '?'
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('')
})

async function handleLogout() {
  isLoggingOut.value = true
  await logout()
  router.push('/login')
}

function onDocumentClick(event: MouseEvent) {
  if (isOpen.value && root.value && !root.value.contains(event.target as Node)) isOpen.value = false
}
function onKeydown(event: KeyboardEvent) {
  if (isOpen.value && event.key === 'Escape') isOpen.value = false
}
onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="root" class="relative">
    <button
      type="button"
      class="flex items-center gap-2 rounded-full p-0.5 pr-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-controls="menuId"
      @click="isOpen = !isOpen"
    >
      <img
        v-if="user?.avatarUrl"
        :src="user.avatarUrl"
        alt=""
        class="h-8 w-8 rounded-full object-cover"
      />
      <span v-else class="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-xs font-semibold text-white">
        {{ initials }}
      </span>
      <span class="hidden max-w-[10rem] truncate font-medium md:inline">{{ user?.name || user?.email }}</span>
      <UiIcon name="chevron-down" class="hidden h-4 w-4 text-gray-400 md:inline" />
    </button>

    <Transition
      enter-active-class="transition ease-out duration-100"
      enter-from-class="opacity-0 scale-95"
      leave-active-class="transition ease-in duration-75"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="isOpen"
        :id="menuId"
        role="menu"
        class="absolute right-0 z-20 mt-2 w-56 origin-top-right rounded-lg bg-white py-1 shadow-lg ring-1 ring-black/5 dark:bg-gray-800 dark:ring-white/10"
      >
        <div class="border-b border-gray-100 px-4 py-2 dark:border-gray-700">
          <p class="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{{ user?.name }}</p>
          <p class="truncate text-xs text-gray-500 dark:text-gray-400">{{ user?.email }}</p>
        </div>
        <NuxtLink
          to="/settings"
          role="menuitem"
          class="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
          @click="isOpen = false"
        >
          <UiIcon name="settings" class="h-4 w-4" />
          Settings
        </NuxtLink>
        <button
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700"
          :disabled="isLoggingOut"
          @click="handleLogout"
        >
          <UiIcon name="logout" class="h-4 w-4" />
          {{ isLoggingOut ? 'Signing out…' : 'Sign out' }}
        </button>
      </div>
    </Transition>
  </div>
</template>
