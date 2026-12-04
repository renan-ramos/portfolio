import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendContact } from './send-contact'

const form = () => {
  const data = new FormData()
  data.set('name', 'Ana')
  data.set('email', 'ana@example.com')
  data.set('message', 'Hi')
  return data
}

describe('sendContact', () => {
  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 're_test')
    vi.stubEnv('RESEND_FROM_EMAIL', 'from@example.com')
    vi.stubEnv('RESEND_TO_EMAIL', 'to@example.com')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('writes the subject in the given locale', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetch)

    expect(await sendContact(form(), 'br')).toBe(true)
    expect(JSON.parse(fetch.mock.calls[0][1].body).subject).toBe(
      'Contato pelo portfólio: Ana'
    )
  })

  it('rejects an unknown locale without sending', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    expect(await sendContact(form(), '../package')).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('fails and logs when Resend is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('fetch failed'))
    )
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(await sendContact(form(), 'en')).toBe(false)
    expect(log).toHaveBeenCalledWith(
      'Resend unreachable',
      expect.any(TypeError)
    )
  })

  it('fails without sending when a Resend variable is missing', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('RESEND_TO_EMAIL', '')

    expect(await sendContact(form(), 'en')).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })
})
