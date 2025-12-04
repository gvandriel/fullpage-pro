import { useEffect, useState } from "react"
import { getAllScreenshots, deleteScreenshot } from "../lib/storage"
import type { Screenshot } from "../lib/types"

function Dashboard() {
  const [screenshots, setScreenshots] = useState<Screenshot[]>([])
  const [selectedScreenshot, setSelectedScreenshot] = useState<Screenshot | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadScreenshots()
  }, [])

  async function loadScreenshots() {
    setLoading(true)
    try {
      const all = await getAllScreenshots()
      setScreenshots(all)
    } catch (err) {
      console.error("Failed to load screenshots:", err)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this screenshot?")) return

    try {
      await deleteScreenshot(id)
      setScreenshots((prev) => prev.filter((s) => s.id !== id))
      if (selectedScreenshot?.id === id) {
        setSelectedScreenshot(null)
      }
    } catch (err) {
      console.error("Failed to delete:", err)
    }
  }

  function handleDownload(screenshot: Screenshot) {
    const url = URL.createObjectURL(screenshot.imageBlob)
    const a = document.createElement("a")
    a.href = url
    a.download = `screenshot-${screenshot.timestamp}.${screenshot.format}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function formatDate(timestamp: number): string {
    return new Date(timestamp).toLocaleString()
  }

  function getThumbnailUrl(screenshot: Screenshot): string {
    return URL.createObjectURL(screenshot.thumbnailBlob)
  }

  function getImageUrl(screenshot: Screenshot): string {
    return URL.createObjectURL(screenshot.imageBlob)
  }

  return (
    <div
      style={{
        fontFamily: "system-ui, sans-serif",
        minHeight: "100vh",
        backgroundColor: "#f9fafb"
      }}>
      {/* Header */}
      <header
        style={{
          backgroundColor: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "16px 24px",
          position: "sticky",
          top: 0,
          zIndex: 100
        }}>
        <div
          style={{
            maxWidth: 1200,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between"
          }}>
          <h1 style={{ margin: 0, color: "#6366f1", fontSize: 24 }}>
            FullPage Pro Dashboard
          </h1>
          <span style={{ color: "#6b7280" }}>
            {screenshots.length} screenshot{screenshots.length !== 1 ? "s" : ""}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: 48, color: "#6b7280" }}>
            Loading screenshots...
          </div>
        ) : screenshots.length === 0 ? (
          <div style={{ textAlign: "center", padding: 48, color: "#6b7280" }}>
            <p style={{ fontSize: 18, marginBottom: 8 }}>No screenshots yet</p>
            <p>Click the extension icon and capture your first screenshot!</p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: 20
            }}>
            {screenshots.map((screenshot) => (
              <div
                key={screenshot.id}
                style={{
                  backgroundColor: "white",
                  borderRadius: 12,
                  overflow: "hidden",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                  transition: "transform 0.2s, box-shadow 0.2s",
                  cursor: "pointer"
                }}
                onClick={() => setSelectedScreenshot(screenshot)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-2px)"
                  e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)"
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)"
                  e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.1)"
                }}>
                <img
                  src={getThumbnailUrl(screenshot)}
                  alt={screenshot.title}
                  style={{
                    width: "100%",
                    height: 160,
                    objectFit: "cover"
                  }}
                />
                <div style={{ padding: 12 }}>
                  <h3
                    style={{
                      margin: "0 0 4px 0",
                      fontSize: 14,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis"
                    }}>
                    {screenshot.title}
                  </h3>
                  <p
                    style={{
                      margin: "0 0 8px 0",
                      fontSize: 12,
                      color: "#6b7280",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis"
                    }}>
                    {screenshot.url}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center"
                    }}>
                    <span style={{ fontSize: 11, color: "#9ca3af" }}>
                      {formatDate(screenshot.timestamp)}
                    </span>
                    <span style={{ fontSize: 11, color: "#9ca3af" }}>
                      {screenshot.width}×{screenshot.height}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal */}
      {selectedScreenshot && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.8)",
            zIndex: 200,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24
          }}
          onClick={() => setSelectedScreenshot(null)}>
          <div
            style={{
              backgroundColor: "white",
              borderRadius: 12,
              maxWidth: "90vw",
              maxHeight: "90vh",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column"
            }}
            onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div
              style={{
                padding: 16,
                borderBottom: "1px solid #e5e7eb",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  {selectedScreenshot.title}
                </h2>
                <p style={{ margin: "4px 0 0 0", fontSize: 12, color: "#6b7280" }}>
                  {selectedScreenshot.url}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => handleDownload(selectedScreenshot)}
                  style={{
                    padding: "8px 16px",
                    backgroundColor: "#6366f1",
                    color: "white",
                    border: "none",
                    borderRadius: 6,
                    cursor: "pointer",
                    fontSize: 14
                  }}>
                  Download
                </button>
                <button
                  onClick={() => handleDelete(selectedScreenshot.id)}
                  style={{
                    padding: "8px 16px",
                    backgroundColor: "#ef4444",
                    color: "white",
                    border: "none",
                    borderRadius: 6,
                    cursor: "pointer",
                    fontSize: 14
                  }}>
                  Delete
                </button>
                <button
                  onClick={() => setSelectedScreenshot(null)}
                  style={{
                    padding: "8px 16px",
                    backgroundColor: "#e5e7eb",
                    color: "#374151",
                    border: "none",
                    borderRadius: 6,
                    cursor: "pointer",
                    fontSize: 14
                  }}>
                  Close
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div
              style={{
                flex: 1,
                overflow: "auto",
                padding: 16,
                backgroundColor: "#f3f4f6"
              }}>
              <img
                src={getImageUrl(selectedScreenshot)}
                alt={selectedScreenshot.title}
                style={{
                  maxWidth: "100%",
                  height: "auto",
                  borderRadius: 8,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                }}
              />
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: 12,
                borderTop: "1px solid #e5e7eb",
                display: "flex",
                justifyContent: "space-between",
                fontSize: 12,
                color: "#6b7280"
              }}>
              <span>
                {selectedScreenshot.width} × {selectedScreenshot.height} px
              </span>
              <span>{formatDate(selectedScreenshot.timestamp)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Dashboard
