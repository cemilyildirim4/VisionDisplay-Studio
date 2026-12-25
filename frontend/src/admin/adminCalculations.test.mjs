import {
  actualScreenM,
  actualScreenMm,
  calculationsReadyError,
  capToWall,
  fitPreview,
  gridFromScreen,
  metersToMm,
  modulesAlong,
  modulesAlongFit,
  screenFitsWall,
  wallGapsMm,
  wallScreenDiffMm,
  cmToMm,
  dizilimKartlari,
  enIyiYerlesim,
  fmtCm,
  fmtMm,
  fmtWh,
  orientedCabin,
  wallSizeFromLedAndPads,
  yerlesimSecenekleri,
  baglantiEtiketi,
  loopAlongX,
  moduleAxisCaps,
  normalizeKartPlan,
  planLoopableCards,
  planLooplessCards,
  rotateKartPlan,
  splitEvenGroups,
} from './adminCalculations.js'

let hata = 0
const kontrol = (ad, kosul, ek = '') => {
  console.log(`${kosul ? '  ✓' : '  ✗'} ${ad}${ek ? '  ' + ek : ''}`)
  if (!kosul) hata++
}

console.log('Yönetim hesaplamaları')

kontrol('metre milimetre', metersToMm(5) === 5000)
kontrol('yatay panel yukarı yuvarlanır', modulesAlong(5, 500) === 10)
kontrol('küçük artık bir panel daha', modulesAlong(1.1, 500) === 3)

const grid = gridFromScreen(5, 3, { widthMm: 500, heightMm: 500 })
kontrol('ızgara duvar/ekran ölçüsünden', grid.cols === 10 && grid.rows === 6)

const actual = actualScreenM(10, 6, { widthMm: 500, heightMm: 500 })
kontrol('gerçek ekran panel × ölçü', actual.widthM === 5 && actual.heightM === 3)

kontrol('ekran duvara sığar', screenFitsWall(5, 3, 5, 3) === true)
kontrol('ekran duvarı aşarsa', screenFitsWall(5.2, 3, 5, 3) === false)
kontrol('model yoksa hata', calculationsReadyError({ cabinId: '', wallW: 5, wallH: 3, screenW: 5, screenH: 3 }) != null)
kontrol(
  'mini pc seçilmeden hata',
  /Mini PC/.test(calculationsReadyError({
    cabinId: 1,
    wallW: 5,
    wallH: 3,
    screenW: 5,
    screenH: 3,
    hasMiniPc: true,
    miniPcId: '',
  })),
)
kontrol(
  'tam veri hazır',
  calculationsReadyError({
    cabinId: 1,
    wallW: 5,
    wallH: 3,
    screenW: 5,
    screenH: 3,
    hasMiniPc: false,
  }) === null,
)

const preview = fitPreview({ wallW: 5, wallH: 3, boxW: 800, boxH: 480, pad: 40 })
kontrol('önizleme duvarı tuvale sığar', preview && preview.wallPxW <= 720 && preview.wallPxH <= 400)
kontrol('önizleme oranı duvarla aynı', Math.abs(preview.wallPxW / preview.wallPxH - 5 / 3) < 0.001)

kontrol('duvara sığan panel aşağı yuvarlanır', modulesAlongFit(4.2, 500) === 8)
kontrol('duvar LED üst sınırı', capToWall('5', 4.2) === '4.2')
kontrol('duvar büyükse LED aynı kalır', capToWall('4', 5) === '4')

const capped = gridFromScreen(5, 3, { widthMm: 500, heightMm: 500 }, 4.2, 3)
kontrol('küçülen duvar LED ızgarasını keser', capped.cols === 8 && capped.rows === 6)

const gaps = wallGapsMm(5, 3, 4, 2.5)
kontrol('yan boşluk yarı yarıya mm', gaps && gaps.leftMm === 500 && gaps.rightMm === 500)
kontrol('üst alt boşluk yarı yarıya mm', gaps && gaps.topMm === 250 && gaps.bottomMm === 250)
kontrol('tam dolu duvarda boşluk yok', wallGapsMm(5, 3, 5, 3).leftMm === 0 && wallGapsMm(5, 3, 5, 3).topMm === 0)
kontrol('duvar = LED + yatay boşluk', gaps.wallWmm === gaps.screenWmm + gaps.leftoverWmm)
kontrol('duvar = LED + dikey boşluk', gaps.wallHmm === gaps.screenHmm + gaps.leftoverHmm)

