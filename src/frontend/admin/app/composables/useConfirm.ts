export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  /** Red confirm button, for destructive or hard-to-undo actions. */
  danger?: boolean
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void
}

// One dialog for the whole admin; <UiConfirmDialog> in the default layout renders it.
const pending = ref<PendingConfirm | null>(null)

/**
 * Promise-based replacement for window.confirm: `if (await confirm({...})) ...`.
 * A second request while one is open answers the first with false.
 */
export function useConfirm() {
  function confirm(options: ConfirmOptions): Promise<boolean> {
    pending.value?.resolve(false)
    return new Promise((resolve) => {
      pending.value = { ...options, resolve }
    })
  }

  function answer(value: boolean) {
    const current = pending.value
    pending.value = null
    current?.resolve(value)
  }

  return { pending: readonly(pending), confirm, answer }
}
