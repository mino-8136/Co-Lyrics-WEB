import { test, expect } from './helpers'

const pages = [
  { path: '/', text: 'ソフトウェア概要' },
  { path: '/edit', text: 'プレビュー画面' },
  { path: '/play', text: 'Frame:' },
  { path: '/config', text: '表示設定' }
]

for (const { path, text } of pages) {
  test(`${path} がエラーなしで開く`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByText(text).first()).toBeVisible()
    await page.waitForLoadState('networkidle')
  })
}

test('上部のメニューで画面を移動できる', async ({ page }) => {
  await page.goto('/')
  for (const name of ['Edit', 'Play', 'Config', 'Home']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page).toHaveURL(name === 'Home' ? /\/$/ : new RegExp(`/${name.toLowerCase()}$`))
  }
})
