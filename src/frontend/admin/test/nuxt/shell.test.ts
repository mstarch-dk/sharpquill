import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { signIn, type FetchMock } from './helpers'

let fetchMock: FetchMock

beforeEach(() => {
  vi.resetModules()
  fetchMock = vi.fn()
  vi.stubGlobal('$fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useCommandPalette', () => {
  it('opens, closes and toggles one shared palette', async () => {
    const { useCommandPalette } = await import('~/composables/useCommandPalette')
    const a = useCommandPalette()
    const b = useCommandPalette()

    a.open()
    expect(b.isOpen.value).toBe(true)
    b.toggle()
    expect(a.isOpen.value).toBe(false)
    a.toggle()
    a.close()
    expect(a.isOpen.value).toBe(false)
  })
})

describe('useSiteSettings', () => {
  it('loads the public settings once and trims the trailing slash of the site URL', async () => {
    fetchMock.mockResolvedValue({ data: { siteUrl: 'https://example.com/', siteName: 'Example' } })
    const { useSiteSettings } = await import('~/composables/useSiteSettings')

    const first = useSiteSettings()
    useSiteSettings()
    await vi.waitFor(() => expect(first.siteUrl.value).toBe('https://example.com'))

    expect(first.siteName.value).toBe('Example')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/api\/v1\/settings$/)
  })

  it('stays empty when the settings cannot be loaded, and retries on the next use', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ data: { siteUrl: 'https://x.dk' } })
    const { useSiteSettings } = await import('~/composables/useSiteSettings')

    const first = useSiteSettings()
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    await new Promise(r => setTimeout(r))
    expect(first.siteUrl.value).toBe('')

    useSiteSettings()
    await vi.waitFor(() => expect(first.siteUrl.value).toBe('https://x.dk'))
  })
})

describe('useAdminSections', () => {
  it('lists Users only for admins and always ends with Settings', async () => {
    await signIn(fetchMock)
    const { useAdminSections } = await import('~/composables/useAdminSections')
    const nav = useAdminSections()
    expect(nav.value.map(i => i.name)).toContain('Users')
    expect(nav.value.at(-1)!.href).toBe('/settings')

    // An author without the admin role
    const user = useState<{ role: string } | null>('auth_user')
    user.value = { ...user.value!, role: 'author' }
    expect(nav.value.map(i => i.name)).not.toContain('Users')
    expect(nav.value.at(-1)!.href).toBe('/settings')
  })
})
