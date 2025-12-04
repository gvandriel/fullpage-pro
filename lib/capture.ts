export interface ScreenshotSegment {
  dataUrl: string
  x: number
  y: number
  width: number
  height: number
}

export interface ScrollPosition {
  x: number
  y: number
}

export function calculateScrollPositions(
  fullWidth: number,
  fullHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  overlap: number = 200
): ScrollPosition[] {
  // Validate inputs
  if (!fullWidth || !fullHeight || !viewportWidth || !viewportHeight) {
    console.error("Invalid dimensions for scroll calculation:", {
      fullWidth, fullHeight, viewportWidth, viewportHeight
    })
    return [{ x: 0, y: 0 }] // Return single position as fallback
  }

  // Ensure overlap isn't larger than viewport
  overlap = Math.min(overlap, Math.floor(viewportHeight / 2), Math.floor(viewportWidth / 2))

  const positions: ScrollPosition[] = []
  const yDelta = Math.max(1, viewportHeight - overlap)
  const xDelta = Math.max(1, viewportWidth - overlap)

  // Limit iterations to prevent infinite loops
  const maxPositions = 1000
  let yPos = 0

  while (yPos < fullHeight && positions.length < maxPositions) {
    let xPos = 0

    while (xPos < fullWidth && positions.length < maxPositions) {
      positions.push({ x: xPos, y: yPos })
      
      if (xPos + viewportWidth >= fullWidth) break
      xPos += xDelta
    }

    if (yPos + viewportHeight >= fullHeight) break
    yPos += yDelta
  }

  // Ensure we capture the bottom-right corner
  const lastY = Math.max(0, fullHeight - viewportHeight)
  const lastX = Math.max(0, fullWidth - viewportWidth)

  const hasBottomRight = positions.some(
    (p) => p.x === lastX && p.y === lastY
  )

  if (!hasBottomRight) {
    positions.push({ x: lastX, y: lastY })
  }

  console.log(`Calculated ${positions.length} scroll positions for ${fullWidth}x${fullHeight} page`)
  return positions
}

// Chrome's max canvas size is around 16384x16384 or 268 million pixels
const MAX_CANVAS_DIMENSION = 16384
const MAX_CANVAS_AREA = 268435456

export async function stitchScreenshots(
  segments: ScreenshotSegment[],
  fullWidth: number,
  fullHeight: number,
  devicePixelRatio: number = 1
): Promise<Blob> {
  // Validate inputs
  if (!fullWidth || !fullHeight || fullWidth <= 0 || fullHeight <= 0) {
    throw new Error(`Invalid dimensions: ${fullWidth}x${fullHeight}`)
  }

  if (!segments || segments.length === 0) {
    throw new Error("No segments to stitch")
  }

  let scaledWidth = Math.ceil(fullWidth * devicePixelRatio)
  let scaledHeight = Math.ceil(fullHeight * devicePixelRatio)

  // Check if we need to scale down due to canvas limits
  const area = scaledWidth * scaledHeight
  let scale = 1

  if (scaledWidth > MAX_CANVAS_DIMENSION || scaledHeight > MAX_CANVAS_DIMENSION || area > MAX_CANVAS_AREA) {
    // Calculate scale factor to fit within limits
    const widthScale = MAX_CANVAS_DIMENSION / scaledWidth
    const heightScale = MAX_CANVAS_DIMENSION / scaledHeight
    const areaScale = Math.sqrt(MAX_CANVAS_AREA / area)
    scale = Math.min(widthScale, heightScale, areaScale, 1)

    scaledWidth = Math.floor(scaledWidth * scale)
    scaledHeight = Math.floor(scaledHeight * scale)

    console.log(`Scaling down canvas from ${fullWidth * devicePixelRatio}x${fullHeight * devicePixelRatio} to ${scaledWidth}x${scaledHeight}`)
  }

  console.log(`Creating canvas: ${scaledWidth}x${scaledHeight}, segments: ${segments.length}`)

  const canvas = new OffscreenCanvas(scaledWidth, scaledHeight)
  const ctx = canvas.getContext("2d")

  if (!ctx) {
    throw new Error("Could not get canvas context")
  }

  // Fill with white background
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, scaledWidth, scaledHeight)

  // Calculate the effective scale for drawing
  const drawScale = scale * devicePixelRatio

  // Load and draw all segments
  for (const segment of segments) {
    const img = await loadImage(segment.dataUrl)

    const destX = Math.round(segment.x * drawScale)
    const destY = Math.round(segment.y * drawScale)
    const destWidth = Math.round(img.width * scale)
    const destHeight = Math.round(img.height * scale)

    ctx.drawImage(img, destX, destY, destWidth, destHeight)
  }

  return canvas.convertToBlob({ type: "image/png" })
}

async function loadImage(dataUrl: string): Promise<ImageBitmap> {
  const response = await fetch(dataUrl)
  const blob = await response.blob()
  return createImageBitmap(blob)
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl)
  return response.blob()
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
