/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { useMemo } from 'react'
import { createInstance } from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'

import { landingPageLanguage } from './languages'

/**
 * 星驿 landing page language.
 *
 * The page's copy is authored in Chinese and English. The other five locales
 * carry machine translations of it, which read woodenly and occasionally get
 * the station's vocabulary wrong. Rather than ship a worse page in five more
 * languages, the landing page renders in Chinese or English and falls back to
 * English for every other interface language. The console behind it is not
 * affected — it stays fully translated.
 *
 * The switch is done on a *separate* i18next instance rather than on the
 * global one. Calling `i18n.changeLanguage()` here would work visually, but
 * the language detector caches every change to localStorage, so a French
 * visitor would have their preference silently rewritten to English just by
 * loading the home page. A detached instance has no detector and no cache.
 */
export function useLandingPageLanguage(): {
  language: 'zhCN' | 'zhTW' | 'en'
  i18n: ReturnType<typeof createInstance>
} {
  const { i18n: global } = useTranslation()
  const language = landingPageLanguage(global.resolvedLanguage)

  const scoped = useMemo(() => {
    const instance = createInstance()
    // Synchronous on purpose: the resources are already in memory, so this
    // resolves before the first paint. An async init would render the sections
    // with keys instead of copy for a frame.
    void instance.use(initReactI18next).init({
      // Reuse the main instance's loaded resources so the landing page needs
      // no extra bundle weight and cannot drift from the console's strings.
      resources: global.options.resources,
      lng: language,
      fallbackLng: 'en',
      supportedLngs: ['en', 'zhCN', 'zhTW'],
      // Match the main instance: literal colons in keys (URLs, labels).
      nsSeparator: false,
      interpolation: { escapeValue: false },
      // No detector and no caches: this instance must never persist a choice.
      initAsync: false,
    })
    return instance
  }, [global, language])

  return { language, i18n: scoped }
}
