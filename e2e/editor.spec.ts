import { fileURLToPath } from 'node:url'
import {
  addObject,
  bars,
  chooseFile,
  drawnRatio,
  dragBy,
  expect,
  layer,
  openEditor,
  saveProject,
  test
} from './helpers'

// v1.0.1 (依存関係の更新前) で保存した作品。古い保存ファイルが開けることの確認も兼ねる
const sample = fileURLToPath(new URL('./fixtures/sample-project.json', import.meta.url))

test.beforeEach(async ({ page }) => {
  await openEditor(page)
})

test('サンプル作品を読み込むとプレビューに描画される', async ({ page }) => {
  expect(await drawnRatio(page)).toBe(0)
  await chooseFile(page, '別のファイルを開く', sample)
  await expect(bars(page)).toHaveCount(2)
  await expect.poll(() => drawnRatio(page)).toBeGreaterThan(0.01)
})

test('タイムラインでオブジェクトを追加・移動・削除できる', async ({ page }) => {
  await addObject(page, 0, '図形')
  await addObject(page, 1, 'テキスト')

  // 初期設定は 90px/秒・30fps なので、90px の移動 = 30 フレーム
  const shape = layer(page, 0).locator('.object')
  await dragBy(page, shape, 90, 0)
  let { objects } = await saveProject(page)
  expect(objects.find((o) => o.type === 'shape')).toMatchObject({ start: 30, end: 90, layer: 0 })

  // 1レイヤー = 40px。2つ下のレイヤーへ移す
  await dragBy(page, shape, 0, 80)
  await expect(layer(page, 2).locator('.object')).toHaveCount(1)
  ;({ objects } = await saveProject(page))
  expect(objects.find((o) => o.type === 'shape')).toMatchObject({ start: 30, end: 90, layer: 2 })

  await layer(page, 2).locator('.object').click({ button: 'right' })
  await page.getByText('オブジェクトを削除', { exact: true }).click()
  await expect(bars(page)).toHaveCount(1)
  ;({ objects } = await saveProject(page))
  expect(objects.map((o) => o.type)).toEqual(['text'])
})

test('文字の変更がタイムラインと保存データに反映される', async ({ page }) => {
  await addObject(page, 0, 'テキスト')
  await page.getByRole('tab', { name: 'テキスト' }).click()
  await page.locator('.setting-panel textarea').fill('自動テスト')
  await expect(bars(page).locator('input.text')).toHaveValue('自動テスト')
  const { objects } = await saveProject(page)
  expect(objects[0].textSettings.text).toBe('自動テスト')
})

test('エフェクトの追加がプレビューに反映される', async ({ page }) => {
  await addObject(page, 0, '図形')
  await expect.poll(() => drawnRatio(page)).toBeGreaterThan(0.01)

  // フェードインの開始フレームでは不透明度が 0 なので、図形が見えなくなる
  await page.getByRole('tab', { name: 'アニメーション' }).click()
  await page.getByRole('button', { name: 'エフェクト追加' }).click()
  await page.getByRole('button', { name: 'フェードイン', exact: true }).click()
  await expect.poll(() => drawnRatio(page)).toBe(0)
})

test('保存したファイルを読み込むと同じ内容に戻る', async ({ page }) => {
  await chooseFile(page, '別のファイルを開く', sample)
  await expect(bars(page)).toHaveCount(2)
  const before = await saveProject(page)

  await page.getByRole('button', { name: 'ファイル', exact: true }).click()
  await page.getByText('オブジェクト全削除', { exact: true }).click()
  await page.getByRole('button', { name: 'はい', exact: true }).click()
  await expect(bars(page)).toHaveCount(0)

  await chooseFile(page, '別のファイルを開く', before.path)
  await expect(bars(page)).toHaveCount(2)
  expect((await saveProject(page)).objects).toEqual(before.objects)
})

test('再読み込みしても編集内容が残る', async ({ page }) => {
  await chooseFile(page, '別のファイルを開く', sample)
  await expect(bars(page)).toHaveCount(2)
  const before = await saveProject(page)

  await page.reload()
  await expect(bars(page)).toHaveCount(2)
  expect((await saveProject(page)).objects).toEqual(before.objects)
})

test('再読み込みした後も続けて編集できる', async ({ page }) => {
  await chooseFile(page, '別のファイルを開く', sample)
  await expect(bars(page)).toHaveCount(2)
  await page.reload()

  const input = bars(page).locator('input.text')
  await expect(input).toHaveValue('サンプル')

  // 選択すると設定項目が表示され、変更がタイムラインに反映される
  const text = layer(page, 1).locator('.object')
  const box = (await text.boundingBox())!
  await text.click({ position: { x: box.width - 12, y: box.height - 4 } })
  await expect(page.locator('.setting-panel').getByText('拡大率')).toBeVisible()
  await page.getByRole('tab', { name: 'テキスト' }).click()
  await page.locator('.setting-panel textarea').fill('続きを編集')
  await expect(input).toHaveValue('続きを編集')
})
