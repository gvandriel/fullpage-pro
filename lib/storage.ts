import { openDB, type IDBPDatabase } from "idb"
import type { Screenshot } from "./types"

const DB_NAME = "fullpage-pro"
const DB_VERSION = 1
const STORE_NAME = "screenshots"

let dbPromise: Promise<IDBPDatabase> | null = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" })
          store.createIndex("timestamp", "timestamp")
          store.createIndex("url", "url")
        }
      }
    })
  }
  return dbPromise
}

export async function saveScreenshot(screenshot: Screenshot): Promise<void> {
  const db = await getDB()
  await db.put(STORE_NAME, screenshot)
}

export async function getScreenshot(id: string): Promise<Screenshot | undefined> {
  const db = await getDB()
  return db.get(STORE_NAME, id)
}

export async function getAllScreenshots(): Promise<Screenshot[]> {
  const db = await getDB()
  const all = await db.getAll(STORE_NAME)
  return all.sort((a, b) => b.timestamp - a.timestamp)
}

export async function getRecentScreenshots(limit: number = 5): Promise<Screenshot[]> {
  const all = await getAllScreenshots()
  return all.slice(0, limit)
}

export async function deleteScreenshot(id: string): Promise<void> {
  const db = await getDB()
  await db.delete(STORE_NAME, id)
}

export async function clearAllScreenshots(): Promise<void> {
  const db = await getDB()
  await db.clear(STORE_NAME)
}

export async function createThumbnail(
  imageBlob: Blob,
  maxWidth: number = 300
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(imageBlob)

    img.onload = () => {
      URL.revokeObjectURL(url)

      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d")
      if (!ctx) {
        reject(new Error("Could not get canvas context"))
        return
      }

      const scale = maxWidth / img.width
      canvas.width = maxWidth
      canvas.height = img.height * scale

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob)
          } else {
            reject(new Error("Could not create thumbnail blob"))
          }
        },
        "image/jpeg",
        0.7
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Could not load image"))
    }

    img.src = url
  })
}
