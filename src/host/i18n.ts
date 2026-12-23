import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

let lng = 'zh'
try {
  if (localStorage.getItem('locale') === 'en') lng = 'en'
} catch { /* Storage may be disabled. */ }

i18n.on('languageChanged', language => {
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN'
})
void i18n.use(initReactI18next).init({
  lng, fallbackLng: 'zh', resources: { zh: { translation: { title: 'AI 实验室' } }, en: { translation: { title: 'AI Lab' } } },
  interpolation: { escapeValue: false },
})
export default i18n
