export interface AdminSection {
  name: string
  href: string
  icon: string
}

/** The admin's sections, as the sidebar and the command palette list them (Users only for admins). */
export function useAdminSections() {
  const { isAdmin } = useAuth()

  return computed<AdminSection[]>(() => {
    const items: AdminSection[] = [
      { name: 'Articles', href: '/articles', icon: 'document' },
      { name: 'Series', href: '/series', icon: 'rectangle-stack' },
      { name: 'Pages', href: '/pages', icon: 'page' },
      { name: 'Categories', href: '/categories', icon: 'folder' },
      { name: 'Tags', href: '/tags', icon: 'tag' },
      { name: 'Media', href: '/media', icon: 'photo' },
      { name: 'Navigation', href: '/navigation', icon: 'bars' },
      { name: 'Packages', href: '/packages', icon: 'package' },
      { name: 'Comments', href: '/comments', icon: 'chat' },
      { name: 'Website Users', href: '/website-users', icon: 'website-users' }
    ]
    if (isAdmin.value) {
      items.push({ name: 'Users', href: '/users', icon: 'users' })
    }
    items.push({ name: 'Settings', href: '/settings', icon: 'settings' })
    return items
  })
}
