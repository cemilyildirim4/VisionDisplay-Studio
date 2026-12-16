/**
 * ÇİZİLMİŞ MEKÂNDA DUVARIN YUVARLAK KÖŞESİ (iç mekân, dış mekân).
 *
 * Köşe "Yuvarlak" seçilince ekran yayla dönüyor; duvar keskin kalsaydı
 * ekranın arkasında boşluk olurdu. Keskin köşenin üstüne, aynı yaydan
 * geçen tek parça bir duvar yüzeyi çiziliyor (bkz. lKose.js duvarYayi).
 */
export default function DuvarYayi({ dilimler, tuvalW, tuvalH, solMu, cephe }) {
  if (!dilimler?.length) return null
  /* Dilimler ön duvardan yan duvara sıralı; sınır çizgisi uçlardan geçiyor. */
  const on = solMu ? 1 : 0
  const ust = dilimler.map((d) => d.koseler[on])
  const alt = dilimler.map((d) => d.koseler[on === 1 ? 2 : 3])
  const son = dilimler[dilimler.length - 1].koseler
  ust.push(son[solMu ? 0 : 1])
  alt.push(son[solMu ? 3 : 2])
  /* Üst ve alt kenar arasında a–b oranlı şerit (0 üst, 1 alt). */
  const serit = (a, b) => {
    const hat = (k) => ust.map((u, i) => [u.x + (alt[i].x - u.x) * k, u.y + (alt[i].y - u.y) * k])
    return [...hat(a), ...hat(b).reverse()].map((p) => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ')
  }
  const nokta = serit(0, 1)
  const [yan, onUc] = solMu ? ['0', '1'] : ['1', '0']
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      width={tuvalW}
      height={tuvalH}
    >
      <defs>
        <linearGradient id="duvar-yay-golge" x1={yan} y1="0" x2={onUc} y2="0">
          <stop offset="0%" stopColor="#2b3442" stopOpacity={cephe ? 0.12 : 0.02} />
          <stop offset="50%" stopColor="#2b3442" stopOpacity={cephe ? 0.07 : 0.045} />
          <stop offset="100%" stopColor="#2b3442" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={nokta} fill={cephe ? 'url(#cephe-yuzey)' : 'url(#salon-arka)'} />
      {/* Çatı şeridi ve zemin bandı cephedekiyle aynı (bkz. Cephe.jsx). */}
      {cephe && <polygon points={serit(0, 0.022)} fill="#ffffff" opacity="0.75" />}
      {cephe && <polygon points={serit(0.97, 1)} fill="#c3cad3" opacity="0.7" />}
      <polygon points={nokta} fill="url(#duvar-yay-golge)" />
    </svg>
  )
}
