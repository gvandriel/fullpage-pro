export interface Screenshot {
  id: string
  url: string
  title: string
  timestamp: number
  imageBlob: Blob
  thumbnailBlob: Blob
  width: number
  height: number
  format: "png" | "jpeg"
}

export interface CaptureRequest {
  type: "CAPTURE_VISIBLE" | "CAPTURE_FULL_PAGE"
  tabId?: number
}

export interface CaptureResponse {
  success: boolean
  screenshotId?: string
  error?: string
}

export interface PageDimensions {
  fullWidth: number
  fullHeight: number
  viewportWidth: number
  viewportHeight: number
}

export interface ScrollPosition {
  x: number
  y: number
}
