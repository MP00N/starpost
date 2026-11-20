import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ThemeCustomizationProvider } from '../theme-customization-provider'

function Probe() {
  return <span data-testid='probe'>ok</span>
}

describe('theme preset lands on <body>', () => {
  it('writes starpost when nothing has been stored', async () => {
    localStorage.clear()
    document.body.removeAttribute('data-theme-preset')
    render(
      <ThemeCustomizationProvider>
        <Probe />
      </ThemeCustomizationProvider>
    )
    expect(screen.getByTestId('probe')).toBeTruthy()
    await waitFor(() => {
      expect(document.body.getAttribute('data-theme-preset')).toBe('starpost')
    })
  })

  it('upgrades a stored legacy "default" to the shipped preset', async () => {
    localStorage.setItem('newapi:theme:v1:preset', 'default')
    document.body.removeAttribute('data-theme-preset')
    render(
      <ThemeCustomizationProvider>
        <Probe />
      </ThemeCustomizationProvider>
    )
    await waitFor(() => {
      expect(document.body.getAttribute('data-theme-preset')).toBe('starpost')
    })
  })

  it('keeps an explicit non-default choice', async () => {
    localStorage.setItem('newapi:theme:v1:preset', 'anthropic')
    document.body.removeAttribute('data-theme-preset')
    render(
      <ThemeCustomizationProvider>
        <Probe />
      </ThemeCustomizationProvider>
    )
    await waitFor(() => {
      expect(document.body.getAttribute('data-theme-preset')).toBe('anthropic')
    })
  })
})
