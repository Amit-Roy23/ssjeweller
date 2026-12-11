'use client'

import * as React from 'react'
import { Input } from '@/components/ui/input'

/**
 * Decimal input for weights, rates and money.
 * - Plain text field (inputMode="decimal"): no spinner arrows and no mouse-wheel changes,
 *   which used to nudge values by 0.001 and turn 136.99 into 136.989.
 * - Keeps exactly what was typed ("100.", "0.25") and limits decimals (3 for grams, 2 for ₹/%).
 */
export function DecimalInput({ value, onValueChange, decimals = 3, max, className, ...rest }: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'type' | 'max'> & {
  value: number
  onValueChange: (v: number) => void
  decimals?: number
  max?: number
}) {
  const toText = (v: number) => (v ? String(Number(v.toFixed(decimals))) : '')
  const [text, setText] = React.useState(toText(value))
  const [synced, setSynced] = React.useState(value)
  if (value !== synced) {
    // value changed from outside (reset / defaults) — resync the shown text
    setSynced(value)
    if ((parseFloat(text) || 0) !== value) setText(toText(value))
  }
  const pattern = decimals > 0 ? new RegExp(`^\\d*(\\.\\d{0,${decimals}})?$`) : /^\d*$/
  return (
    <Input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      value={text}
      onChange={(e) => {
        const raw = e.target.value.replace(/,/g, '.').replace(/\s/g, '')
        if (!pattern.test(raw)) return // ignore letters, a second dot, extra decimals
        let v = raw === '' || raw === '.' ? 0 : parseFloat(raw)
        if (max != null && v > max) return
        if (!Number.isFinite(v)) v = 0
        setText(raw)
        setSynced(v)
        onValueChange(v)
      }}
      className={className}
      {...rest}
    />
  )
}

/**
 * Enter moves focus to the next field in a form (Shift+Enter keeps a newline in text areas).
 * Attach to a container with onKeyDownCapture={enterToNextField}. A dropdown trigger moves on
 * as well — open dropdowns with Space or the arrow keys. The last field moves to the
 * element marked data-enter-submit (the save button), so one more Enter saves.
 */
export function enterToNextField(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
  const target = e.target as HTMLElement
  if (target.closest('[role="listbox"]')) return // choosing an option in an open dropdown
  if (target.tagName === 'BUTTON' && target.getAttribute('role') !== 'combobox') return // normal buttons click
  const root = e.currentTarget
  const fields = Array.from(
    root.querySelectorAll<HTMLElement>('input:not([type=hidden]):not([disabled]), textarea:not([disabled]), button[role="combobox"]:not([disabled]), [data-enter-submit]'),
  ).filter((el) => el.offsetParent !== null && el.tabIndex !== -1)
  const idx = fields.indexOf(target)
  if (idx === -1) return
  e.preventDefault()
  e.stopPropagation()
  const next = fields[idx + 1]
  if (next) next.focus()
}
