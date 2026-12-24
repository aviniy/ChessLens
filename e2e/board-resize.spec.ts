import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const lastMovePgn = `[Event "Live Chess"]
[White "Hikaru"]
[Black "Rud_Makarian"]
[SetUp "1"]
[FEN "2r5/4q1pk/2rp1p1p/1p2pP2/pPn1PbPP/P1PR1B2/Q4BK1/3R4 b - - 0 49"]
[Result "1/2-1/2"]

49... Qc7 1/2-1/2`

async function checkAlignment(page: Page) {
  const ground = page.locator('cg-board')
  await expect(ground.locator('piece')).toHaveCount(26)
  await expect(ground.locator('square.last-move:visible')).toHaveCount(2)
  await expect(ground.locator('piece.anim, piece.dragging, piece.fading')).toHaveCount(0)
  await expect.poll(() => ground.evaluate((board) => {
    const rect = board.getBoundingClientRect()
    const size = rect.width / 8
    const flipped = !!board.closest('.orientation-black')
    const errors: string[] = []
    function check(node: Element, key: string) {
      const col = key.charCodeAt(0) - 97
      const row = 8 - Number(key[1])
      const box = node.getBoundingClientRect()
      const x = box.left + box.width / 2 - rect.left
      const y = box.top + box.height / 2 - rect.top
      if (Math.abs(x - ((flipped ? 7 - col : col) + 0.5) * size) > 1 ||
          Math.abs(y - ((flipped ? 7 - row : row) + 0.5) * size) > 1) {
        errors.push(node.className + ' ' + key)
      }
    }
    for (const node of board.querySelectorAll<HTMLElement & { cgKey: string }>('piece, square.last-move')) {
      if (node.getClientRects().length) check(node, node.cgKey)
    }
    check(document.querySelector('.cl-board-badge-anchor')!, 'c7')
    const arrow = document.querySelector<SVGLineElement>('.cg-shapes line')!
    const start = new DOMPoint(arrow.x1.baseVal.value, arrow.y1.baseVal.value).matrixTransform(arrow.getScreenCTM()!)
    if (!Array.from(board.querySelectorAll('piece.white')).some((node) => {
      const box = node.getBoundingClientRect()
      return Math.abs(box.x + box.width / 2 - start.x) < 1 && Math.abs(box.y + box.height / 2 - start.y) < 1
    })) errors.push('arrow')
    return errors
  }), { timeout: 3000 }).toEqual([])
}

test('board alignment follows the rendered squares through resizes and flips', async ({ page }) => {
  await page.setViewportSize({ width: 395, height: 880 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Import game' }).click()
  await page.getByLabel('PGN notation').fill(lastMovePgn)
  await page.getByRole('button', { name: 'Open game' }).click()
  await page.getByRole('combobox', { name: 'Depth', exact: true }).selectOption('8')
  await page.getByRole('button', { name: 'Review game' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Complete' })).toBeVisible()
  await page.keyboard.press('End')
  await expect(page.locator('.cl-board-badge')).toBeVisible()
  await expect(page.locator('.cg-shapes line')).toBeVisible()
  await page.getByRole('button', { name: 'Statistics' }).click()
  await page.locator('cg-board').scrollIntoViewIfNeeded()
  await checkAlignment(page)

  // Simulate the inner board reaching its final size after its outer wrapper.
  await page.addStyleTag({ content: 'cg-container { transition: width 100ms linear, height 100ms linear }' })
  for (const width of [461, 320, 722, 1210, 461]) {
    await page.setViewportSize({ width, height: 880 })
    await page.locator('cg-board').evaluate(async (board) => {
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      await Promise.all(board.parentElement!.getAnimations().map((animation) => animation.finished))
    })
    await checkAlignment(page)
    await page.getByRole('button', { name: 'Flip board' }).click()
    await checkAlignment(page)
  }

  // The board is now flipped. Drag the d3 rook to d5 using the visible grid.
  const board = page.locator('.orientation-black cg-board')
  await board.scrollIntoViewIfNeeded()
  const rect = (await board.boundingBox())!
  const square = rect.width / 8
  await board.dragTo(board, {
    sourcePosition: { x: 4.5 * square, y: 2.5 * square },
    targetPosition: { x: 4.5 * square, y: 4.5 * square },
  })
  await expect(page.getByRole('button', { name: 'Back to main line' })).toBeVisible()
  await expect(page.locator('.cl-variation-bar')).toContainText('Rd5')
})
