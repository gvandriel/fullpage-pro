import type { PlasmoCSConfig } from "plasmo"

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"],
  run_at: "document_idle"
}

export interface PageDimensions {
  fullWidth: number
  fullHeight: number
  viewportWidth: number
  viewportHeight: number
  devicePixelRatio: number
}

function getPageDimensions(): PageDimensions {
  const body = document.body
  const html = document.documentElement

  const fullWidth = Math.max(
    body?.scrollWidth || 0,
    body?.offsetWidth || 0,
    html.clientWidth,
    html.scrollWidth,
    html.offsetWidth
  )

  const fullHeight = Math.max(
    body?.scrollHeight || 0,
    body?.offsetHeight || 0,
    html.clientHeight,
    html.scrollHeight,
    html.offsetHeight
  )

  return {
    fullWidth,
    fullHeight,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio || 1
  }
}

function scrollTo(x: number, y: number): { x: number; y: number } {
  window.scrollTo(x, y)
  return {
    x: window.scrollX,
    y: window.scrollY
  }
}

function getScrollPosition(): { x: number; y: number } {
  return {
    x: window.scrollX,
    y: window.scrollY
  }
}

// Store original styles for fixed/sticky elements
const savedStyles: Map<Element, string> = new Map()

function convertFixedToRelative(): number {
  savedStyles.clear()
  let count = 0

  document.querySelectorAll("*").forEach((el) => {
    const style = getComputedStyle(el)
    if (style.position === "fixed" || style.position === "sticky") {
      const htmlEl = el as HTMLElement

      // Save original inline style
      savedStyles.set(el, htmlEl.style.cssText)

      // Convert to relative - keeps element in document flow
      htmlEl.style.position = "relative"
      htmlEl.style.top = "auto"
      htmlEl.style.bottom = "auto"
      htmlEl.style.left = "auto"
      htmlEl.style.right = "auto"
      htmlEl.style.transform = "none"
      count++
    }
  })

  console.log(`[FullPage Pro] Converted ${count} fixed/sticky elements to relative`)
  return count
}

function restoreFixedElements(): void {
  savedStyles.forEach((originalCss, el) => {
    (el as HTMLElement).style.cssText = originalCss
  })
  console.log(`[FullPage Pro] Restored ${savedStyles.size} fixed/sticky elements`)
  savedStyles.clear()
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_DIMENSIONS") {
    sendResponse(getPageDimensions())
    return true
  }

  if (message.type === "SCROLL_TO") {
    const result = scrollTo(message.x, message.y)
    sendResponse(result)
    return true
  }

  if (message.type === "GET_SCROLL_POSITION") {
    sendResponse(getScrollPosition())
    return true
  }

  if (message.type === "PREPARE_CAPTURE") {
    const count = convertFixedToRelative()
    sendResponse({ success: true, convertedCount: count })
    return true
  }

  if (message.type === "RESTORE_PAGE") {
    restoreFixedElements()
    sendResponse({ success: true })
    return true
  }

  return false
})
