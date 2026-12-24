import { expect, test } from '@playwright/test'

const gamePgn = `[Event "Fool's mate"]
[White "Test White"]
[Black "Test Black"]
[Result "0-1"]

1. f3 e5 2. g4 Qh4# 0-1`

test('reviews an uploaded PGN with real WASM on a Pages project path', async ({ page, baseURL }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const openingData = page.waitForResponse((response) => /\/assets\/openings-[^/]+\.tsv$/.test(response.url()))
  await page.goto('./')
  expect((await openingData).ok()).toBe(true)
  expect(await page.evaluate(() => globalThis.crossOriginIsolated)).toBe(false)
  await page.getByRole('button', { name: 'Import game' }).click()
  await page.getByLabel('Choose PGN file').setInputFiles({
    name: 'game.pgn', mimeType: 'application/x-chess-pgn', buffer: Buffer.from(gamePgn),
  })
  await page.getByRole('button', { name: 'Open game' }).click()
  await expect(page.getByRole('heading', { name: "Fool's mate" })).toBeVisible()
  await expect(page.getByText('Test White', { exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Depth', exact: true }).selectOption('8')
  const wasm = page.waitForResponse((response) => response.url().endsWith('/stockfish.wasm'))
  await page.getByRole('button', { name: 'Review game' }).click()
  const response = await wasm
  expect(response.status()).toBe(200)
  expect(response.url()).toBe(new URL('./engine/stockfish-19.0.2/stockfish.wasm', baseURL).href)
  expect(response.headers()['content-type']).toBe('application/wasm')
  await expect(page.getByRole('status').filter({ hasText: 'Complete' })).toBeVisible()
  await page.keyboard.press('End')
  await expect(page.locator('.cl-eval-number')).toHaveText('#')
  await expect(page.locator('.cl-board-badge')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Move coach' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.cl-eval-number')).toHaveText('−M1')
  await page.getByRole('button', { name: 'Statistics' }).click()
  await expect(page.getByRole('heading', { name: 'Move quality' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: 'Brilliant', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '한국어로 전환' }).click()
  await expect(page.getByRole('rowheader', { name: '탁월한 수', exact: true })).toBeVisible()
  const labels = page.locator('.cl-grade-label')
  await expect(labels).toHaveCount(10)
  const misaligned = await labels.evaluateAll((rows) => rows.filter((row) => {
    const badge = row.querySelector('.cl-grade')!.getBoundingClientRect()
    const text = row.querySelector('span:last-child')!.getBoundingClientRect()
    const icon = row.querySelector('svg')!.getBBox()
    return Math.abs(badge.y + badge.height / 2 - text.y - text.height / 2) > 0.5 ||
      Math.abs(icon.x + icon.width / 2 - 10) > 0.75 || Math.abs(icon.y + icon.height / 2 - 10) > 0.75
  }).map((row) => row.textContent))
  expect(misaligned).toEqual([])
  await page.getByRole('button', { name: 'Switch to English' }).click()
  await expect(page.locator('.cl-accuracy-number').first()).toHaveText(/%/)
  await expect(page.getByRole('img', { name: 'Evaluation graph by half-move' })).toBeVisible()
  expect(errors).toEqual([])

  await page.reload()
  await page.getByRole('button', { name: 'Recent games' }).click()
  await page.getByRole('button', { name: /Test White.*Test Black/ }).click()
  await expect(page.getByRole('heading', { name: "Fool's mate" })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Ready to analyze' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Depth', exact: true }).selectOption('8')
  const newWorkers: string[] = []
  page.on('worker', (worker) => newWorkers.push(worker.url()))
  await page.getByRole('button', { name: 'Review game' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Complete' })).toBeVisible()
  expect(newWorkers).toEqual([])
})

test('validates FEN, stops and restarts, and opens a verified variation', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Import game' }).click()
  await page.getByRole('button', { name: 'FEN', exact: true }).click()
  await page.getByLabel('FEN position').fill('invalid fen')
  await page.getByRole('button', { name: 'Open position' }).click()
  await expect(page.getByRole('alert')).toContainText('valid board')
  await page.getByRole('button', { name: 'Starting position' }).click()
  await expect(page.getByRole('heading', { name: 'Analysis board' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Depth', exact: true }).selectOption('18')
  await page.getByRole('combobox', { name: 'Lines', exact: true }).selectOption('5')
  await page.getByRole('button', { name: 'Analyze position' }).click()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Stopped' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Depth', exact: true }).selectOption('8')
  await page.getByRole('combobox', { name: 'Lines', exact: true }).selectOption('3')
  await page.getByRole('button', { name: 'Analyze position' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Complete' })).toBeVisible()
  await expect(page.locator('.cl-lines-card .cl-engine-line')).toHaveCount(3)
  await expect(page.locator('cg-board piece')).toHaveCount(32)
  await page.locator('.cl-lines-card .cl-engine-line').first().click()
  await expect(page.getByRole('button', { name: 'Back to main line' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.cl-ply-count b')).toHaveText('0')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.cl-ply-count b')).toHaveText('1')
  await page.getByRole('button', { name: 'Flip board' }).click()
  await expect(page.locator('.orientation-black')).toBeVisible()
  await page.getByRole('button', { name: '한국어로 전환' }).click()
  await expect(page.getByRole('button', { name: '경기 가져오기' })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 780 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await expect(page.getByRole('group', { name: '체스판' })).toBeVisible()
})

test('imports only completed standard games from the published archive format', async ({ page }) => {
  const format = {
    url: 'https://www.chess.com/game/live/123', rules: 'chess', pgn: gamePgn,
    end_time: 1764547200,
    white: { username: 'archive-white', rating: 1500 },
    black: { username: 'archive-black', rating: 1600 },
  }
  await page.route('https://api.chess.com/pub/player/archive-white/games/archives', async (route) => {
    await route.fulfill({ json: { archives: ['https://api.chess.com/pub/player/archive-white/games/2025/12'] } })
  })
  await page.route('https://api.chess.com/pub/player/archive-white/games/2025/12', async (route) => {
    await route.fulfill({ json: { games: [
      format,
      { ...format, rules: 'chess960', white: { username: 'other-variant' } },
      { ...format, pgn: gamePgn.replace('0-1', '*'), white: { username: 'unfinished' } },
    ] } })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Import game' }).click()
  await page.getByRole('button', { name: 'Chess.com', exact: true }).click()
  await page.getByLabel('Chess.com username').fill('archive-white')
  await page.getByRole('button', { name: 'Find games' }).click()
  await expect(page.locator('.cl-library li')).toHaveCount(1)
  await page.getByRole('button', { name: /archive-white.*archive-black/ }).click()
  await expect(page.getByText('1500', { exact: true })).toBeVisible()
  await expect(page.getByText('1600', { exact: true })).toBeVisible()
})