const cabinMm = { widthMm: 320, heightMm: 160 }
const fitGrid = gridFromScreen(4.2, 2.1, cabinMm, 5, 3)
const ledMm = actualScreenMm(fitGrid.cols, fitGrid.rows, cabinMm)
const diff = wallScreenDiffMm({ wallW: 5, wallH: 3, screenWmm: ledMm.widthMm, screenHmm: ledMm.heightMm })
kontrol('LED mm kabin × adet', ledMm.widthMm === fitGrid.cols * 320 && ledMm.heightMm === fitGrid.rows * 160)
kontrol('mm fark duvarla toplanır', diff && diff.wallWmm === diff.screenWmm + diff.leftoverWmm && diff.wallHmm === diff.screenHmm + diff.leftoverHmm)
kontrol(
  'metreden mm sapması yok',
  Math.round(actualScreenM(fitGrid.cols, fitGrid.rows, cabinMm).widthM * 1000) === ledMm.widthMm,
)

const p320 = { widthMm: 320, heightMm: 160 }
const g320 = gridFromScreen(5, 3, p320, 5, 3)
const mm320 = actualScreenMm(g320.cols, g320.rows, p320)
const d320 = wallScreenDiffMm({ wallW: 5, wallH: 3, screenWmm: mm320.widthMm, screenHmm: mm320.heightMm })
kontrol('320 mm panelde LED 4800×2880', mm320.widthMm === 4800 && mm320.heightMm === 2880)
kontrol('5×3 duvarda yatay boşluk 200', d320 && d320.leftoverWmm === 200 && d320.leftMm === 100 && d320.rightMm === 100)
kontrol('5×3 duvarda dikey boşluk 120', d320 && d320.leftoverHmm === 120 && d320.topMm === 60 && d320.bottomMm === 60)
kontrol('LED + boşluk = duvar 5000×3000', d320.screenWmm + d320.leftoverWmm === 5000 && d320.screenHmm + d320.leftoverHmm === 3000)
kontrol('2880 mm cm yazılır', fmtMm(2880) === '288 cm')
kontrol('ölçü metre ve cm birlikte', fmtWh(4800, 2880).m.includes('4,80') && fmtWh(4800, 2880).cm === '480 × 288 cm')

const p320px = { widthMm: 320, heightMm: 160, pixelWidth: 256, pixelHeight: 128 }
const ory = orientedCabin(p320px, true)
kontrol('dikey kabin ölçüleri yer değiştirir', ory.widthMm === 160 && ory.heightMm === 320 && ory.pixelWidth === 128 && ory.pixelHeight === 256)
const sec = yerlesimSecenekleri(p320px, 5, 3)
kontrol('yatay duvara sığar', sec && sec.yatay.cols === 15 && sec.yatay.rows === 18 && sec.yatay.sigar)
kontrol('dikey duvara sığar', sec && sec.dikey.cols === 31 && sec.dikey.rows === 9 && sec.dikey.sigar)
kontrol('en çok LED dikey', enIyiYerlesim(sec) === 'dikey')
const kart = dizilimKartlari(p320px, 5, 3)
kontrol('yatay kart cm', kart && Math.abs(kart.yatay.enCm - 480) < 0.01 && Math.abs(kart.yatay.boyCm - 288) < 0.01)
kontrol('cm yazısı', fmtCm(480) === '480 cm')

kontrol('10 cm = 100 mm', cmToMm(10) === 100)
const sigdir = wallSizeFromLedAndPads({
  screenWmm: 4800,
  screenHmm: 2880,
  padLcm: 10,
  padRcm: 10,
  padTcm: 5,
  padBcm: 5,
})
kontrol('sığdır duvar eni LED + sol + sağ', sigdir.wallWmm === 5000 && sigdir.wallW === 5)
kontrol('sığdır duvar boyu LED + üst + alt', sigdir.wallHmm === 2980 && Math.abs(sigdir.wallH - 2.98) < 1e-9)
kontrol('sığdır kenarlar cm payı', sigdir.leftMm === 100 && sigdir.rightMm === 100 && sigdir.topMm === 50 && sigdir.bottomMm === 50)
const padli = wallScreenDiffMm({
  wallW: 5,
  wallH: 2.98,
  screenWmm: 4800,
  screenHmm: 2880,
  padLcm: 10,
  padRcm: 10,
  padTcm: 5,
  padBcm: 5,
})
kontrol('paylı boşluk sol/sağ', padli && padli.leftMm === 100 && padli.rightMm === 100)
kontrol('paylı boşluk üst/alt', padli && padli.topMm === 50 && padli.bottomMm === 50)

