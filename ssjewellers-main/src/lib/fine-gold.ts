/**
 * Fine-gold (touch + wastage) billing math — shared by the bill form (client)
 * and SalesService (server) so the preview always equals the saved invoice.
 *
 *   Fine Wt = Net Wt × (Touch % + Wastage %)
 *   e.g.  100.250 g × (92% + 3%) = 100.250 × 95% = 95.238 g fine
 *   Metal value = Fine Wt × fine (24K) rate per gram
 *
 * Weights are integer milligrams, money integer paise, percentages basis points
 * (1% = 100 bps). No floating point in the calculation itself.
 */

export const MAX_TOUCH_BPS = 10000 // 100%
export const MAX_WASTAGE_BPS = 5000 // 50%

const STANDARD_TOUCH: Record<string, number> = {
  '24K': 99.9,
  '22K': 91.6,
  '20K': 83.3,
  '18K': 75,
  '14K': 58.5,
  '925': 92.5,
  'PT950': 95,
}

/** Default touch % for a purity label (22K → 91.6). */
export function defaultTouchPercent(purity?: string | null): number {
  const key = (purity || '').trim().toUpperCase()
  if (STANDARD_TOUCH[key] != null) return STANDARD_TOUCH[key]
  const karat = key.match(/^(\d{1,2})\s*K/)
  if (karat) return Math.round((Number(karat[1]) / 24) * 10000) / 100
  return 91.6
}

/** Percent (e.g. 91.6) → basis points (9160). */
export function percentToBps(percent: number): number {
  if (!Number.isFinite(percent)) return 0
  return Math.round(percent * 100)
}

/** Fine weight (mg) = netWeightMg × (touch + wastage) / 100%, rounded half-up. */
export function fineWeightMg(netWeightMg: bigint, touchBps: number, wastageBps: number): bigint {
  const totalBps = BigInt(Math.max(0, touchBps) + Math.max(0, wastageBps))
  return (netWeightMg * totalBps + 5000n) / 10000n
}

/** Metal value (paise) = fine mg × rate paise per gram / 1000, rounded half-up. */
export function fineMetalValuePaise(fineMg: bigint, ratePaisePerGram: bigint): bigint {
  return (fineMg * ratePaisePerGram + 500n) / 1000n
}

export interface FineLineInput {
  netWeightMg: bigint
  touchBps: number
  wastageBps: number
  ratePaisePerGram: bigint
  makingAmountPaise?: bigint
  stoneAmountPaise?: bigint
  otherChargesPaise?: bigint
  discountPaise?: bigint
  gstRateBps?: number
  quantity?: number
}

/** Full line calculation — identical formula to SalesService.calculateLineItem. */
export function calculateFineLine(input: FineLineInput) {
  const quantity = input.quantity ?? 1
  const fineMg = fineWeightMg(input.netWeightMg, input.touchBps, input.wastageBps)
  const metalValuePaise = fineMetalValuePaise(fineMg, input.ratePaisePerGram)
  const single =
    metalValuePaise +
    (input.makingAmountPaise ?? 0n) +
    (input.stoneAmountPaise ?? 0n) +
    (input.otherChargesPaise ?? 0n)
  const subtotalPaise = single * BigInt(quantity)
  const discount = input.discountPaise ?? 0n
  const taxable = subtotalPaise > discount ? subtotalPaise - discount : 0n
  const gstAmountPaise = (taxable * BigInt(input.gstRateBps ?? 300)) / 10000n
  return {
    fineWeightMg: fineMg,
    metalValuePaise,
    subtotalPaise,
    gstAmountPaise,
    totalPaise: taxable + gstAmountPaise,
  }
}

/** Gold received as payment: weight × touch = fine; value = fine × 24K rate. */
export function goldPaymentValue(weightMg: bigint, touchBps: number, ratePaisePerGram: bigint) {
  const fineMg = fineWeightMg(weightMg, touchBps, 0)
  return { fineMg, valuePaise: fineMetalValuePaise(fineMg, ratePaisePerGram) }
}

/** "1,234.567 g" — weights always shown to the milligram. */
export function formatGrams(grams: number, digits = 3): string {
  const g = Number.isFinite(grams) ? grams : 0
  return `${g.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })} g`
}
