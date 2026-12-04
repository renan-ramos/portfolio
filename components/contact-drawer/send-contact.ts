'use server'

import { createTranslator } from 'next-intl'
import { locales } from '@/i18n/routing'
import { createContactSchema } from './contact-schema'

// Messages only matter on the client; the server just needs pass/fail
const schema = createContactSchema({
  required: 'required',
  invalidEmail: 'invalidEmail',
  tooLong: 'tooLong'
})

export const sendContact = async (formData: FormData, locale: string) => {
  const result = schema.safeParse(Object.fromEntries(formData))
  // locale comes from the client and picks the dictionary file, so only known ones pass
  if (!result.success || !locales.some((known) => known === locale)) {
    return false
  }

  const { RESEND_API_KEY, RESEND_FROM_EMAIL, RESEND_TO_EMAIL } = process.env
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || !RESEND_TO_EMAIL) {
    console.error(
      'Contact form needs RESEND_API_KEY, RESEND_FROM_EMAIL and RESEND_TO_EMAIL'
    )
    return false
  }

  const t = createTranslator({
    locale,
    messages: (await import(`@/dictionaries/${locale}.json`)).default,
    namespace: 'contact'
  })

  const { name, email, message } = result.data
  let response: Response
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // Fail fast so the visitor isn't left on "Sending…" while Resend hangs
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        // The domain must stay verified in Resend or every send fails
        from: `Portfolio <${RESEND_FROM_EMAIL}>`,
        to: RESEND_TO_EMAIL,
        reply_to: email,
        subject: t('subject', { name }),
        text: message
      })
    })
  } catch (error) {
    console.error('Resend unreachable', error)
    return false
  }

  if (!response.ok) console.error('Resend failed', await response.text())
  return response.ok
}
