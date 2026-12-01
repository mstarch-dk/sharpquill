export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  kind: ToastKind
  message: string
}

// One shared stack for the whole admin; <UiToaster> in the default layout renders it.
const toasts = ref<Toast[]>([])
let nextId = 1
const timers = new Map<number, ReturnType<typeof setTimeout>>()

/** How long a toast stays: errors linger so they can be read. */
export const TOAST_DURATION = { success: 3000, info: 4000, error: 8000 } satisfies Record<ToastKind, number>

export function useToast() {
  function dismiss(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
    const timer = timers.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.delete(id)
    }
  }

  function show(message: string, kind: ToastKind = 'info'): number {
    const id = nextId++
    toasts.value = [...toasts.value, { id, kind, message }]
    timers.set(id, setTimeout(() => dismiss(id), TOAST_DURATION[kind]))
    return id
  }

  return {
    toasts: readonly(toasts),
    show,
    success: (message: string) => show(message, 'success'),
    error: (message: string) => show(message, 'error'),
    info: (message: string) => show(message, 'info'),
    dismiss
  }
}
