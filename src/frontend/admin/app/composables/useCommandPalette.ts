// Open state of the ⌘K command palette (rendered once by <LayoutCommandPalette> in the default layout)
const isOpen = ref(false)

export function useCommandPalette() {
  return {
    isOpen: readonly(isOpen),
    open: () => { isOpen.value = true },
    close: () => { isOpen.value = false },
    toggle: () => { isOpen.value = !isOpen.value }
  }
}
