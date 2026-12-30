import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_LANG, LANGUAGES, dirOf, translate } from './i18n.js'
import { LanguageContext } from './useLang.js'
import { sayiYeriniKur } from './sayiBicimi.js'

/**
 * Dil durumu tüm uygulamada paylaşılır.
 * Seçim tarayıcıda saklanır, sayfa yenilense de korunur.
 * Arapça seçilince sayfa yönü sağdan sola (rtl) döner.
 *
 * Kullanım: bileşenlerde useLang() (bkz. useLang.js)
 */

const STORAGE_KEY = 'ekran-konfiguratoru-dil'

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      /* Menüden kalkan bir dil (ör. Almanca → Rusça) kayıtlıysa varsayılana dönülüyor. */
      const kayitli = localStorage.getItem(STORAGE_KEY)
      return LANGUAGES.some((l) => l.code === kayitli) ? kayitli : DEFAULT_LANG
    } catch {
      return DEFAULT_LANG
    }
  })

  const dir = dirOf(lang)
  /* Ölçüler ve toplamlar da seçilen dile göre yazılsın (bkz. sayiBicimi.js). */
  sayiYeriniKur(lang)

  // Sayfanın dil ve yön bilgisini HTML'e yaz (tarayıcı çevirisi ve rtl için)
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])

  const value = useMemo(() => {
    const setLang = (next) => {
      setLangState(next)
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        /* localStorage kapalıysa sessizce geç */
      }
    }
    return { lang, setLang, dir, t: (key) => translate(key, lang) }
  }, [lang, dir])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
