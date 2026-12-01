export interface ShortcutSpec {
  key: string
  /** Ctrl on Windows/Linux, Cmd on macOS. */
  mod?: boolean
  shift?: boolean
  alt?: boolean
}

/** Parses "mod+s", "mod+shift+p", "escape" into a spec (case-insensitive). */
export function parseShortcut(shortcut: string): ShortcutSpec {
  const parts = shortcut.toLowerCase().split('+').map(p => p.trim())
  const key = parts.pop() || ''
  return {
    key,
    mod: parts.includes('mod'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt')
  }
}

export function matchesShortcut(event: KeyboardEvent, spec: ShortcutSpec): boolean {
  const mod = event.ctrlKey || event.metaKey
  return event.key.toLowerCase() === spec.key
    && mod === !!spec.mod
    && event.shiftKey === !!spec.shift
    && event.altKey === !!spec.alt
}

/**
 * Runs `handler` on a global keyboard shortcut while the calling component is mounted.
 * The browser default (e.g. "Save page" for mod+s) is prevented. While a modal dialog is open the shortcut is ignored.
 */
export function useKeyboardShortcut(shortcut: string, handler: (event: KeyboardEvent) => void) {
  const spec = parseShortcut(shortcut)

  function onKeydown(event: KeyboardEvent) {
    if (!matchesShortcut(event, spec)) return
    if (document.querySelector('[aria-modal="true"]')) return
    event.preventDefault()
    handler(event)
  }

  onMounted(() => window.addEventListener('keydown', onKeydown))
  onUnmounted(() => window.removeEventListener('keydown', onKeydown))
}
