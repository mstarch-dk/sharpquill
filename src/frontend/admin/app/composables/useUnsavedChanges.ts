export function useUnsavedChanges(isDirty: Ref<boolean>) {
  // Browser beforeunload warning
  onMounted(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirty.value) {
        e.preventDefault()
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    onUnmounted(() => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    })
  })

  // Vue Router navigation guard (in-app navigation gets the styled dialog; reload/close keep the browser prompt above)
  const { confirm } = useConfirm()
  onBeforeRouteLeave(async () => {
    if (isDirty.value) {
      return await confirm({
        title: 'Leave without saving?',
        message: 'You have unsaved changes. If you leave now, they are lost.',
        confirmLabel: 'Leave',
        cancelLabel: 'Stay',
        danger: true
      })
    }
  })
}
