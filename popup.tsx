import { useEffect, useState } from "react"
import { getRecentScreenshots, saveScreenshot, createThumbnail } from "./lib/storage"
import { generateId } from "./lib/utils"
import type { Screenshot } from "./lib/types"

interface CaptureResult {
  success: boolean
  dataUrl?: string
  url?: string
  title?: string
  width?: number
  height?: number
  error?: string
}

interface CaptureProgress {
  current: number
  total: number
}

function IndexPopup() {
  const [capturing, setCapturing] = useState(false)
  const [captureMode, setCaptureMode] = useState<"visible" | "full">("visible")
  const [progress, setProgress] = useState<CaptureProgress | null>(null)
  const [recentScreenshots, setRecentScreenshots] = useState<Screenshot[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadRecentScreenshots()

    // Listen for progress updates
    const handleMessage = (message: any) => {
      if (message.type === "CAPTURE_PROGRESS") {
        setProgress({ current: message.current, total: message.total })
      }
    }

    chrome.runtime.onMessage.addListener(handleMessage)
    return () => chrome.runtime.onMessage.removeListener(handleMessage)
  }, [])

  async function loadRecentScreenshots() {
    try {
      const screenshots = await getRecentScreenshots(4)
      setRecentScreenshots(screenshots)
    } catch (err) {
      console.error("Failed to load screenshots:", err)
    }
  }

  async function handleCapture(mode: "visible" | "full") {
    setCapturing(true)
    setCaptureMode(mode)
    setProgress(null)
    setError(null)

    try {
      const response: CaptureResult = await chrome.runtime.sendMessage({
        type: mode === "full" ? "CAPTURE_FULL_PAGE" : "CAPTURE_VISIBLE"
      })

      if (response.success && response.dataUrl) {
        const imageResponse = await fetch(response.dataUrl)
        const imageBlob = await imageResponse.blob()

        let width = response.width
        let height = response.height

        if (!width || !height) {
          const img = new Image()
          img.src = response.dataUrl
          await new Promise((resolve) => {
            img.onload = resolve
          })
          width = img.width
          height = img.height
        }

        const thumbnailBlob = await createThumbnail(imageBlob, 300)

        const screenshot: Screenshot = {
          id: generateId(),
          url: response.url || "",
          title: response.title || "Untitled",
          timestamp: Date.now(),
          imageBlob,
          thumbnailBlob,
          width: width!,
          height: height!,
          format: "png"
        }

        await saveScreenshot(screenshot)
        await loadRecentScreenshots()
      } else {
        setError(response.error || "Capture failed")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Capture failed")
    } finally {
      setCapturing(false)
      setProgress(null)
    }
  }

  function openDashboard() {
    chrome.runtime.sendMessage({ type: "OPEN_DASHBOARD" })
    window.close()
  }

  function getThumbnailUrl(screenshot: Screenshot): string {
    return URL.createObjectURL(screenshot.thumbnailBlob)
  }

  return (
    <div style={{ padding: 16, minWidth: 320, fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ color: "#6366f1", margin: 0, fontSize: 20, flex: 1 }}>
          FullPage Pro
        </h1>
        <button
          onClick={openDashboard}
          style={{
            background: "none",
            border: "none",
            color: "#6366f1",
            cursor: "pointer",
            fontSize: 14
          }}>
          Dashboard →
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          onClick={() => handleCapture("visible")}
          disabled={capturing}
          style={{
            flex: 1,
            padding: "12px 16px",
            backgroundColor: capturing ? "#a5b4fc" : "#6366f1",
            color: "white",
            border: "none",
            borderRadius: 8,
            cursor: capturing ? "wait" : "pointer",
            fontSize: 14,
            fontWeight: 600
          }}>
          {capturing && captureMode === "visible" ? "..." : "📷 Visible"}
        </button>
        <button
          onClick={() => handleCapture("full")}
          disabled={capturing}
          style={{
            flex: 1,
            padding: "12px 16px",
            backgroundColor: capturing ? "#a5b4fc" : "#10b981",
            color: "white",
            border: "none",
            borderRadius: 8,
            cursor: capturing ? "wait" : "pointer",
            fontSize: 14,
            fontWeight: 600
          }}>
          {capturing && captureMode === "full" ? "..." : "📄 Full Page"}
        </button>
      </div>

      {capturing && progress && (
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
              color: "#6b7280",
              marginBottom: 4
            }}>
            <span>Capturing...</span>
            <span>
              {progress.current} / {progress.total}
            </span>
          </div>
          <div
            style={{
              height: 6,
              backgroundColor: "#e5e7eb",
              borderRadius: 3,
              overflow: "hidden"
            }}>
            <div
              style={{
                width: `${(progress.current / progress.total) * 100}%`,
                height: "100%",
                backgroundColor: "#10b981",
                transition: "width 0.2s ease"
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: 12,
            backgroundColor: "#fef2f2",
            color: "#dc2626",
            borderRadius: 8,
            marginBottom: 16,
            fontSize: 14
          }}>
          {error}
        </div>
      )}

      {recentScreenshots.length > 0 && (
        <div>
          <h3 style={{ fontSize: 14, color: "#6b7280", marginBottom: 8 }}>
            Recent Screenshots
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8
            }}>
            {recentScreenshots.map((screenshot) => (
              <div
                key={screenshot.id}
                style={{
                  borderRadius: 8,
                  overflow: "hidden",
                  border: "1px solid #e5e7eb",
                  cursor: "pointer"
                }}
                onClick={openDashboard}>
                <img
                  src={getThumbnailUrl(screenshot)}
                  alt={screenshot.title}
                  style={{
                    width: "100%",
                    height: 80,
                    objectFit: "cover"
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {recentScreenshots.length === 0 && !error && (
        <p style={{ color: "#9ca3af", fontSize: 14, textAlign: "center" }}>
          No screenshots yet. Click the button above to capture one!
        </p>
      )}
    </div>
  )
}

export default IndexPopup
