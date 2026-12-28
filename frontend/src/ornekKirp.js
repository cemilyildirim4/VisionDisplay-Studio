/*
 * ÖRNEK İÇERİK TASARIMIN ORANINA GÖRE ORTADAN KIRPILIYOR.
 *
 * Çizim bileşenleri içeriği yüzeye dört köşeden dört köşeye ESNETİYOR
 * (kullanıcının kendi görseli/videosu bilerek böyle; bkz. WallPreview
 * bgFor). Örnek görsel/videolar ise çok geniş (4:1) hazırlandı: kare bir
 * ekranda dikey dört kat esneyip hem ezik hem bulanık görünüyordu.
 *
 * Çözüm tek yerde: elde duran tasarımın oranı burada tutuluyor ve örnek
 * içerik çizilmeden önce bu orana göre ORTADAN kırpılıyor (CSS cover ile
 * aynı sonuç). Sonra hangi bileşen esnetirse esnetsin oran doğru kalıyor.
 * Görsel kırpılmış bir kopya olarak üretiliyor (content.js), video her
 * karede kaynak dikdörtgeniyle çiziliyor (videoContent.js kaynakKutusu).
 */
let oran = 0

/** Tasarımın (en / boy) oranını kaydeder; App her turda çağırıyor. */
export function ornekOraniniAyarla(o) {
  if (o > 0 && Number.isFinite(o)) oran = o
}

/** w × h kaynaktan, verilen orana ortadan kırpılmış dikdörtgen. */
export function ornekKirpKutusu(w, h, hedef = oran) {
  if (!(hedef > 0) || !(w > 0) || !(h > 0)) return { sx: 0, sy: 0, sw: w, sh: h }
  if (w / h > hedef) {
    const sw = h * hedef
    return { sx: (w - sw) / 2, sy: 0, sw, sh: h }
  }
  const sh = w / hedef
  return { sx: 0, sy: (h - sh) / 2, sw: w, sh }
}
