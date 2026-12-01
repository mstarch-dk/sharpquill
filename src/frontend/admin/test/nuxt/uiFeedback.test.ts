import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { TOAST_DURATION, useToast } from '~/composables/useToast'
import { useConfirm } from '~/composables/useConfirm'
import { matchesShortcut, parseShortcut, useKeyboardShortcut } from '~/composables/useKeyboardShortcut'

afterEach(() => {
  vi.useRealTimers()
  const { toasts, dismiss } = useToast()
  for (const t of [...toasts.value]) dismiss(t.id)
})

describe('useToast', () => {
  it('shows toasts and removes each after its duration', () => {
    vi.useFakeTimers()
    const toast = useToast()

    toast.success('Saved')
    toast.error('Failed')
    expect(toast.toasts.value.map(t => [t.kind, t.message])).toEqual([['success', 'Saved'], ['error', 'Failed']])

    vi.advanceTimersByTime(TOAST_DURATION.success)
    expect(toast.toasts.value.map(t => t.message)).toEqual(['Failed'])

    vi.advanceTimersByTime(TOAST_DURATION.error)
    expect(toast.toasts.value).toEqual([])
  })

  it('dismisses a toast early', () => {
    const toast = useToast()
    const id = toast.info('Hello')
    toast.dismiss(id)
    expect(toast.toasts.value).toEqual([])
  })
})

describe('useConfirm', () => {
  it('resolves with the answer and closes', async () => {
    const { pending, confirm, answer } = useConfirm()

    const result = confirm({ title: 'Sure?', message: 'Really?' })
    expect(pending.value?.title).toBe('Sure?')
    answer(true)

    await expect(result).resolves.toBe(true)
    expect(pending.value).toBeNull()
  })

  it('answers an open request with false when a new one arrives', async () => {
    const { confirm, answer } = useConfirm()

    const first = confirm({ title: 'One', message: '' })
    const second = confirm({ title: 'Two', message: '' })
    answer(true)

    await expect(first).resolves.toBe(false)
    await expect(second).resolves.toBe(true)
  })
})

describe('keyboard shortcuts', () => {
  it('parses and matches mod+key combinations', () => {
    const spec = parseShortcut('Mod+S')
    expect(spec).toEqual({ key: 's', mod: true, shift: false, alt: false })

    expect(matchesShortcut(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }), spec)).toBe(true)
    expect(matchesShortcut(new KeyboardEvent('keydown', { key: 'S', metaKey: true }), spec)).toBe(true)
    expect(matchesShortcut(new KeyboardEvent('keydown', { key: 's' }), spec)).toBe(false)
    expect(matchesShortcut(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, shiftKey: true }), spec)).toBe(false)
  })

  it('runs the handler while mounted, prevents the browser default and pauses while a modal is open', async () => {
    const handler = vi.fn()
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        useKeyboardShortcut('mod+s', handler)
        return () => h('div')
      }
    }))

    const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true })
    window.dispatchEvent(event)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)

    const modal = document.createElement('div')
    modal.setAttribute('aria-modal', 'true')
    document.body.appendChild(modal)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }))
    expect(handler).toHaveBeenCalledTimes(1)
    modal.remove()

    wrapper.unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }))
    expect(handler).toHaveBeenCalledTimes(1)
  })
})
