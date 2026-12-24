import type { PositionAnalysis, PositionAnalysisCache } from '../engine/types'
import type { Game } from '../game/game'

export interface RecentGame {
  id: string
  game: Game
  opened: number
}

const recentLimit = 24
const cacheLimit = 4096
let connection: Promise<IDBDatabase> | undefined

function database(): Promise<IDBDatabase> {
  if (connection) return connection
  connection = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('chesslens', 1)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('IndexedDB is blocked.'))
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('games', { keyPath: 'id' }).createIndex('opened', 'opened')
      db.createObjectStore('positions').createIndex('saved', 'saved')
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => { db.close(); connection = undefined }
      resolve(db)
    }
  }).catch((error: unknown) => {
    connection = undefined
    throw error
  })
  return connection
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function completed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
  })
}

function discardOldest(store: IDBObjectStore, index: string, count: number) {
  if (count <= 0) return
  const request = store.index(index).openCursor()
  request.onsuccess = () => {
    const cursor = request.result
    if (!cursor) return
    cursor.delete()
    if (--count > 0) cursor.continue()
  }
}

export async function loadRecent(): Promise<RecentGame[]> {
  const db = await database()
  const store = db.transaction('games').objectStore('games')
  const games: RecentGame[] = await result(store.getAll())
  return games.sort((a, b) => b.opened - a.opened).slice(0, recentLimit)
}

export async function rememberGame(game: Game): Promise<RecentGame[]> {
  const entry = (await loadRecent()).find((item) => item.game.kind === game.kind && item.game.text === game.text)
  const db = await database()
  const transaction = db.transaction('games', 'readwrite')
  const done = completed(transaction)
  const store = transaction.objectStore('games')
  store.put({ id: entry?.id ?? crypto.randomUUID(), game, opened: Date.now() } satisfies RecentGame)
  const count = store.count()
  count.onsuccess = () => discardOldest(store, 'opened', count.result - recentLimit)
  await done
  return loadRecent()
}

export const analysisCache: PositionAnalysisCache = {
  async get(key) {
    const db = await database()
    const entry: { analysis: PositionAnalysis } | undefined = await result(db.transaction('positions').objectStore('positions').get(key))
    return entry?.analysis
  },
  async put(key, analysis) {
    const db = await database()
    const transaction = db.transaction('positions', 'readwrite')
    const done = completed(transaction)
    const store = transaction.objectStore('positions')
    store.put({ analysis, saved: Date.now() }, key)
    const count = store.count()
    count.onsuccess = () => discardOldest(store, 'saved', count.result - cacheLimit)
    await done
  },
}
