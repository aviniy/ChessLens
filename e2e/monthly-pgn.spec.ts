import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const playerGames = 'https://api.chess.com/pub/player/hikaru/games'
const corsHeaders = { 'access-control-allow-origin': '*' }

const monthlyPgn = `[Event "Monthly opening game"]
[White "Opening White"]
[Black "Opening Black"]
[UTCDate "2024.05.01"]
[Result "1/2-1/2"]

1. e4 e5 2. Nf3 Nc6 1/2-1/2

[Event "Broken monthly entry"]
[White "Broken White"]
[Black "Broken Black"]
[UTCDate "2024.05.03"]
[Result "1-0"]

1. e9 1-0

[Event "Monthly mate review"]
[White "Mate White"]
[Black "Mate Black"]
[WhiteElo "1603"]
[BlackElo "1714"]
[UTCDate "2024.05.08"]
[Result "0-1"]

1. f3 e5 2. g4 Qh4# 0-1`

async function openArchive(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Import game' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Chess.com', exact: true }).click()
  await dialog.getByLabel('Chess.com username').fill('hikaru')
  return dialog
}

test('opens monthly PGN games and reviews a selected game when the archive request is blocked', async ({ page }) => {
  const monthUrl = `${playerGames}/2024/05`
  let archiveRequests = 0
  await page.route(monthUrl, async (route) => {
    archiveRequests++
    await route.fulfill({ status: 403, headers: corsHeaders, body: 'Forbidden' })
  })

  const dialog = await openArchive(page)
  await dialog.getByLabel('Archive month (optional)').fill('2024-05')
  const download = dialog.locator(`a[href="${monthUrl}/pgn"]`)
  await expect(download).toBeVisible()
  await expect(download).toHaveAttribute('target', '_blank')
  expect(archiveRequests).toBe(0)

  await dialog.getByRole('button', { name: 'Find games' }).click()
  await expect(dialog.getByRole('alert')).toContainText('403')
  expect(archiveRequests).toBe(1)
  await expect(download).toBeVisible()

  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'hikaru-2024-05.pgn',
    mimeType: 'application/x-chess-pgn',
    buffer: Buffer.from(monthlyPgn),
  })
  const entries = dialog.locator('.cl-library li')
  await expect(entries).toHaveCount(3)
  await entries.getByRole('button', { name: /Broken White.*Broken Black/ }).click()
  await expect(dialog.getByRole('alert').filter({ hasText: /PGN could not be read/i })).toBeVisible()
  await expect(dialog).toBeVisible()

  await dialog.locator('input[type="search"]').fill('mate white')
  await expect(entries).toHaveCount(1)
  await entries.getByRole('button', { name: /Mate White.*Mate Black/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Monthly mate review' })).toBeVisible()
  await expect(page.locator('.cl-player[data-side="w"] strong')).toHaveText('Mate White')
  await expect(page.locator('.cl-player[data-side="b"] strong')).toHaveText('Mate Black')
  await expect(page.getByText('1603', { exact: true })).toBeVisible()
  await expect(page.getByText('1714', { exact: true })).toBeVisible()

  await page.getByRole('combobox', { name: 'Depth', exact: true }).selectOption('8')
  const wasm = page.waitForResponse((response) => response.url().endsWith('/stockfish.wasm'))
  await page.getByRole('button', { name: 'Review game' }).click()
  expect((await wasm).ok()).toBe(true)
  await expect(page.getByRole('status').filter({ hasText: 'Complete' })).toBeVisible()
  await page.keyboard.press('End')
  await expect(page.locator('.cl-eval-number')).toHaveText('#')

  await page.getByRole('button', { name: 'Recent games' }).click()
  await expect(dialog.locator('.cl-library li')).toHaveCount(1)
  await expect(dialog.locator('.cl-library')).toContainText('Mate White')
  await dialog.getByRole('button', { name: 'PGN', exact: true }).click()
  await expect(entries).toHaveCount(3)
  await dialog.getByRole('button', { name: 'Clear list' }).click()
  await expect(dialog.getByLabel('PGN notation')).toBeVisible()
})

test('links the resolved latest monthly PGN when only the archive list succeeds', async ({ page }) => {
  const resolvedMonthUrl = `${playerGames}/2025/12`
  await page.route(`${playerGames}/archives`, async (route) => {
    await route.fulfill({
      headers: corsHeaders,
      json: { archives: [`${playerGames}/2024/05`, resolvedMonthUrl] },
    })
  })
  await page.route(resolvedMonthUrl, async (route) => {
    await route.fulfill({ status: 403, headers: corsHeaders, body: 'Forbidden' })
  })

  const dialog = await openArchive(page)
  await expect(dialog.getByLabel('Archive month (optional)')).toHaveValue('')
  const download = dialog.locator(`a[href="${resolvedMonthUrl}/pgn"]`)
  await expect(download).toHaveCount(0)
  const latestRequest = page.waitForRequest(resolvedMonthUrl)
  await dialog.getByRole('button', { name: 'Find games' }).click()
  expect((await latestRequest).method()).toBe('GET')
  await expect(dialog.getByRole('alert')).toContainText('403')
  await expect(download).toBeVisible()
  await expect(download).toHaveAttribute('target', '_blank')
  await dialog.getByLabel('Chess.com username').fill('Other_Player')
  await expect(download).toHaveCount(0)
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await dialog.getByLabel('Archive month (optional)').fill('2023-08')
  await expect(dialog.getByRole('link')).toHaveAttribute('href', 'https://api.chess.com/pub/player/other_player/games/2023/08/pgn')
})

test('monthly PGN works on a small Korean screen when even the archive list is unreachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.addInitScript(() => localStorage.setItem('chesslens.language', 'ko'))
  await page.route(`${playerGames}/archives`, (route) => route.abort('failed'))
  await page.goto('./')
  await page.getByRole('button', { name: '경기 가져오기' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Chess.com', exact: true }).click()
  await dialog.getByLabel('Chess.com 사용자 이름').fill('Hikaru')
  await dialog.getByRole('button', { name: '경기 검색' }).click()
  await expect(dialog.getByRole('alert')).toContainText('PGN')
  await expect(dialog.getByRole('link')).toHaveCount(0)
  await dialog.getByLabel('경기 월 (선택)').fill('2024-05')
  await expect(dialog.getByRole('link')).toHaveAttribute('href', playerGames + '/2024/05/pgn')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await dialog.getByLabel('PGN 파일 선택').setInputFiles({
    name: 'long-file-name-'.repeat(5) + '.pgn', mimeType: 'application/x-chess-pgn',
    buffer: Buffer.from((monthlyPgn + '\n\n').repeat(18)),
  })
  await expect(dialog.getByRole('status')).toContainText('54 / 54')
  await dialog.getByRole('button', { name: '경기 더 보기' }).click()
  await expect(dialog.locator('.cl-library li')).toHaveCount(54)
  await dialog.getByRole('searchbox').fill('2024-05-08')
  await expect(dialog.locator('.cl-library li')).toHaveCount(18)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)

  await dialog.getByLabel('PGN 파일 선택').setInputFiles({
    name: 'variants.pgn', mimeType: 'application/x-chess-pgn',
    buffer: Buffer.from('[Variant "Crazyhouse"]\n' + monthlyPgn),
  })
  await expect(dialog.getByRole('button', { name: /Crazyhouse.*지원하지 않는 변형 체스/ })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: /Mate White/ })).toBeEnabled()
})
