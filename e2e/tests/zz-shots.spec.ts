import { test } from '@playwright/test'

const DIR = 'C:/Users/acer/AppData/Local/Temp/claude/s/815392241237/scratchpad/'

test('WEB-13: shots', async ({ page }) => {
  for (const [name, width] of [
    ['desk', 1440],
    ['mob', 390],
  ] as const) {
    await page.setViewportSize({ width, height: 960 })
    for (const [route, path] of [
      ['home', '/'],
      ['list', '/san-pham'],
      ['detail', '/san-pham/stride-pace-runner-2-men'],
    ]) {
      await page.goto(path!)
      await page.waitForLoadState('networkidle')
      await page.screenshot({ path: `${DIR}${name}-${route}.png` })
    }
  }
})