kontrol('20/8 eşit grup', JSON.stringify(splitEvenGroups(20, 8)) === JSON.stringify([7, 7, 6]))
kontrol('10/3 eşit grup', JSON.stringify(splitEvenGroups(10, 3)) === JSON.stringify([3, 3, 2, 2]))
const loop10 = planLoopableCards(10, 20, 128, 64)
kontrol('looplu 10×20 kart', loop10.cardCount === 12)
kontrol('looplu dikey 7+7+6', JSON.stringify(loop10.verticalGroups) === JSON.stringify([7, 7, 6]))
kontrol('looplu yatay 3+3+2+2', JSON.stringify(loop10.horizontalGroups) === JSON.stringify([3, 3, 2, 2]))
kontrol('128×64 loop yatay', loopAlongX(128, 64) === true && loop10.loopAlongX === true)
const loopDikey = planLoopableCards(10, 20, 64, 128)
kontrol('64×128 loop dikey', loopDikey.loopAlongX === false)
kontrol('dikey dizilim loop 3lü', JSON.stringify(loopDikey.verticalGroups) === JSON.stringify([3, 3, 3, 3, 3, 3, 2]))
kontrol('dikey dizilim yatay 8px', JSON.stringify(loopDikey.horizontalGroups) === JSON.stringify([5, 5]))
kontrol('dikey dizilim 14 kart', loopDikey.cardCount === 14)
const don = rotateKartPlan(loop10, 10, 20)
kontrol('döndür loop ekseni', don.loopAlongX === false)
kontrol('döndür bölge 7×3', don.regions.some((r) => r.width === 7 && r.height === 3))
const loose10 = planLooplessCards(10, 20, 128, 64, { maxPixelWidth: 512, maxPixelHeight: 512, hubPortCount: 16 })
kontrol('loopsuz 10×20 min kart', loose10.cardCount === 13)
kontrol('loopsuz soket/px tavan', loose10.regions.every((r) => r.width * r.height <= 16 && r.width <= 4 && r.height <= 8))
kontrol('loopsuz 2×8 var', loose10.regions.some((r) => r.width === 2 && r.height === 8))
const loop8yatay = planLoopableCards(8, 8, 128, 64)
kontrol('8×8 yatay 2×8', loop8yatay.loopAlongX === true && loop8yatay.regions.some((r) => r.width === 2 && r.height === 8))
kontrol('8×8 yatay 512', loop8yatay.regions.every((r) => r.width * 128 <= 512 && r.height * 64 <= 512))
const loop8dikey = planLoopableCards(8, 8, 64, 128)
kontrol('8×8 dikey 8×2', loop8dikey.loopAlongX === false && loop8dikey.regions.some((r) => r.width === 8 && r.height === 2))
kontrol('8×8 dikey 512', loop8dikey.regions.every((r) => r.width * 64 <= 512 && r.height * 128 <= 512))
kontrol('8×8 dikey uzun kenara 8 yok', !loop8dikey.regions.some((r) => r.height === 8 && r.width * 64 <= 512 && r.height * 128 > 512) && !loop8dikey.regions.some((r) => r.width === 2 && r.height === 8))
kontrol('caps yatay', moduleAxisCaps(128, 64).maxX === 3 && moduleAxisCaps(128, 64).maxY === 8)
kontrol('caps dikey', moduleAxisCaps(64, 128).maxX === 8 && moduleAxisCaps(64, 128).maxY === 3)
kontrol('etiket looplu', baglantiEtiketi({ productType: 'MODULE', isLoopable: true }) === 'Looplamalı')
kontrol('etiket loopsuz', baglantiEtiketi({ productType: 'MODULE', isLoopable: false }) === 'Loopsuz')
kontrol('etiket kabin yok', baglantiEtiketi({ productType: 'CABINET' }) == null)
const apiPlan = normalizeKartPlan({
  moduleCardPlan: {
    kind: 'loop',
    cardCount: 2,
    regions: [{ CardIndex: 0, Col: 0, Row: 0, Width: 3, Height: 7 }],
  },
})
kontrol('api plan bölge', apiPlan && apiPlan.regions[0].width === 3 && apiPlan.kind === 'loop')

if (hata) {
  console.error(`\n${hata} test başarısız.`)
  process.exit(1)
}
console.log('\nTümü geçti.')
