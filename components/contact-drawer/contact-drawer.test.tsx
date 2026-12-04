import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContactDrawer } from './contact-drawer'

vi.mock('next-intl', () => ({
  useLocale: () => 'br',
  useTranslations: (namespace: string) => (key: string) =>
    namespace === 'contact.errors' ? `error:${key}` : key
}))

const sendContact = vi.hoisted(() => vi.fn())
vi.mock('./send-contact', () => ({ sendContact }))

describe('ContactDrawer', () => {
  beforeEach(() => sendContact.mockReset())

  it('shows each field error only after a failed submit', async () => {
    const user = userEvent.setup()
    render(<ContactDrawer>Open</ContactDrawer>)

    await user.click(screen.getByRole('button', { name: 'Open' }))
    const name = await screen.findByRole('textbox', { name: 'name' })
    expect(screen.queryByText('error:required')).toBeNull()
    expect(name.getAttribute('aria-invalid')).toBeNull()

    await user.type(screen.getByRole('textbox', { name: 'email' }), 'nope')
    await user.click(screen.getByRole('button', { name: 'send' }))

    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(name.getAttribute('aria-describedby')).toBeTruthy()
    expect(screen.getAllByText('error:required')).toHaveLength(2)
    expect(screen.getByText('error:invalidEmail')).toBeTruthy()
    expect(sendContact).not.toHaveBeenCalled()
  })

  it('sends a valid message and reports the result', async () => {
    const user = userEvent.setup()
    sendContact.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    render(<ContactDrawer>Open</ContactDrawer>)

    await user.click(screen.getByRole('button', { name: 'Open' }))
    const status = () => document.querySelector('form [role="status"]')
    const fill = async () => {
      await user.type(
        await screen.findByRole('textbox', { name: 'name' }),
        'Ana'
      )
      await user.type(
        screen.getByRole('textbox', { name: 'email' }),
        'ana@example.com'
      )
      await user.type(screen.getByRole('textbox', { name: 'message' }), 'Hi')
      await user.click(screen.getByRole('button', { name: 'send' }))
    }

    await fill()
    const region = status()
    expect(await screen.findByText('sent')).toBe(region)
    // The live region and the focused button must survive the send for screen readers and keyboards
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'send' })
    )
    expect(
      (screen.getByRole('textbox', { name: 'name' }) as HTMLInputElement).value
    ).toBe('')
    expect(sendContact.mock.calls[0][0].get('email')).toBe('ana@example.com')
    expect(sendContact.mock.calls[0][1]).toBe('br')

    await fill()
    expect(await screen.findByText('error:sendFailed')).toBe(region)

    // A reopened drawer starts without the previous result
    await user.keyboard('{Escape}')
    await waitFor(() => expect(status()).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await waitFor(() => expect(status()?.textContent).toBe(''))
  })
})
