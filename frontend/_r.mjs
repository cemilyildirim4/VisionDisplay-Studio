/*
 * BÖLÜNMÜŞ İÇERİK ÖLÇÜMÜ.
 *
 * İki ekran kurulup ikisine de aynı içerik "Bölünmüş" olarak veriliyor,
 * sonra her ekranın içeriği nasıl çizdiği okunuyor: arka planın ölçüsü
 * (backgroundSize) ekranın kendi ölçüsünden büyük olmalı ve konumu
 * (backgroundPosition) her ekranda farklı olmalı. Aynıysa bölme hiç
 * çalışmıyor demektir.
 */
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

const ADRES = process.env.ADRES || 'http://localhost:5174/'
const FOTO = fileURLToPath(new URL('../public/test-ofis.jpg', import.meta.url))
const t = await chromium.launch({
  executablePath: 'C:/Users/rabia/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const s = await t.newPage({ viewport: { width: 1600, height: 950 } })
const hata = []
s.on('pageerror', (e) => hata.push(String(e).split('\n')[0]))
await s.addInitScript(() => {
  const k = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '')
  const e = Math.floor(Date.now() / 1000) + 86400
  localStorage.setItem(
    'vds-session',
    JSON.stringify({
      accessToken: k({ alg: 'HS256' }) + '.' + k({ role: 'Admin', exp: e }) + '.x',
      refreshToken: 'y',
      role: 'Admin',
      displayName: 'T',
    }),
  )
})
const bas = async (q, w = 1500) => {
  const o = await s.evaluate((x) => {
    const d = [...document.querySelectorAll('button')].find(
      (b) => (b.textContent || '').replace(/\s+/g, ' ').trim() === x && !b.disabled,
    )
    if (d) {
      d.click()
      return true
    }
    return false
  }, q)
  await s.waitForTimeout(w)
  return o
}
const tuval = () =>
  s.evaluate(() => {
    const r = document.querySelector('#pdf-onizleme').getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })
const tikla = async (noktalar) => {
  for (const [px, py] of noktalar) {
    await s.mouse.move(px, py)
    await s.mouse.down()
    await s.mouse.up()
    await s.waitForTimeout(420)
  }
}
const kartaSayi = (v) =>
  s.evaluate((x) => {
    const k = [...document.querySelectorAll('div')].find(
      (d) => /border-brand/.test(d.className || '') && /rounded-xl/.test(d.className || ''),
    )
    const i = k?.querySelector('input[type="number"]')
    if (!i) return false
    const w = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    w.call(i, String(x))
    i.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  }, v)

/*
 * Yerlestirme artik ayri bir adim degil: referans bitince tasarim
 * kendiliginden geliyor. Burada yalnizca cizimin oturmasi bekleniyor.
 */
async function yerlesmeyiBekle() {
  await s.waitForTimeout(2500)
}

const panelYazi = (sec) => s.evaluate((q) => {
  const d = document.querySelector(q)
  return d ? (d.innerText || '').replace(/\n+/g, ' | ').slice(0, 700) : 'yok'
}, sec)
const sagPanel = () => s.evaluate(() => {
  const a = [...document.querySelectorAll('aside')]
  return a.map((x) => (x.innerText || '').replace(/\n+/g, ' | ')).join('   ####   ').slice(0, 1600)
})

await s.goto(ADRES, { waitUntil: 'domcontentloaded' })
await s.waitForTimeout(4500)
await bas('Yapılandırmayı başlat', 2500)
await s.getByText('DEMO-P1.25').first().click()
await s.waitForTimeout(900)
await s.evaluate(() => { const d = [...document.querySelectorAll('button')].find((x) => /^Seç$/.test((x.innerText||'').trim()) && !x.disabled); if (d) d.click() })
await s.waitForTimeout(4000)
await bas('Kendi fotoğrafım', 2000)
for (const g of await s.$$('input[type="file"]')) {
  const a = await g.getAttribute('accept')
  if (a && a.includes('webp')) { await g.setInputFiles(FOTO); break }
}
await s.waitForTimeout(95000)
const m0 = await tuval()
await tikla([[m0.x + m0.w * 0.3, m0.y + m0.h * 0.7], [m0.x + m0.w * 0.3, m0.y + m0.h * 0.3]])
await bas('Devam', 1500)
await kartaSayi(200)
await s.waitForTimeout(800)
await bas('Devam', 1500)

const ekranEkle = async () => { await s.evaluate(() => document.querySelector('[data-ekle] button')?.click()); await s.waitForTimeout(2500) }
const mY = await tuval()
/* SOL DUVAR (egik) - ARKA DUVAR - SAG DUVAR */
const alanlar = [
  [[0.06, 0.26], [0.18, 0.33], [0.18, 0.66], [0.06, 0.78]],
  [[0.30, 0.34], [0.68, 0.34], [0.68, 0.62], [0.30, 0.62]],
  [[0.82, 0.33], [0.94, 0.26], [0.94, 0.78], [0.82, 0.66]],
]
for (let i = 0; i < alanlar.length; i++) {
  if (i > 0) await ekranEkle()
  await bas(String(i + 1) + '. ekranı yerleştir', 1200)
  await tikla(alanlar[i].map(([a, b]) => [mY.x + mY.w * a, mY.y + mY.h * b]))
  console.log('--- ' + (i + 1) + '. ekran, 4 kose kondu ---')
  console.log('   kart:', await panelYazi('aside:last-of-type'))
  const sig = await bas('Alana sığdır', 2200)
  console.log('   Alana sigdir basildi:', sig)
  console.log('   sonra:', await panelYazi('aside:last-of-type'))
  await bas('Bu ekranı yerleştir', 2000)
}
await s.waitForTimeout(2500)
console.log('')
console.log('=== SON DURUM (sag panel) ===')
console.log(await sagPanel())
console.log('')
const sol = await s.evaluate(() => { const a = document.querySelector('aside'); return (a?.innerText||'').replace(/\n+/g,' | ').slice(0,1000) })
console.log('SOL PANEL:', sol)
const kutular = await s.evaluate(() => {
  const k = document.querySelector('#pdf-onizleme')
  const r = k.getBoundingClientRect()
  const out = []
  for (const e of k.querySelectorAll('div')) {
    if (e.offsetWidth < 25 || e.offsetHeight < 15) continue
    const st = getComputedStyle(e)
    if (st.backgroundColor === 'rgba(0, 0, 0, 0)' && st.backgroundImage === 'none') continue
    const b = e.getBoundingClientRect()
    out.push(Math.round(b.x - r.x) + ',' + Math.round(b.y - r.y) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' bg=' + st.backgroundColor.slice(0, 22))
  }
  return out.slice(0, 14)
})
console.log('CIZIMDEKI KUTULAR:', JSON.stringify(kutular))
await s.screenshot({ path: 'C:/Users/rabia/AppData/Local/Temp/claude/14940c7e6777cb85/5ff27c06-41e1-48dc-85c5-39e494fb8c0f/scratchpad/uc-alan.png' })
await t.close()
