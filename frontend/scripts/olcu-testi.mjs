/*
 * ALAN ÖLÇÜMÜ — REFERANS HANGİ YÜZEYDE?
 *
 * Fotoğrafta işaretlenen bir alanın gerçek ölçüsü, referansın AYNI düzlemde
 * olmasına dayanıyor (bkz. src/alanOlcu.js). Referans arka duvarda, alan yan
 * duvardayken hesap yine de bir sayı üretebiliyordu ve o sayı sessizce
 * kullanılıyordu: ölçüldü, 2,00 × 1,00 m lik bir alan 0,25 × 0,13 m çıkıyordu
 * (%88 küçük). Kullanıcı tarafında görünüşü: "Alana sığdır" koca bir duvara
 * tek kabin koyup "daha fazla kabin sığmıyor" diyor.
 *
 * Bu test tarayıcı açmıyor: yapay bir iğnedelik kamerayla bilinen ölçüde
 * yüzeyler kurup hesabın ne dediğine bakıyor.
 *
 *   • Referans alanla AYNI yüzeyde  → ölçü doğru çıkmalı (%2'den az sapma).
 *   • Referans BAŞKA yüzeyde        → hiç ölçmemeli (null).
 */
import { dortgenGercekOlcu } from '../src/alanOlcu.js'

const F = 800
const asal = { x: 0, y: 0 }
const izdusum = (p) => ({ x: (F * p.x) / p.z, y: (F * p.y) / p.z })

let kalan = 0
const dene = (ad, kose3b, gercek, ref3b, beklenen) => {
  const k = kose3b.map(izdusum)
  const g = dortgenGercekOlcu(k, izdusum(ref3b[0]), izdusum(ref3b[1]), 200, asal, F)
  const yazi = g ? g.enCm.toFixed(1) + ' x ' + g.boyCm.toFixed(1) + ' cm' : 'olcmedi'
  let gecti
  let not = ''
  if (beklenen === 'red') {
    gecti = !g
    not = gecti ? 'reddetti' : 'OLCMEMELIYDI'
  } else {
    const s1 = g ? Math.abs(g.enCm / gercek[0] - 1) : 1
    const s2 = g ? Math.abs(g.boyCm / gercek[1] - 1) : 1
    gecti = !!g && s1 < 0.02 && s2 < 0.02
    not = g ? 'sapma %' + Math.round(Math.max(s1, s2) * 100) : 'OLCMELIYDI'
  }
  if (!gecti) kalan++
  console.log(' ', (gecti ? '✓' : '✗'), ad.padEnd(40), (gercek[0] + 'x' + gercek[1] + ' cm').padEnd(13), '->', yazi.padEnd(18), not)
}

/* Referans ARKA duvarda (z = 4), 2 m yatay. */
const refArka = [{ x: -1, y: 0, z: 4 }, { x: 1, y: 0, z: 4 }]
/* Referans SOL duvarda (x = -2), 2 m derinlemesine. */
const refSol = [{ x: -2, y: 0, z: 2 }, { x: -2, y: 0, z: 4 }]

console.log('── Referans alanla AYNI yüzeyde: ölçülmeli ──')
dene('sol duvar, referans SOL duvarda', [
  { x: -2, y: -0.5, z: 2.2 },
  { x: -2, y: -0.5, z: 4.2 },
  { x: -2, y: 0.5, z: 4.2 },
  { x: -2, y: 0.5, z: 2.2 },
], [200, 100], refSol, 'olc')

dene('eğik arka duvar, referans o duvarda', [
  { x: -1, y: -0.5, z: 3.5 },
  { x: 1, y: -0.5, z: 4.5 },
  { x: 1, y: 0.5, z: 4.5 },
  { x: -1, y: 0.5, z: 3.5 },
], [223.6, 100], [{ x: -1, y: 0, z: 3.5 }, { x: 0.789, y: 0, z: 4.394 }], 'olc')

console.log('── Referans BAŞKA yüzeyde: ölçmemeli ──')
dene('sol duvar, referans ARKA duvarda', [
  { x: -2, y: -0.5, z: 2 },
  { x: -2, y: -0.5, z: 4 },
  { x: -2, y: 0.5, z: 4 },
  { x: -2, y: 0.5, z: 2 },
], [200, 100], refArka, 'red')

dene('sağ duvar, referans ARKA duvarda', [
  { x: 2, y: -0.5, z: 4 },
  { x: 2, y: -0.5, z: 2 },
  { x: 2, y: 0.5, z: 2 },
  { x: 2, y: 0.5, z: 4 },
], [200, 100], refArka, 'red')

dene('sağ duvar, referans SOL duvarda', [
  { x: 2, y: -0.5, z: 4 },
  { x: 2, y: -0.5, z: 2 },
  { x: 2, y: 0.5, z: 2 },
  { x: 2, y: 0.5, z: 4 },
], [200, 100], refSol, 'red')

if (kalan) {
  console.log('Olcu testi KALDI:', kalan)
  process.exit(1)
}
console.log('Olcu testi gecti.')
