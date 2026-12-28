import { useLang } from './useLang.js'
/**
 * ADAY YERLEŞİM KARELERİ KATMANI.
 *
 * Fotoğrafın üstünde, uygun bulunan yüzeyleri kendi perspektifleriyle çiziyor.
 * Bir kareye tıklamak tasarımı oraya taşıyor — otomatik bulmanın tek bir
 * tahminine mahkûm kalmadan, doğru yeri kullanıcı seçiyor.
 *
 * Köşeler FOTOĞRAFA GÖRE 0–1 oranlı geliyor; tuvaldeki piksele çevirme işi
 * çağıran tarafta (App.jsx), çünkü yakınlaştırma ve fotoğrafın tuvaldeki
 * yerleşimi orada biliniyor.
 */

export default function AdaySecici({ adaylar, tuvalW, tuvalH, onSec }) {
  const { t } = useLang()
  if (!adaylar?.length) return null

  return (
    /*
      KATMAN TIKLAMALARI YUTMUYOR.

      Kapsayıcı tüm tuvali kaplıyordu ve pointer olaylarını yakalıyordu; bu
      yüzden kareler açıkken tasarım sürüklenemiyordu. Artık yalnızca
      karelerin kendisi tıklanabilir.
    */
    <div
      data-pdf-gizle
      className="absolute inset-0 z-20 pointer-events-none"
      style={{ touchAction: 'none' }}
    >
      <svg width={tuvalW} height={tuvalH} className="absolute inset-0">
        {adaylar.map((a, i) => {
          const nokta = a.koseler.map((k) => `${k.x},${k.y}`).join(' ')
          /*
            ROZET MERKEZDE DEĞİL, SOL ÜSTTE.

            Rozet karenin ortasındayken tasarımı sürüklemek için tam oraya
            basmak gerekiyordu ve tıklama rozete gidip hareket hiç
            başlamıyordu. Rozet köşeye çekildi: karenin ortası sürüklemeye
            açık, seçim yine tek tıkla yapılıyor.
          */
          const merkezX = a.koseler.reduce((t, k) => t + k.x, 0) / 4
          const merkezY = a.koseler.reduce((t, k) => t + k.y, 0) / 4
          const mx = a.koseler[0].x + (merkezX - a.koseler[0].x) * 0.28
          const my = a.koseler[0].y + (merkezY - a.koseler[0].y) * 0.28
          /* İlk sıra fotoğraftaki gerçek ekran ise ayırt edilsin. */
          const vurgu = a.tur === 'screen'
          return (
            /*
              TIKLAMA YALNIZCA NUMARA ROZETİNDE.

              Dörtgenin tamamı tıklanabilir olduğunda tasarımın üstünü
              kaplıyor ve sürükleyerek taşımayı engelliyordu. Kare artık
              yalnızca gösterge; seçim numaraya (ya da paneldeki listeye)
              tıklayarak yapılıyor.
            */
            <g key={i} className="aday-kare">
              {/*
                NEDEN BURASI.

                Nesne aklı bir gerekçe ürettiyse (koltuğun karşısı, araç
                yüksekliğinin üstü…) numaranın üstüne gelince yazıyor.
                Kareyi kalabalıklaştırmadan kararı açıklıyor.
              */}
              <title>
                {`${i + 1}. ${a.sebep || a.etiket || t('aday.uygunYuzey')}${a.sigmiyor ? ' — ' + t('aday.sigmiyor') : ''}`}
              </title>
              <polygon
                points={nokta}
                style={{ pointerEvents: 'none' }}
                fill={vurgu ? 'rgba(41,98,173,0.26)' : 'rgba(41,98,173,0.12)'}
                stroke={vurgu ? '#2962ad' : '#5b8fd6'}
                strokeWidth={vurgu ? 3 : 2}
                strokeDasharray={vurgu ? '' : '6 4'}
              />
              <circle
                cx={mx}
                cy={my}
                r="14"
                fill="#2962ad"
                onClick={() => onSec(a)}
                style={{ cursor: 'pointer', pointerEvents: 'auto' }}
              />
              <text
                x={mx}
                y={my + 5}
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="#fff"
                onClick={() => onSec(a)}
                style={{ cursor: 'pointer', pointerEvents: 'auto' }}
              >
                {i + 1}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
