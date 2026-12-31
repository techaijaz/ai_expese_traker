// What the avatar menu says and where each entry goes
export function menuHeader(user) {
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ')
  return { name: name || user?.email || 'Account', email: user?.email || '' }
}

export const menuItems = () => [
  { key: 'settings', label: 'Account settings', icon: 'User', page: 'settings' },
  { key: 'appearance', label: 'Theme and colour', icon: 'Palette', page: 'settings', focus: 'appearance' },
  { key: 'logout', label: 'Log out', icon: 'LogOut', danger: true }
]
