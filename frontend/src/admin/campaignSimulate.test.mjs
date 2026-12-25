import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  clampGrid,
  pickDefaultCabin,
  rewardSummary,
  simulatePayload,
  simulateReadyError,
  suggestedItem,
  totalPanels,
} from './campaignSimulate.js'

let hata = 0
const kontrol = (ad, kosul, ek = '') => {
  console.log(`${kosul ? '  ✓' : '  ✗'} ${ad}${ek ? '  ' + ek : ''}`)
  if (!kosul) hata++
}

console.log('Kampanya simülasyonu')

kontrol('varsayılan ızgara 5x20', DEFAULT_COLS === 5 && DEFAULT_ROWS === 20)
kontrol('toplam panel', totalPanels(5, 20) === 100)
kontrol('geçersiz ızgara 0', totalPanels(0, 20) === 0)
kontrol('ızgara 1–50', clampGrid(0) === 1 && clampGrid(99) === 50 && clampGrid(7.2) === 7)

const featured = pickDefaultCabin([
  { id: 4, name: 'B' },
  { id: 2, name: 'A', featured: true },
  { id: 9, name: 'C', featured: true },
])
kontrol('öne çıkan en küçük id', featured?.id === 2)
kontrol('featured yoksa ilk id', pickDefaultCabin([{ id: 8 }, { id: 3 }])?.id === 3)
kontrol('boş katalog', pickDefaultCabin([]) === null)

const payload = simulatePayload({ cabinId: 1, cols: 5, rows: 20, hasMiniPc: true, miniPcId: 11 })
kontrol('gövde cabinId', payload.cabinId === 1 && payload.cols === 5 && payload.rows === 20)
kontrol('mini PC dahil', payload.hasMiniPc === true && payload.miniPcId === 11)
kontrol(
  'mini PC hariç id gitmez',
  simulatePayload({ cabinId: 1, cols: 1, rows: 1, hasMiniPc: false, miniPcId: 11 }).miniPcId === null,
)
kontrol('LED modeli zorunlu', simulateReadyError({ cabinId: '', hasMiniPc: false }) === 'LED panel modeli seçin.')
kontrol(
  'Mini PC dahilse model zorunlu',
  simulateReadyError({ cabinId: 1, hasMiniPc: true, miniPcId: '' }) !== null,
)
kontrol('Mini PC hariç model gerekmez', simulateReadyError({ cabinId: 1, hasMiniPc: false, miniPcId: '' }) === null)
kontrol('Mini PC modeli seçili', simulateReadyError({ cabinId: 1, hasMiniPc: true, miniPcId: 11 }) === null)

kontrol(
  'hediye özeti',
  rewardSummary({ qualified: true, rewardType: 'Gift', productName: '55 inç' }) === '55 inç HEDİYE',
)
kontrol(
  'üründe indirim özeti',
  rewardSummary({ qualified: true, rewardType: 'Discount', productName: '43 inç', productId: 11, discountAmount: 200 }) === '43 inç indirimli',
)
kontrol(
  'toplam indirim özeti',
  rewardSummary({ qualified: true, rewardType: 'Discount', productName: 'Toplam tutardan %10 indirim', discountAmount: 500 }) === 'Toplam tutardan indirim',
)
kontrol('uygunsuz özet yok', rewardSummary({ qualified: false, rewardType: 'Gift' }) === null)

const result = {
  suggestedCampaignId: 5,
  campaigns: [
    { id: 2, qualified: false },
    { id: 5, qualified: true, name: 'Decor' },
  ],
}
kontrol('önerilen kampanya', suggestedItem(result)?.name === 'Decor')

if (hata) {
  console.error(`\n${hata} test başarısız.`)
  process.exit(1)
}
console.log('\nTümü geçti.')
