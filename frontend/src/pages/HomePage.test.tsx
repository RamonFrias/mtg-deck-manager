import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HomePage } from '@/pages/HomePage'
import { renderWithProviders } from '@/test/render'

describe('HomePage', () => {
  it('mostra que a API está no ar', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok', version: '0.1.0' }), { status: 200 }),
    )

    renderWithProviders(<HomePage />)

    expect(await screen.findByText('API no ar (versão 0.1.0).')).toBeInTheDocument()
  })

  it('avisa quando a API está fora do ar', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 503 }))

    renderWithProviders(<HomePage />)

    expect(await screen.findByText(/API fora do ar/)).toBeInTheDocument()
  })
})
