import { readFile } from 'node:fs/promises'
import { test as base, expect, type Locator, type Page } from '@playwright/test'

// 全テスト共通: 画面内でエラーが1つでも起きたら失敗させる
export const test = base.extend<{ failOnPageError: void }>({
  failOnPageError: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      // 外部の状態に左右されないよう、Google Fonts には接続せず同梱フォントを使わせる
      await page.route('https://fonts.googleapis.com/**', (route) =>
        route.fulfill({
          contentType: 'text/css',
          headers: { 'access-control-allow-origin': '*' },
          body: ''
        })
      )
      await use()
      expect(errors, '画面でエラーが発生しました').toEqual([])
    },
    { auto: true }
  ]
})

export { expect }

export interface SavedObject {
  id: number
  type: string
  start: number
  end: number
  layer: number
  [key: string]: any
}

export async function openEditor(page: Page) {
  // テキスト追加には歌詞データが必要なので、読み込みを待つ
  const lyrics = page.waitForResponse((response) => response.url().endsWith('.json'))
  await page.goto('/edit')
  await (await lyrics).finished()
  await expect(page.locator('#canvas canvas')).toBeVisible()
}

export const layer = (page: Page, index: number) => page.locator('.layerTimeline').nth(index)
export const bars = (page: Page) => page.locator('.timeline .object')

// タイムラインを右クリックしてオブジェクトを追加する
export async function addObject(page: Page, layerIndex: number, kind: 'テキスト' | '図形') {
  const count = await bars(page).count()
  await layer(page, layerIndex).click({ button: 'right', position: { x: 1, y: 20 } })
  await page.getByText(`${kind}オブジェクトを追加`, { exact: true }).click()
  await expect(bars(page)).toHaveCount(count + 1)
}

export async function dragBy(page: Page, target: Locator, dx: number, dy: number) {
  const box = await target.boundingBox()
  if (!box) throw new Error('ドラッグ対象が画面にありません')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 5 })
  await page.mouse.up()
}

export async function chooseFile(page: Page, menuItem: string, path: string) {
  await page.getByRole('button', { name: 'ファイル', exact: true }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByText(menuItem, { exact: true }).click()
  await (await chooser).setFiles(path)
}

export async function saveProject(page: Page): Promise<{ path: string; objects: SavedObject[] }> {
  await page.getByRole('button', { name: 'ファイル', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByText('ファイルを保存', { exact: true }).click()
  const path = await (await download).path()
  return { path, objects: JSON.parse(await readFile(path, 'utf-8')) }
}

// プレビュー中央部で、背景色 (#808080) と異なるピクセルの割合を返す
// 上端にはフォント読み込み状況が表示されるため、中央だけを見る
export function drawnRatio(page: Page): Promise<number> {
  return page.locator('#canvas canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement
    const w = Math.floor(canvas.width / 2)
    const h = Math.floor(canvas.height / 2)
    const { data } = canvas.getContext('2d')!.getImageData(w >> 1, h >> 1, w, h)
    let drawn = 0
    for (let i = 0; i < data.length; i += 4) {
      const diff =
        Math.abs(data[i] - 128) + Math.abs(data[i + 1] - 128) + Math.abs(data[i + 2] - 128)
      if (diff > 15) drawn++
    }
    return drawn / (data.length / 4)
  })
}
