import { expect, test } from '@playwright/test'

test('imports a completed game from the live Chess.com archive on Pages', async ({ page }) => {
  test.skip(!process.env.CHESSLENS_PAGES_URL, 'Run the external API check against a published site.')
  const archiveURL = 'https://api.chess.com/pub/player/hikaru/games/2024/05'
  // A cross-origin challenge can hide the HTTP response from fetch and Playwright.
  const network = await page.context().newCDPSession(page)
  await network.send('Network.enable')
  let archiveRequestId: string | undefined
  let challenged = false
  network.on('Network.requestWillBeSent', ({ requestId, request }) => {
    if (request.url === archiveURL) archiveRequestId = requestId
  })
  network.on('Network.responseReceivedExtraInfo', ({ requestId, statusCode, headers }) => {
    if (requestId !== archiveRequestId) return
    console.log('Chess.com archive HTTP status', statusCode)
    challenged = statusCode === 403 && Object.entries(headers).some(
      ([name, value]) => name.toLowerCase() === 'cf-mitigated' && value === 'challenge',
    )
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Import game' }).click()
  await page.getByRole('button', { name: 'Chess.com', exact: true }).click()
  await page.getByLabel('Chess.com username').fill('hikaru')
  await page.getByLabel('Archive month (optional)').fill('2024-05')
  const pending = page.waitForRequest(archiveURL)
  await page.getByRole('button', { name: 'Find games' }).click()
  const request = await pending
  const archive = await request.response()
  if (challenged) {
    await expect(page.getByRole('alert')).toContainText('You can still import a PGN')
    await expect(page.getByRole('link', { name: /Download PGN/ })).toHaveAttribute('href', archiveURL + '/pgn')
    await expect(page.getByLabel('Choose PGN file')).toBeEnabled()
    const reason = 'Chess.com issued an HTTP 403 browser challenge. PGN fallback shown. Live import unverified on this runner.'
    console.warn(`::warning::${reason}`)
    test.skip(true, reason)
  }
  if (!archive) throw new Error(request.failure()?.errorText ?? 'No archive response')
  expect(archive.status()).toBe(200)
  const games = page.locator('.cl-library li')
  await expect(games.first()).toBeVisible()
  const first = games.first().getByRole('button')
  const name = await first.locator('strong').innerText()
  expect(name.toLowerCase()).toContain('hikaru')
  console.log('Published archive', archive.url(), await games.count(), 'completed games. Opening', name)
  await first.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const [white, black] = name.split('·').map((player) => player.trim())
  await expect(page.locator('.cl-player[data-side="w"] strong')).toHaveText(white)
  await expect(page.locator('.cl-player[data-side="b"] strong')).toHaveText(black)
  await expect(page.getByRole('button', { name: 'Next move' })).toBeEnabled()
  await page.getByRole('button', { name: 'Next move' }).click()
  await expect(page.locator('.cl-ply-count b')).toHaveText('1')
  await page.getByRole('combobox', { name: 'Depth', exact: true }).selectOption('8')
  await page.getByRole('button', { name: 'Analyze position' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Complete' })).toBeVisible()
  await expect(page.locator('.cl-lines-card .cl-engine-line')).toHaveCount(3)
})
