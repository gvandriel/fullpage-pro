import {
  calculateScrollPositions,
  stitchScreenshots,
  blobToDataUrl,
  type ScreenshotSegment
} from "./lib/capture"

export interface CaptureResult {
  success: boolean
  dataUrl?: string
  url?: string
  title?: string
  width?: number
  height?: number
  error?: string
}

export interface ProgressUpdate {
  type: "CAPTURE_PROGRESS"
  current: number
  total: number
}

const CAPTURE_DELAY = 600
const SCROLL_OVERLAP = 200

async function captureVisibleTab(): Promise<CaptureResult> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) {
      return { success: false, error: "No active tab found" }
    }

    const dataUrl = await chrome.tabs.captureVisibleTab(undefined, {
      format: "png"
    })

    return {
      success: true,
      dataUrl,
      url: tab.url || "",
      title: tab.title || "Untitled"
    }
  } catch (error) {
    console.error("Capture error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error"
    }
  }
}

async function ensureContentScript(tabId: number): Promise<boolean> {
  try {
    // Try to ping the content script
    const response = await chrome.tabs.sendMessage(tabId, { type: "GET_DIMENSIONS" })
    return !!response
  } catch {
    // Content script not loaded - user needs to refresh the page
    return false
  }
}

async function captureFullPage(
  sendProgress: (current: number, total: number) => void
): Promise<CaptureResult> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) {
      return { success: false, error: "No active tab found" }
    }

    const tabId = tab.id

    // Check if we can capture this page
    if (tab.url?.startsWith("chrome://") || tab.url?.startsWith("chrome-extension://")) {
      return { success: false, error: "Cannot capture browser pages. Try a regular website." }
    }

    // Ensure content script is loaded
    const scriptReady = await ensureContentScript(tabId)
    if (!scriptReady) {
      return { success: false, error: "Could not load content script. Try refreshing the page." }
    }

    // Get page dimensions from content script
    let dimensions
    try {
      dimensions = await chrome.tabs.sendMessage(tabId, {
        type: "GET_DIMENSIONS"
      })
    } catch (err) {
      return { success: false, error: "Could not communicate with page. Try refreshing." }
    }

    if (!dimensions) {
      return { success: false, error: "Could not get page dimensions" }
    }

    const { fullWidth, fullHeight, viewportWidth, viewportHeight, devicePixelRatio } =
      dimensions

    // Calculate scroll positions
    const positions = calculateScrollPositions(
      fullWidth,
      fullHeight,
      viewportWidth,
      viewportHeight,
      SCROLL_OVERLAP
    )

    sendProgress(0, positions.length)

    // Store original scroll position
    const originalScroll = await chrome.tabs.sendMessage(tabId, {
      type: "GET_SCROLL_POSITION"
    })

    // Prepare page for capture: convert fixed/sticky elements to absolute
    await chrome.tabs.sendMessage(tabId, { type: "PREPARE_CAPTURE" })

    const segments: ScreenshotSegment[] = []

    try {
    // Capture each segment
    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i]

      // Scroll to position
      const actualPos = await chrome.tabs.sendMessage(tabId, {
        type: "SCROLL_TO",
        x: pos.x,
        y: pos.y
      })

      // Wait for render
      await new Promise((resolve) => setTimeout(resolve, CAPTURE_DELAY))

      // Capture visible area
      const dataUrl = await chrome.tabs.captureVisibleTab(undefined, {
        format: "png"
      })

      segments.push({
        dataUrl,
        x: actualPos.x,
        y: actualPos.y,
        width: viewportWidth,
        height: viewportHeight
      })

      sendProgress(i + 1, positions.length)
    }

    // Stitch screenshots together
    const stitchedBlob = await stitchScreenshots(
      segments,
      fullWidth,
      fullHeight,
      devicePixelRatio
    )

    const finalDataUrl = await blobToDataUrl(stitchedBlob)

    return {
      success: true,
      dataUrl: finalDataUrl,
      url: tab.url || "",
      title: tab.title || "Untitled",
      width: Math.ceil(fullWidth * devicePixelRatio),
      height: Math.ceil(fullHeight * devicePixelRatio)
    }
    } finally {
      // Always restore page state
      try {
        await chrome.tabs.sendMessage(tabId, { type: "RESTORE_PAGE" })
        await chrome.tabs.sendMessage(tabId, {
          type: "SCROLL_TO",
          x: originalScroll.x,
          y: originalScroll.y
        })
      } catch {
        // Page might have navigated away, ignore
      }
    }
  } catch (error) {
    console.error("Full page capture error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error"
    }
  }
}

// Store progress callback for current capture
let currentProgressCallback: ((current: number, total: number) => void) | null = null

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CAPTURE_VISIBLE") {
    captureVisibleTab().then(sendResponse)
    return true
  }

  if (message.type === "CAPTURE_FULL_PAGE") {
    const progressCallback = (current: number, total: number) => {
      // Send progress to popup
      chrome.runtime.sendMessage({
        type: "CAPTURE_PROGRESS",
        current,
        total
      }).catch(() => {
        // Popup might be closed, ignore
      })
    }

    captureFullPage(progressCallback).then(sendResponse)
    return true
  }

  if (message.type === "OPEN_DASHBOARD") {
    chrome.tabs.create({
      url: chrome.runtime.getURL("tabs/dashboard.html")
    })
    sendResponse({ success: true })
    return true
  }

  return false
})
