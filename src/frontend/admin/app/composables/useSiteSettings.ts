interface PublicSiteSettings {
  siteName?: string
  siteUrl?: string
}

// Loaded once per session from the public settings endpoint (readable by every author)
const settings = ref<PublicSiteSettings | null>(null)
let loading: Promise<void> | null = null

/** Public site settings the admin shows links with: the site URL ("view on site") and name. */
export function useSiteSettings() {
  const config = useRuntimeConfig()

  if (import.meta.client && !settings.value && !loading) {
    loading = $fetch<{ data: PublicSiteSettings }>(`${config.public.apiBase}/api/v1/settings`)
      .then((r) => { settings.value = r.data })
      .catch(() => { loading = null /* no links without it; retried on the next use */ })
  }

  /** Site URL without a trailing slash, or '' when not configured. */
  const siteUrl = computed(() => (settings.value?.siteUrl || '').replace(/\/+$/, ''))
  const siteName = computed(() => settings.value?.siteName || '')

  return { siteUrl, siteName }
}
