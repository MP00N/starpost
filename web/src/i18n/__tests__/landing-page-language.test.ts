import { describe, expect, it } from 'vitest'

import {
  isLandingPageLanguage,
  landingPageLanguage,
} from '../languages'

describe('landing page language', () => {
  it('serves Chinese and English', () => {
    expect(isLandingPageLanguage('zhCN')).toBe(true)
    expect(isLandingPageLanguage('zhTW')).toBe(true)
    expect(isLandingPageLanguage('en')).toBe(true)
    expect(landingPageLanguage('zhCN')).toBe('zhCN')
    expect(landingPageLanguage('zhTW')).toBe('zhTW')
    expect(landingPageLanguage('en')).toBe('en')
  })

  it('falls back to English for locales the page is not written in', () => {
    // These have machine translations of the landing copy. Rendering them is
    // worse than rendering English, so the page never serves them.
    for (const locale of ['fr', 'ja', 'ru', 'vi', 'de', 'ko']) {
      expect(isLandingPageLanguage(locale)).toBe(false)
      expect(landingPageLanguage(locale)).toBe('en')
    }
  })

  it('falls back to English when the language is unknown', () => {
    expect(landingPageLanguage(undefined)).toBe('en')
    expect(landingPageLanguage(null)).toBe('en')
    expect(landingPageLanguage('')).toBe('en')
  })
})
