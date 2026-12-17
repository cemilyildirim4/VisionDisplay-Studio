import {
  actualScreenM,
  calculationsReadyError,
  capToWall,
  fitPreview,
  gridFromScreen,
  metersToMm,
  modulesAlong,
  modulesAlongFit,
  screenFitsWall,
  wallGapsMm,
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

if (hata) {
  console.error(`\n${hata} test başarısız.`)
  process.exit(1)
}
console.log('\nTümü geçti.')
