'use client'

import type { FormEvent, ReactNode } from 'react'
import { useState, useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { z } from 'zod'
import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger
} from '@ui-sdk/react/drawer'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Textarea } from '@ui-sdk/react/textarea'
import { cn } from '@/lib/utils'
import { createContactSchema } from './contact-schema'
import { sendContact } from './send-contact'

const inputClassName =
  'focus-visible:border-primary h-auto bg-transparent px-3 py-2 text-base outline-none'
const labelClassName = 'text-sm font-normal'
const errorClassName = 'text-destructive text-sm'

type ContactDrawerProps = {
  className?: string
  children: ReactNode
}

export const ContactDrawer = ({ className, children }: ContactDrawerProps) => {
  const t = useTranslations('contact')
  const tErrors = useTranslations('contact.errors')
  const locale = useLocale()
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({})

  const [status, setStatus] = useState<'sent' | 'failed'>()
  const [pending, startTransition] = useTransition()
  // ui-sdk inputs keep their own state, so a native form.reset() doesn't clear them
  const [formKey, setFormKey] = useState(0)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    const formData = new FormData(event.currentTarget)
    const result = createContactSchema({
      required: tErrors('required'),
      invalidEmail: tErrors('invalidEmail'),
      tooLong: tErrors('tooLong')
    }).safeParse(Object.fromEntries(formData))

    setStatus(undefined)
    if (!result.success) {
      return setErrors(z.flattenError(result.error).fieldErrors)
    }

    setErrors({})
    startTransition(async () => {
      const ok = await sendContact(formData, locale).catch(() => false)
      if (ok) setFormKey((key) => key + 1)
      setStatus(ok ? 'sent' : 'failed')
    })
  }

  return (
    <Drawer onOpenChangeComplete={(open) => !open && setStatus(undefined)}>
      <DrawerTrigger className={className}>{children}</DrawerTrigger>
      <DrawerBackdrop className="bg-black/80" />
      <DrawerContent className="bg-background max-h-[85vh] max-w-none gap-0 border-x-0 p-0 shadow-none">
        <div
          aria-hidden
          className="bg-muted mx-auto mt-4 h-2 w-25 shrink-0 rounded-full"
        />
        <div className="flex flex-col gap-1.5 p-4 text-center sm:text-left">
          <DrawerTitle className="text-foreground text-base font-semibold tracking-tight">
            {t('title')}
          </DrawerTitle>
          <DrawerDescription className="text-muted-foreground m-0 text-sm">
            {t('description')}
          </DrawerDescription>
        </div>
        <form
          noValidate
          onSubmit={submit}
          className="flex flex-col gap-4 p-4 pb-8 font-mono text-sm"
        >
          {/* Only the fields remount, so the focused button and the live status region survive a send */}
          <div key={formKey} className="contents">
            <Field name="name" invalid={!!errors.name}>
              <FieldLabel className={labelClassName}>{t('name')}</FieldLabel>
              <Input required className={inputClassName} />
              {errors.name && (
                <FieldError match className={errorClassName}>
                  {errors.name[0]}
                </FieldError>
              )}
            </Field>
            <Field name="email" invalid={!!errors.email}>
              <FieldLabel className={labelClassName}>{t('email')}</FieldLabel>
              <Input type="email" required className={inputClassName} />
              {errors.email && (
                <FieldError match className={errorClassName}>
                  {errors.email[0]}
                </FieldError>
              )}
            </Field>
            <Field name="message" invalid={!!errors.message}>
              <FieldLabel className={labelClassName}>{t('message')}</FieldLabel>
              <Textarea rows={5} required className={inputClassName} />
              {errors.message && (
                <FieldError match className={errorClassName}>
                  {errors.message[0]}
                </FieldError>
              )}
            </Field>
          </div>
          <button
            type="submit"
            // aria-disabled instead of disabled, which would blur the focused button
            aria-disabled={pending}
            className="bg-primary text-primary-foreground min-h-12 px-6 font-bold hover:opacity-90 aria-disabled:opacity-50"
          >
            {pending ? t('sending') : t('send')}
          </button>
          {/* Stays mounted so screen readers announce the result; empty:-mt-4 cancels the form gap meanwhile */}
          <p
            role="status"
            className={cn(
              'empty:-mt-4',
              status === 'failed' ? errorClassName : 'text-sm'
            )}
          >
            {status === 'sent' && t('sent')}
            {status === 'failed' && tErrors('sendFailed')}
          </p>
        </form>
      </DrawerContent>
    </Drawer>
  )
}
