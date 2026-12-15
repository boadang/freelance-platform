import type { NavigateFunction } from 'react-router-dom'

export function scrollToSection(
  sectionId: string,
  navigate?: NavigateFunction,
  targetPath = '/dashboardguest'
) {
  const tryScroll = () => {
    const el = document.getElementById(sectionId)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return true
    }
    return false
  }

  if (tryScroll()) return

  if (navigate) {
    navigate(targetPath)
    window.setTimeout(() => {
      tryScroll()
    }, 150)
  }
}