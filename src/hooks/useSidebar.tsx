"use client"

import { useEffect, useState } from "react"
import { useMobile } from "./useMobile"

const COLLAPSED_KEY = "bethaspend:sidebar-collapsed"

export function useSidebar() {
  const isMobile = useMobile()
  const [isOpen, setIsOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)

  useEffect(() => { try { setIsCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1") } catch { /* Sin almacenamiento: empieza expandido. */ } }, [])

  // Desktop visibility is controlled by CSS; state only tracks the mobile drawer.
  const toggle = () => setIsOpen(previous => !previous)
  const close = () => setIsOpen(false)
  const open = () => setIsOpen(true)
  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed)
    try { localStorage.setItem(COLLAPSED_KEY, isCollapsed ? "0" : "1") } catch { /* Solo vale para esta visita. */ }
  }

  return {
    isOpen,
    toggle,
    close,
    open,
    isMobile,
    isCollapsed,
    toggleCollapse,
  }
}
