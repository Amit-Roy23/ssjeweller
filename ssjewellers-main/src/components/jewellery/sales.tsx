'use client'

import * as React from 'react'
import {
  Plus, Search, ReceiptIndianRupee, Trash2, Eye, Printer, Gem, X, Download, Loader2,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatCurrency, formatDateTime, formatDate, formatCompact } from '@/lib/store'
import { PAYMENT_OPTIONS, type Sale, type SaleItem, type PaymentMode, type Product, type Customer } from '@/lib/types'
import { StatusBadge } from './status-badge'
import {
  useSales,
  useCreateSale,
  useCancelSale,
  useRecordPayment,
  useCustomers,
  useCreateCustomer,
  useProducts,
  useSettings,
  useAuthMe,
} from '@/lib/hooks/use-erp-queries'
import { toast } from 'sonner'
import { DecimalInput, enterToNextField } from './decimal-input'
import { calculateFineLine, defaultTouchPercent, percentToBps, goldPaymentValue, formatGrams } from '@/lib/fine-gold'

const PAGE_SIZE = 8

export function SalesView() {
  const [tab, setTab] = React.useState<'sales' | 'payments'>('sales')
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('ALL')
  const [page, setPage] = React.useState(1)
  const [newOpen, setNewOpen] = React.useState(false)
  const [viewSaleId, setViewSaleId] = React.useState<string | null>(null)
  const [cancelId, setCancelId] = React.useState<string | null>(null)
  const [cancelReason, setCancelReason] = React.useState('Customer returned/cancelled order')
  const [paySaleId, setPaySaleId] = React.useState<string | null>(null)

  const { data: salesData, isLoading: loadingSales } = useSales({
    search: search || undefined,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    page,
    limit: PAGE_SIZE,
  })

  const { data: customersData, isLoading: loadingCustomers, error: customersError } = useCustomers()
  const { data: productsData } = useProducts({ inStock: true })
  const { data: settingsData } = useSettings()
  const { data: authData } = useAuthMe()

  const createSaleMutation = useCreateSale()
  const cancelSaleMutation = useCancelSale()
  const recordPaymentMutation = useRecordPayment()

  const currency = settingsData?.settings?.currency || '₹'
  const defaultGoldRate = Number(settingsData?.settings?.defaultGoldRate24K || 7250)
  const currentUser = authData?.user
  const customers: Customer[] = (customersData?.customers || []).map((c: any) => ({
    id: c.id,
    customerId: c.customerId,
    name: c.name,
    phone: c.phone,
    email: c.email,
    address: c.address,
    city: c.city,
    pincode: c.pincode,
    gstin: c.gstin,
    pan: c.pan,
    totalPurchase: Number(c.totalPurchasePaise || 0) / 100,
    totalPaid: Number(c.totalPaidPaise || 0) / 100,
    totalDue: Number(c.totalDuePaise || 0) / 100,
    totalBills: Number(c.totalBills || 0),
    fineBalance: Number(c.fineBalanceMg || 0) / 1000,
    createdAt: c.createdAt,
  }))

  const products: Product[] = (productsData?.products || []).map((p: any) => ({
    id: p.id,
    productCode: p.productCode,
    barcode: p.barcode,
    name: p.name,
    category: p.category?.name || p.category || 'General',
    metal: p.metal || 'GOLD',
    purity: p.purity || '22K',
    grossWeight: Number(p.grossWeightMg || 0) / 1000,
    netWeight: Number(p.netWeightMg || 0) / 1000,
    stoneWeight: Number(p.stoneWeightMg || 0) / 1000,
    wastage: Number(p.wastageMg || 0) / 1000,
    makingCharge: Number(p.makingChargePaise || 0) / 100,
    otherCharges: Number(p.otherChargesPaise || 0) / 100,
    costPrice: Number(p.costPricePaise || 0) / 100,
    sellingPrice: Number(p.sellingPricePaise || 0) / 100,
    gstRate: Number(p.gstRateBps || 300) / 100,
    stock: Number(p.stock || 0),
    hsnCode: p.hsnCode || '7113',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }))

  const sales: Sale[] = (salesData?.sales || []).map((s: any) => ({
    id: s.id,
    invoiceNo: s.invoiceNo,
    customerId: s.customerId,
    customerName: s.customerName,
    customerPhone: s.customerPhone,
    customerAddress: s.customerAddress || undefined,
    customerGstin: s.customerGstin || undefined,
    items: (s.items || []).map((it: any) => ({
      productId: it.productId,
      productCode: it.productCode || undefined,
      name: it.name,
      hsn: it.hsn,
      metal: it.metal,
      purity: it.purity,
      grossWeight: Number(it.grossWeightMg || 0) / 1000,
      netWeight: Number(it.netWeightMg || 0) / 1000,
      stoneWeight: Number(it.stoneWeightMg || 0) / 1000,
      rate: Number(it.ratePaisePerGram || 0) / 100,
      makingAmount: Number(it.makingAmountPaise || 0) / 100,
      stoneAmount: Number(it.stoneAmountPaise || 0) / 100,
      otherCharges: Number(it.otherChargesPaise || 0) / 100,
      subtotal: Number(it.subtotalPaise || 0) / 100,
      discount: Number(it.discountPaise || 0) / 100,
      gstRate: Number(it.gstRateBps || 0) / 100,
      gstAmount: Number(it.gstAmountPaise || 0) / 100,
      total: Number(it.totalPaise || 0) / 100,
      quantity: it.quantity || 1,
      touch: it.touchBps != null ? Number(it.touchBps) / 100 : undefined,
      wastage: it.wastageBps != null ? Number(it.wastageBps) / 100 : undefined,
      fineWeight: it.fineWeightMg != null ? Number(it.fineWeightMg) / 1000 : undefined,
    })),
    subtotal: Number(s.subtotalPaise || 0) / 100,
    totalMaking: Number(s.totalMakingPaise || 0) / 100,
    totalStone: Number(s.totalStonePaise || 0) / 100,
    totalOther: Number(s.totalOtherPaise || 0) / 100,
    totalDiscount: Number(s.totalDiscountPaise || 0) / 100,
    totalGst: Number(s.totalGstPaise || 0) / 100,
    grandTotal: Number(s.grandTotalPaise || 0) / 100,
    paidAmount: Number(s.paidAmountPaise || 0) / 100,
    dueAmount: Number(s.dueAmountPaise || 0) / 100,
    paymentMode: s.paymentMode,
    status: s.status,
    oldGoldAdjustment: Number(s.oldGoldAdjustmentPaise || 0) / 100,
    billingMode: s.billingMode === 'WEIGHT' ? 'WEIGHT' : 'CASH',
    totalFine: Number(s.totalFineMg || 0) / 1000,
    fineDue: Number(s.fineDueMg || 0) / 1000,
    goldReceivedFine: Number(s.goldReceivedFineMg || 0) / 1000,
    openingAmount: Number(s.openingAmountPaise || 0) / 100,
    openingFine: Number(s.openingFineMg || 0) / 1000,
    goldReceived: (s.payments || []).reduce((sum: number, p: any) => sum + (p.status !== 'CANCELLED' && p.goldFineWeightMg ? Number(p.goldFineWeightMg) / 1000 : 0), 0),
    branch: s.branch || 'Main Branch',
    billedBy: s.billedBy?.name || 'Admin',
    createdAt: s.createdAt,
  }))

  const viewSale = viewSaleId ? sales.find((s) => s.id === viewSaleId) || null : null
  const paySale = paySaleId ? sales.find((s) => s.id === paySaleId) || null : null

  const allPayments = (salesData?.sales || []).flatMap((s: any) =>
    (s.payments || []).map((p: any) => ({
      id: p.id,
      paymentId: p.paymentId || p.id,
      invoiceNo: s.invoiceNo,
      customerName: s.customerName,
      amount: Number(p.amountPaise || 0) / 100,
      paymentMode: p.paymentMode,
      goldWeight: p.goldWeightMg != null ? Number(p.goldWeightMg) / 1000 : undefined,
      goldTouch: p.goldTouchBps != null ? Number(p.goldTouchBps) / 100 : undefined,
      goldFine: p.goldFineWeightMg != null ? Number(p.goldFineWeightMg) / 1000 : undefined,
      reference: p.transactionId || undefined,
      date: p.paymentDate || p.date || p.createdAt,
      receivedBy: p.receivedByName || 'Admin',
    }))
  )

  const pagination = salesData?.pagination || { totalCount: sales.length, totalPages: 1 }
  const totalPages = Math.max(1, pagination.totalPages || 1)

  const stats = {
    today: sales.filter((s) => new Date(s.createdAt) >= new Date(new Date().setHours(0, 0, 0, 0))).reduce((sum, s) => sum + s.grandTotal, 0),
    month: sales.filter((s) => new Date(s.createdAt) >= new Date(new Date().getFullYear(), new Date().getMonth(), 1)).reduce((sum, s) => sum + s.grandTotal, 0),
    unpaid: sales.reduce((sum, s) => sum + s.dueAmount, 0),
    count: pagination.totalCount || sales.length,
  }

  const handleCancel = async () => {
    if (!cancelId) return
    try {
      await cancelSaleMutation.mutateAsync({ id: cancelId, reason: cancelReason })
      toast.success('Sale bill cancelled and stock restored')
      setCancelId(null)
    } catch (err: any) {
      toast.error(err.message || 'Error cancelling sale')
    }
  }

  const handleCreateSale = async (data: any) => {
    try {
      const payload = {
        customerId: data.customerId,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerAddress: data.customerAddress || null,
        customerGstin: data.customerGstin || null,
        paymentMode: data.paymentMode || 'CASH',
        paidAmountPaise: Math.round((data.paidAmount || 0) * 100),
        goldPayment: data.goldPayment || null,
        paymentRef: data.paymentRef || null,
        billingMode: data.billingMode || 'CASH',
        oldGoldAdjustmentPaise: Math.round((data.oldGoldAdjustment || 0) * 100),
        branch: data.branch || 'Main Branch',
        items: data.items.map((it: any) => ({
          productId: it.productId || null,
          productCode: it.productCode || null,
          name: it.name,
          hsn: it.hsn || '7113',
          metal: it.metal || 'GOLD',
          purity: it.purity || '22K',
          grossWeightMg: Math.round((it.grossWeight || 0) * 1000),
          netWeightMg: Math.round((it.netWeight || 0) * 1000),
          stoneWeightMg: Math.round((it.stoneWeight || 0) * 1000),
          ratePaisePerGram: Math.round((it.rate || 0) * 100),
          makingAmountPaise: Math.round((it.makingAmount || 0) * 100),
          stoneAmountPaise: Math.round((it.stoneAmount || 0) * 100),
          otherChargesPaise: Math.round((it.otherCharges || 0) * 100),
          discountPaise: Math.round((it.discount || 0) * 100),
          gstRateBps: Math.round((it.gstRate ?? 3) * 100),
          quantity: it.quantity || 1,
          touchBps: it.touch != null ? percentToBps(it.touch) : null,
          wastageBps: it.touch != null ? percentToBps(it.wastage || 0) : null,
        })),
      }

      const res = await createSaleMutation.mutateAsync(payload)
      toast.success(`Bill ${res.sale?.invoiceNo || 'created'} generated successfully`)
      setNewOpen(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create bill')
    }
  }

  const handleRecordPayment = async (amount: number, mode: PaymentMode, ref: string, gold: GoldPaymentPayload | null) => {
    if (!paySale) return
    try {
      await recordPaymentMutation.mutateAsync({
        saleId: paySale.id,
        data: {
          amountPaise: Math.round(amount * 100),
          paymentMode: mode,
          gold,
          transactionId: ref || null,
          remarks: `Payment for bill ${paySale.invoiceNo}`,
        },
      })
      toast.success('Payment recorded successfully')
      setPaySaleId(null)
    } catch (err: any) {
      toast.error(err.message || 'Error recording payment')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2"><ReceiptIndianRupee className="h-5 w-5 text-primary" /> Sales &amp; Billing</h2>
          <p className="text-sm text-muted-foreground mt-0.5">{stats.count} bills · {formatCompact(stats.month, currency)} this month</p>
        </div>
        <Button onClick={() => setNewOpen(true)}><Plus className="h-4 w-4 mr-1.5" /> New Bill</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card><CardContent className="p-3"><p className="text-[11px] text-muted-foreground">Today&apos;s Sales</p><p className="text-base md:text-lg font-bold mt-0.5">{formatCompact(stats.today, currency)}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[11px] text-muted-foreground">This Month</p><p className="text-base md:text-lg font-bold mt-0.5">{formatCompact(stats.month, currency)}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[11px] text-muted-foreground">Unpaid Balance</p><p className="text-base md:text-lg font-bold mt-0.5 text-rose-600 dark:text-rose-400">{formatCompact(stats.unpaid, currency)}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[11px] text-muted-foreground">Total Bills</p><p className="text-base md:text-lg font-bold mt-0.5">{stats.count}</p></CardContent></Card>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'sales' | 'payments')}>
        <TabsList className="grid grid-cols-2 w-full max-w-md">
          <TabsTrigger value="sales">Bills</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>

        <TabsContent value="sales" className="space-y-3 mt-3">
          <Card><CardContent className="p-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input placeholder="Search invoice, customer, phone…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} className="pl-9" />
              </div>
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="PAID">Paid</SelectItem>
                  <SelectItem value="PARTIAL">Partial</SelectItem>
                  <SelectItem value="DUE">Due</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent></Card>

          {loadingSales ? (
            <Card><CardContent className="py-12 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" /><p className="text-sm text-muted-foreground mt-2">Loading sales bills...</p></CardContent></Card>
          ) : sales.length === 0 ? (
            <Card><CardContent className="py-12 text-center"><ReceiptIndianRupee className="h-12 w-12 mx-auto text-muted-foreground/50" /><p className="text-sm text-muted-foreground mt-3">No bills found</p></CardContent></Card>
          ) : (
            <div className="space-y-2">
              {sales.map((s) => (
                <Card key={s.id} className="hover:shadow-sm transition-shadow">
                  <CardContent className="p-3 md:p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm">{s.invoiceNo}</p>
                          <StatusBadge status={s.status} />
                          <Badge variant="outline" className="text-[10px]">{paymentModeLabel(s.paymentMode)}</Badge>
                        </div>
                        <p className="text-sm mt-0.5 truncate">{s.customerName}</p>
                        <p className="text-[11px] text-muted-foreground">{s.customerPhone} · {formatDateTime(s.createdAt)} · {s.items.length} item(s)</p>
                      </div>
                      <div className="text-right shrink-0">
                        <SaleGmCash sale={s} currency={currency} />
                        <div className="flex justify-end gap-1 mt-1">
                          {(s.dueAmount > 0 || (s.fineDue ?? 0) > 0) && s.status !== 'CANCELLED' && (
                            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setPaySaleId(s.id)}>Payment</Button>
                          )}
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setViewSaleId(s.id)}><Eye className="h-3.5 w-3.5" /></Button>
                          {s.status !== 'CANCELLED' && (
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setCancelId(s.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Page {page} of {totalPages}</p>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="payments" className="mt-3">
          <Card><CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left font-medium px-3 py-2">Payment ID</th>
                    <th className="text-left font-medium px-3 py-2">Invoice</th>
                    <th className="text-left font-medium px-3 py-2">Customer</th>
                    <th className="text-right font-medium px-3 py-2">Gold (gm)</th>
                    <th className="text-right font-medium px-3 py-2">Amount (₹)</th>
                    <th className="text-left font-medium px-3 py-2">Mode</th>
                    <th className="text-left font-medium px-3 py-2">Date</th>
                    <th className="text-left font-medium px-3 py-2">Received By</th>
                  </tr>
                </thead>
                <tbody>
                  {allPayments.length === 0 ? (
                    <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">No payments recorded</td></tr>
                  ) : allPayments.map((p) => (
                    <tr key={p.id} className="border-b border-border last:border-0">
                      <td className="px-3 py-2 font-medium">{p.paymentId}</td>
                      <td className="px-3 py-2 text-xs">{p.invoiceNo ?? '-'}</td>
                      <td className="px-3 py-2">{p.customerName}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {p.goldFine != null ? (
                          <>
                            <p className="font-semibold text-amber-600 dark:text-amber-400">{formatGrams(p.goldFine)}</p>
                            <p className="text-[10px] text-muted-foreground">{formatGrams(p.goldWeight ?? 0)} × {p.goldTouch}%</p>
                          </>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums font-semibold">{formatCurrency(p.amount, currency)}</td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className="text-[10px]">{paymentModeLabel(p.paymentMode)}</Badge>
                        {p.reference && <p className="text-[10px] text-muted-foreground mt-0.5">{p.reference}</p>}
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{formatDate(p.date)}</td>
                      <td className="px-3 py-2 text-xs">{p.receivedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      <NewBillDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        customers={customers}
        customersLoading={loadingCustomers}
        customersError={customersError ? (customersError as Error).message : null}
        products={products}
        currency={currency}
        defaultGoldRate={defaultGoldRate}
        isSaving={createSaleMutation.isPending}
        onSave={handleCreateSale}
      />

      <ViewBillDialog sale={viewSale} onClose={() => setViewSaleId(null)} currency={currency} />

      {paySale && (
        <PaymentDialog
          sale={paySale}
          onClose={() => setPaySaleId(null)}
          currency={currency}
          defaultGoldRate={defaultGoldRate}
          isSaving={recordPaymentMutation.isPending}
          onSave={handleRecordPayment}
        />
      )}

      <AlertDialog open={!!cancelId} onOpenChange={(o) => !o && setCancelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this bill?</AlertDialogTitle>
            <AlertDialogDescription>The bill will be marked as cancelled and inventory items will be returned to stock.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5 py-2">
            <Label>Cancellation Reason</Label>
            <Input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelSaleMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              disabled={cancelSaleMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelSaleMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Cancel Bill
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

const toMg = (g: number) => BigInt(Math.round((g || 0) * 1000))
const toPaise = (r: number) => BigInt(Math.round((r || 0) * 100))
const fmtG = (g: number) => `${g.toFixed(3)} g`
const fmtPct = (p: number) => `${Number(p.toFixed(2))}%`

/** Number input that keeps the typed text (no "0150.23" / lost-decimal glitches). */
function NumInput({ value, onValueChange, className, ...rest }: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> & {
  value: number
  onValueChange: (v: number) => void
}) {
  const [text, setText] = React.useState(value ? String(value) : '')
  const [synced, setSynced] = React.useState(value)
  if (value !== synced) {
    // value changed from outside (e.g. reset / product added) — resync the text
    setSynced(value)
    if ((parseFloat(text) || 0) !== value) setText(value ? String(value) : '')
  }
  return (
    <Input
      type="number"
      inputMode="decimal"
      placeholder="0"
      value={text}
      onChange={(e) => {
        const v = parseFloat(e.target.value) || 0
        setText(e.target.value)
        setSynced(v)
        onValueChange(v)
      }}
      className={className}
      {...rest}
    />
  )
}

type BillingMode = 'WEIGHT' | 'CASH'
const CASH_OPTIONS = PAYMENT_OPTIONS.filter((p) => p.value !== 'GOLD')
const signedG = (g: number) => `${g < 0 ? '-' : ''}${Math.abs(g).toFixed(3)}`

/**
 * New bill in the shop's "Rough Estimate" format.
 *
 *   Grs.Wt − Less (stones) = Net Wt;  Net Wt × @% (touch + wastage) = Fine
 *   Amount = making + HM (+ metal at the rate when settled in cash) (+ GST if ticked)
 *
 *   Gold account (default): the fine weight goes on the customer's gold account.
 *     Bal Weight = O/B weight + Fine − gold received (fine)      (+ = customer owes gold)
 *   Cash at rate: Fine × 24K rate is added to the amount instead.
 *     Bal Amount = O/B amount + Amount − received                 (+ = customer owes ₹)
 */
function NewBillDialog({ open, onOpenChange, customers, customersLoading, customersError, products, currency, defaultGoldRate, isSaving, onSave }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  customers: Customer[]
  customersLoading: boolean
  customersError: string | null
  products: Product[]
  currency: string
  defaultGoldRate: number
  isSaving: boolean
  onSave: (sale: any) => void
}) {
  const [customerId, setCustomerId] = React.useState('')
  const [items, setItems] = React.useState<SaleItem[]>([])
  const [goldRate, setGoldRate] = React.useState(defaultGoldRate)
  const [billingMode, setBillingMode] = React.useState<BillingMode>('WEIGHT')
  const [gstOn, setGstOn] = React.useState(false)
  const [cashMode, setCashMode] = React.useState<PaymentMode>('CASH')
  const [cashReceived, setCashReceived] = React.useState(0)
  const [paymentRef, setPaymentRef] = React.useState('')
  const [goldRecv, setGoldRecv] = React.useState({ weight: 0, touch: 91.6 })
  const [addingCustomer, setAddingCustomer] = React.useState(false)
  const createCustomer = useCreateCustomer()

  // Reset the form only when the dialog opens — not whenever the customer list refetches
  React.useEffect(() => {
    if (open) {
      setCustomerId('')
      setItems([])
      setGoldRate(defaultGoldRate)
      setBillingMode('WEIGHT')
      setGstOn(false)
      setCashMode('CASH')
      setCashReceived(0)
      setPaymentRef('')
      setGoldRecv({ weight: 0, touch: 91.6 })
      setAddingCustomer(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  React.useEffect(() => {
    if (open && !customerId && customers.length > 0) setCustomerId(customers[0].id)
  }, [open, customerId, customers])

  const customer = customers.find((c) => c.id === customerId)
  const isWeight = billingMode === 'WEIGHT'

  const handleQuickAddCustomer = async (data: { name: string; phone: string; address: string }) => {
    try {
      const res = await createCustomer.mutateAsync({ name: data.name, phone: data.phone, address: data.address || null })
      if (res.customer?.id) setCustomerId(res.customer.id)
      setAddingCustomer(false)
      toast.success(`Customer ${data.name} added`)
    } catch (err: any) {
      toast.error(err.message || 'Failed to add customer')
    }
  }

  const addItem = (productId: string) => {
    const p = products.find((x) => x.id === productId)
    if (!p) return
    if (items.some((i) => i.productId === p.id)) { toast.error('Product already added'); return }
    const gross = p.grossWeight || p.netWeight || 0
    const less = Math.max(0, Math.round((gross - (p.netWeight || gross)) * 1000) / 1000)
    const net = Math.round((gross - less) * 1000) / 1000
    // Product wastage is stored in grams — express it as % of net weight
    const wastage = net > 0 && p.wastage > 0 ? Math.round((p.wastage / net) * 10000) / 100 : 0
    setItems((arr) => [...arr, {
      productId: p.id,
      productCode: p.productCode,
      name: p.name,
      hsn: p.hsnCode || '7113',
      metal: p.metal || 'GOLD',
      purity: p.purity || '22K',
      grossWeight: gross,
      netWeight: net,
      stoneWeight: less,
      rate: goldRate,
      makingAmount: p.makingCharge,
      stoneAmount: 0,
      otherCharges: p.otherCharges,
      subtotal: 0,
      discount: 0,
      gstRate: 3,
      gstAmount: 0,
      total: 0,
      quantity: 1,
      touch: defaultTouchPercent(p.purity),
      wastage,
    }])
  }

  const removeItem = (i: number) => setItems((arr) => arr.filter((_, idx) => idx !== i))
  const updateItem = (i: number, patch: Partial<SaleItem>) => setItems((arr) => arr.map((it, idx) => {
    if (idx !== i) return it
    const next = { ...it, ...patch }
    // Net Wt = Grs.Wt − Less (in whole milligrams, so no float drift)
    if (patch.grossWeight != null || patch.stoneWeight != null) {
      next.netWeight = Math.max(0, Math.round(next.grossWeight * 1000) - Math.round((next.stoneWeight || 0) * 1000)) / 1000
    }
    return next
  }))

  // Same integer math as the server (src/lib/fine-gold.ts) so the preview equals the saved bill
  const lines = React.useMemo(() => items.map((it) => calculateFineLine({
    netWeightMg: toMg(it.netWeight),
    touchBps: percentToBps(it.touch ?? 0),
    wastageBps: percentToBps(it.wastage ?? 0),
    ratePaisePerGram: isWeight ? 0n : toPaise(goldRate),
    makingAmountPaise: toPaise(it.makingAmount),
    stoneAmountPaise: toPaise(it.stoneAmount),
    otherChargesPaise: toPaise(it.otherCharges),
    gstRateBps: gstOn ? 300 : 0,
  })), [items, goldRate, isWeight, gstOn])

  const goldFine = React.useMemo(() => {
    const w = toMg(goldRecv.weight)
    const t = percentToBps(goldRecv.touch)
    if (w <= 0n || t <= 0 || t > 10000) return { fine: 0, value: 0 }
    const r = goldPaymentValue(w, t, isWeight ? 0n : toPaise(goldRate))
    return { fine: Number(r.fineMg) / 1000, value: Number(r.valuePaise) / 100 }
  }, [goldRecv, goldRate, isWeight])

  const totals = React.useMemo(() => {
    const grsMg = items.reduce((s, it) => s + toMg(it.grossWeight), 0n)
    const netMg = items.reduce((s, it) => s + toMg(it.netWeight), 0n)
    const fineMg = lines.reduce((s, l) => s + l.fineWeightMg, 0n)
    const amtP = lines.reduce((s, l) => s + l.totalPaise, 0n)
    const gstP = lines.reduce((s, l) => s + l.gstAmountPaise, 0n)
    return { grs: Number(grsMg) / 1000, net: Number(netMg) / 1000, fine: Number(fineMg) / 1000, amt: Number(amtP) / 100, gst: Number(gstP) / 100 }
  }, [items, lines])

  const obAmount = customer?.totalDue ?? 0
  const obWeight = customer?.fineBalance ?? 0
  const receivedAmt = cashReceived + (isWeight ? 0 : goldFine.value)
  const balAmount = Math.round((obAmount + totals.amt - receivedAmt) * 100) / 100
  const balWeight = Math.round((obWeight + (isWeight ? totals.fine - goldFine.fine : 0)) * 1000) / 1000

  const itemError = items.find((it) =>
    !(it.netWeight > 0) || (it.stoneWeight || 0) >= it.grossWeight || !((it.touch ?? 0) > 0 && (it.touch ?? 0) <= 100) || (it.wastage ?? 0) < 0 || (it.wastage ?? 0) > 50,
  )
  const receivedTooMuch = receivedAmt > totals.amt + 0.001
  const goldIncomplete = goldRecv.weight > 0 && goldFine.fine <= 0
  const valid = items.length > 0 && !!customerId && (isWeight || goldRate > 0) && !itemError && !receivedTooMuch && !goldIncomplete

  const save = () => {
    if (!valid) return
    const hasGold = goldFine.fine > 0
    onSave({
      customerId,
      customerName: customer?.name ?? 'Customer',
      customerPhone: customer?.phone ?? '',
      customerAddress: customer?.address,
      customerGstin: customer?.gstin,
      billingMode,
      items: items.map((it) => ({ ...it, rate: isWeight ? 0 : goldRate, quantity: 1, gstRate: gstOn ? 3 : 0 })),
      paidAmount: cashReceived,
      paymentMode: !hasGold || cashReceived > 0 ? cashMode : 'GOLD',
      paymentRef: cashReceived > 0 && needsReference(cashMode) ? paymentRef : null,
      goldPayment: hasGold
        ? { weightMg: Math.round(goldRecv.weight * 1000), touchBps: percentToBps(goldRecv.touch), ratePaisePerGram: isWeight ? 0 : Math.round(goldRate * 100) }
        : null,
      oldGoldAdjustment: 0,
    })
  }

  const today = new Date().toLocaleDateString('en-GB')

  return (
    <Dialog open={open} onOpenChange={(o) => !isSaving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-5xl max-h-[94vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Bill — Rough Estimate</DialogTitle>
          <DialogDescription>Grs.Wt − Less = Net Wt · Net Wt × @% (touch + wastage) = Fine</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-1" onKeyDownCapture={enterToNextField}>
          {/* Customer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Customer *</Label>
              {!addingCustomer && (
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setAddingCustomer(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1" />New customer
                </Button>
              )}
            </div>
            {addingCustomer ? (
              <QuickCustomerForm isSaving={createCustomer.isPending} onCancel={() => setAddingCustomer(false)} onSave={handleQuickAddCustomer} />
            ) : customersLoading ? (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 py-2"><Loader2 className="h-3.5 w-3.5 animate-spin" />Loading customers…</p>
            ) : customersError ? (
              <p className="text-xs text-rose-500 bg-rose-500/10 rounded-md p-2">Couldn&apos;t load customers: {customersError}</p>
            ) : customers.length > 0 ? (
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.phone}</SelectItem>)}</SelectContent>
              </Select>
            ) : (
              <p className="text-xs text-muted-foreground bg-muted/30 rounded-md p-2">No customers saved yet. Click <span className="font-medium">New customer</span> to add one.</p>
            )}
          </div>

          {/* Estimate header: Doc No / Date / Rate / O/B */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            <HeaderBox label="Doc No"><span className="text-muted-foreground">Auto</span></HeaderBox>
            <HeaderBox label="Date">{today}</HeaderBox>
            <HeaderBox label="Rate (24K ₹/g)">
              <DecimalInput value={goldRate} onValueChange={setGoldRate} decimals={2} className="h-7 px-2 tabular-nums" />
            </HeaderBox>
            <HeaderBox label="O/B">
              <span className="tabular-nums">{obAmount.toFixed(2)}</span>
              <span className={`tabular-nums ml-2 font-semibold ${obWeight > 0 ? 'text-rose-600 dark:text-rose-400' : obWeight < 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>{signedG(obWeight)}</span>
            </HeaderBox>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <div className="inline-flex rounded-md border border-border p-0.5">
              {(['WEIGHT', 'CASH'] as const).map((m) => (
                <button key={m} type="button" tabIndex={-1} onClick={() => setBillingMode(m)}
                  className={`px-3 py-1 text-xs rounded ${billingMode === m ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
                  {m === 'WEIGHT' ? 'Gold account (fine gm)' : 'Cash at rate (₹)'}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
              <input type="checkbox" tabIndex={-1} checked={gstOn} onChange={(e) => setGstOn(e.target.checked)} className="accent-primary" />
              Add GST 3%
            </label>
            <p className="text-[11px] text-muted-foreground">
              {isWeight ? 'Fine gold goes on the customer’s gold account (Bal Weight). Amount = making + HM.' : 'Fine × rate is charged in ₹.'}
            </p>
          </div>

          {/* Items */}
          <div className="space-y-2">
            {products.length > 0 && (
              <Select value="" onValueChange={addItem}>
                <SelectTrigger><SelectValue placeholder="+ Add product from inventory" /></SelectTrigger>
                <SelectContent>{products.filter((p) => p.stock > 0 && !items.some((i) => i.productId === p.id)).map((p) => <SelectItem key={p.id} value={p.id}>{p.productCode} · {p.name} · {(p.netWeight || p.grossWeight).toFixed(3)} g · {p.purity} — stock {formatGrams((p.netWeight || p.grossWeight) * p.stock)} ({p.stock} pcs)</SelectItem>)}</SelectContent>
              </Select>
            )}
            <div className="border border-border rounded-lg overflow-x-auto">
              <table className="w-full text-xs min-w-[860px]">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5 text-left font-medium w-8">Sr</th>
                    <th className="px-2 py-1.5 text-left font-medium">Description</th>
                    <th className="px-1 py-1.5 text-right font-medium w-24">Grs.Wt</th>
                    <th className="px-1 py-1.5 text-right font-medium w-20">Less</th>
                    <th className="px-2 py-1.5 text-right font-medium w-20">Net Wt</th>
                    <th className="px-1 py-1.5 text-right font-medium w-16">Touch%</th>
                    <th className="px-1 py-1.5 text-right font-medium w-16">Wst%</th>
                    <th className="px-2 py-1.5 text-right font-medium w-14">@%</th>
                    <th className="px-2 py-1.5 text-right font-medium w-20">Fine</th>
                    <th className="px-1 py-1.5 text-right font-medium w-20">Making</th>
                    <th className="px-1 py-1.5 text-right font-medium w-16">HM</th>
                    <th className="px-2 py-1.5 text-right font-medium w-24">Amount</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr><td colSpan={13} className="text-center py-6 text-muted-foreground">No items added</td></tr>
                  ) : items.map((it, idx) => {
                    const line = lines[idx]
                    const pct = (it.touch ?? 0) + (it.wastage ?? 0)
                    return (
                      <tr key={it.productId ?? idx} className="border-t border-border align-middle">
                        <td className="px-2 py-1.5 tabular-nums">{idx + 1}</td>
                        <td className="px-2 py-1.5">
                          <p className="font-medium truncate max-w-[180px]">{it.name}</p>
                          <p className="text-[10px] text-muted-foreground">{it.productCode} · {it.purity}</p>
                        </td>
                        <td className="px-1 py-1"><DecimalInput value={it.grossWeight} onValueChange={(v) => updateItem(idx, { grossWeight: v })} decimals={3} className="h-7 px-1.5 text-right text-xs tabular-nums" /></td>
                        <td className="px-1 py-1"><DecimalInput value={it.stoneWeight} onValueChange={(v) => updateItem(idx, { stoneWeight: v })} decimals={3} className="h-7 px-1.5 text-right text-xs tabular-nums" /></td>
                        <td className="px-2 py-1.5 text-right tabular-nums font-medium">{(it.netWeight || 0).toFixed(3)}</td>
                        <td className="px-1 py-1"><DecimalInput value={it.touch ?? 0} onValueChange={(v) => updateItem(idx, { touch: v })} decimals={2} max={100} className="h-7 px-1.5 text-right text-xs tabular-nums" /></td>
                        <td className="px-1 py-1"><DecimalInput value={it.wastage ?? 0} onValueChange={(v) => updateItem(idx, { wastage: v })} decimals={2} max={50} className="h-7 px-1.5 text-right text-xs tabular-nums" /></td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{Number(pct.toFixed(2))}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums font-semibold text-amber-700 dark:text-amber-400">{line ? (Number(line.fineWeightMg) / 1000).toFixed(3) : '0.000'}</td>
                        <td className="px-1 py-1"><DecimalInput value={it.makingAmount} onValueChange={(v) => updateItem(idx, { makingAmount: v })} decimals={2} className="h-7 px-1.5 text-right text-xs tabular-nums" /></td>
                        <td className="px-1 py-1"><DecimalInput value={it.otherCharges} onValueChange={(v) => updateItem(idx, { otherCharges: v })} decimals={2} className="h-7 px-1.5 text-right text-xs tabular-nums" /></td>
                        <td className="px-2 py-1.5 text-right tabular-nums font-semibold">{line ? (Number(line.totalPaise) / 100).toFixed(2) : '0.00'}</td>
                        <td className="px-1"><Button type="button" tabIndex={-1} variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeItem(idx)}><X className="h-3.5 w-3.5" /></Button></td>
                      </tr>
                    )
                  })}
                </tbody>
                {items.length > 0 && (
                  <tfoot className="bg-muted/40 font-semibold tabular-nums">
                    <tr className="border-t border-border">
                      <td className="px-2 py-1.5" colSpan={2}>Total</td>
                      <td className="px-2 py-1.5 text-right">{totals.grs.toFixed(3)}</td>
                      <td />
                      <td className="px-2 py-1.5 text-right">{totals.net.toFixed(3)}</td>
                      <td colSpan={3} />
                      <td className="px-2 py-1.5 text-right text-amber-700 dark:text-amber-400">{totals.fine.toFixed(3)}</td>
                      <td colSpan={2} />
                      <td className="px-2 py-1.5 text-right">{totals.amt.toFixed(2)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {itemError && <p className="text-xs text-rose-500">Each item needs Grs.Wt more than Less, touch between 0–100% and wastage between 0–50%.</p>}
          </div>

          {/* Received */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="border border-border rounded-lg p-3 space-y-2">
              <p className="text-xs font-medium">Amount received</p>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Mode">
                  <Select value={cashMode} onValueChange={(v) => setCashMode(v as PaymentMode)}>
                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>{CASH_OPTIONS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label={`Received (${currency})`}>
                  <DecimalInput value={cashReceived} onValueChange={setCashReceived} decimals={2} className="h-8 px-2 tabular-nums" />
                </Field>
              </div>
              {cashReceived > 0 && needsReference(cashMode) && (
                <Input value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} className="h-8" placeholder={cashMode === 'RTGS' ? 'RTGS / NEFT UTR number' : 'Reference / transaction ID'} />
              )}
              {totals.amt > 0 && (
                <button type="button" tabIndex={-1} className="text-[11px] text-primary underline" onClick={() => setCashReceived(Math.max(0, Math.round((totals.amt - (isWeight ? 0 : goldFine.value)) * 100) / 100))}>
                  Receive full bill amount
                </button>
              )}
            </div>
            <div className="border border-amber-500/30 bg-amber-500/5 rounded-lg p-3 space-y-2">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Gold received (optional)</p>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Weight (g)"><DecimalInput value={goldRecv.weight} onValueChange={(v) => setGoldRecv((g) => ({ ...g, weight: v }))} decimals={3} className="h-8 px-2 tabular-nums" /></Field>
                <Field label="Touch %"><DecimalInput value={goldRecv.touch} onValueChange={(v) => setGoldRecv((g) => ({ ...g, touch: v }))} decimals={2} max={100} className="h-8 px-2 tabular-nums" /></Field>
              </div>
              {goldRecv.weight > 0 && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {fmtG(goldRecv.weight)} × {fmtPct(goldRecv.touch)} = <span className="font-semibold text-foreground">{fmtG(goldFine.fine)} fine</span>
                  {isWeight ? ' — credited to gold account' : <> × {formatCurrency(goldRate, currency)} = {formatCurrency(goldFine.value, currency)}</>}
                </p>
              )}
            </div>
          </div>

          {/* Estimate footer */}
          <div className="border border-border rounded-lg overflow-hidden text-sm">
            <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-border bg-muted/40">
              <FootCell label="Grs Wt" value={totals.grs.toFixed(3)} />
              <FootCell label="Net Wt" value={totals.net.toFixed(3)} />
              <FootCell label="Fine" value={totals.fine.toFixed(3)} accent />
              <FootCell label="Amt" value={totals.amt.toFixed(2)} />
            </div>
            <div className="p-3 space-y-1.5">
              <Row label="O/B Amount" value={obAmount.toFixed(2)} />
              <Row label="+ This bill" value={totals.amt.toFixed(2)} />
              {gstOn && <p className="text-[11px] text-muted-foreground text-right">incl. GST {totals.gst.toFixed(2)}</p>}
              <Row label="− Received Amt" value={receivedAmt.toFixed(2)} />
              <div className="border-t border-border pt-1.5 grid grid-cols-2 gap-3">
                <BalBox label="Bal Amount" value={balAmount.toFixed(2)} sign={balAmount} />
                <BalBox label="Bal Weight" value={signedG(balWeight)} sign={balWeight} hint={isWeight ? `O/B ${signedG(obWeight)} + ${totals.fine.toFixed(3)}${goldFine.fine > 0 ? ` − ${goldFine.fine.toFixed(3)}` : ''}` : undefined} />
              </div>
              <p className="text-[10px] text-muted-foreground">Positive balance = customer owes the shop · negative = shop owes the customer (advance).</p>
              {receivedTooMuch && <p className="text-xs text-rose-500">Received {receivedAmt.toFixed(2)} is more than this bill&apos;s amount {totals.amt.toFixed(2)}. Old dues are collected from Payments.</p>}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" tabIndex={-1} onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
            <Button data-enter-submit onClick={save} disabled={!valid || isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Create Bill
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function HeaderBox({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border border-border rounded-md px-2 py-1.5 min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="flex items-center min-h-7 font-medium">{children}</div>
    </div>
  )
}

function FootCell({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`font-bold tabular-nums ${accent ? 'text-amber-700 dark:text-amber-400' : ''}`}>{value}</p>
    </div>
  )
}

function BalBox({ label, value, sign, hint }: { label: string; value: string; sign: number; hint?: string }) {
  const color = sign > 0.0005 ? 'text-rose-600 dark:text-rose-400' : sign < -0.0005 ? 'text-emerald-600 dark:text-emerald-400' : ''
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold tabular-nums ${color}`}>{value}</p>
      {hint && <p className="text-[10px] text-muted-foreground tabular-nums">{hint}</p>}
    </div>
  )
}

function QuickCustomerForm({ isSaving, onCancel, onSave }: {
  isSaving: boolean
  onCancel: () => void
  onSave: (data: { name: string; phone: string; address: string }) => void
}) {
  const [name, setName] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [address, setAddress] = React.useState('')
  const digits = phone.replace(/\D/g, '')
  const valid = name.trim().length > 0 && digits.length >= 10
  return (
    <div className="border border-border rounded-lg p-3 space-y-2 bg-muted/20">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1"><Label className="text-xs">Name *</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name" autoFocus /></div>
        <div className="space-y-1"><Label className="text-xs">Phone *</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" inputMode="tel" /></div>
      </div>
      <div className="space-y-1"><Label className="text-xs">Address</Label><Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Optional" /></div>
      {phone && digits.length < 10 && <p className="text-[11px] text-rose-500">Phone needs at least 10 digits.</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={isSaving}>Cancel</Button>
        <Button type="button" size="sm" onClick={() => valid && onSave({ name: name.trim(), phone: phone.trim(), address: address.trim() })} disabled={!valid || isSaving}>
          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}Save customer
        </Button>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1 min-w-0"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>{children}</div>
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular-nums">{value}</span></div>
}

function ViewBillDialog({ sale, onClose, currency }: {
  sale: Sale | null
  onClose: () => void
  currency: string
}) {
  if (!sale) return <Dialog open={false} onOpenChange={() => onClose()}><DialogContent /></Dialog>
  const isWeight = sale.billingMode === 'WEIGHT'
  const grs = sale.items.reduce((s, it) => s + it.grossWeight * it.quantity, 0)
  const net = sale.items.reduce((s, it) => s + (it.netWeight || it.grossWeight || 0) * it.quantity, 0)
  const fine = sale.items.reduce((s, it) => s + (it.fineWeight ?? 0) * it.quantity, 0)
  const ob = sale.openingAmount ?? 0
  const obWt = sale.openingFine ?? 0
  const goldFine = sale.goldReceivedFine ?? 0
  const balAmount = ob + sale.dueAmount
  const balWeight = obWt + (isWeight ? fine - goldFine : 0)
  const rate = sale.items.find((it) => it.rate > 0)?.rate
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span className="flex items-center gap-2"><ReceiptIndianRupee className="h-5 w-5 text-primary" />Rough Estimate</span>
            <StatusBadge status={sale.status} />
          </DialogTitle>
          <DialogDescription>{sale.customerName} · {sale.customerPhone}{sale.customerAddress ? ` · ${sale.customerAddress}` : ''}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-1 text-sm">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <HeaderBox label="Doc No">{sale.invoiceNo}</HeaderBox>
            <HeaderBox label="Date">{formatDate(sale.createdAt)}</HeaderBox>
            <HeaderBox label="Rate">{rate ? rate.toFixed(2) : isWeight ? 'Gold account' : '—'}</HeaderBox>
            <HeaderBox label="O/B"><span className="tabular-nums">{ob.toFixed(2)}</span><span className="tabular-nums ml-2 font-semibold">{signedG(obWt)}</span></HeaderBox>
          </div>
          <div className="border border-border rounded-lg overflow-x-auto">
            <table className="w-full text-xs min-w-[640px] tabular-nums">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5 text-left font-medium">Sr</th>
                  <th className="px-2 py-1.5 text-left font-medium">Description</th>
                  <th className="px-2 py-1.5 text-right font-medium">Grs.Wt</th>
                  <th className="px-2 py-1.5 text-right font-medium">Less</th>
                  <th className="px-2 py-1.5 text-right font-medium">Net Wt</th>
                  <th className="px-2 py-1.5 text-right font-medium">@%</th>
                  <th className="px-2 py-1.5 text-right font-medium">Fine</th>
                  <th className="px-2 py-1.5 text-right font-medium">HM</th>
                  <th className="px-2 py-1.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {sale.items.map((it, idx) => (
                  <tr key={idx} className="border-t border-border">
                    <td className="px-2 py-1.5">{idx + 1}</td>
                    <td className="px-2 py-1.5"><p className="font-medium">{it.name}</p><p className="text-[10px] text-muted-foreground">{it.productCode} · {it.purity}{it.makingAmount > 0 ? ` · making ${it.makingAmount.toFixed(2)}` : ''}</p></td>
                    <td className="px-2 py-1.5 text-right">{it.grossWeight.toFixed(3)}</td>
                    <td className="px-2 py-1.5 text-right">{(it.stoneWeight || 0).toFixed(3)}</td>
                    <td className="px-2 py-1.5 text-right">{it.netWeight.toFixed(3)}</td>
                    <td className="px-2 py-1.5 text-right">{it.touch != null ? Number((it.touch + (it.wastage ?? 0)).toFixed(2)) : '—'}</td>
                    <td className="px-2 py-1.5 text-right font-semibold text-amber-700 dark:text-amber-400">{(it.fineWeight ?? 0).toFixed(3)}</td>
                    <td className="px-2 py-1.5 text-right">{it.otherCharges.toFixed(2)}</td>
                    <td className="px-2 py-1.5 text-right font-semibold">{it.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-border bg-muted/40">
              <FootCell label="Grs Wt" value={grs.toFixed(3)} />
              <FootCell label="Net Wt" value={net.toFixed(3)} />
              <FootCell label="Fine" value={fine.toFixed(3)} accent />
              <FootCell label="Amt" value={sale.grandTotal.toFixed(2)} />
            </div>
            <div className="p-3 space-y-1.5">
              {sale.totalGst > 0 && <Row label="GST (included)" value={sale.totalGst.toFixed(2)} />}
              <Row label="Received Amt" value={sale.paidAmount.toFixed(2)} />
              {goldFine > 0 && <Row label="Gold received (fine)" value={formatGrams(goldFine)} />}
              <Row label="Payment Mode" value={paymentModeLabel(sale.paymentMode)} />
              <div className="border-t border-border pt-1.5 grid grid-cols-2 gap-3">
                <BalBox label="Bal Amount" value={balAmount.toFixed(2)} sign={balAmount} />
                <BalBox label="Bal Weight" value={signedG(balWeight)} sign={balWeight} />
              </div>
              <p className="text-[10px] text-muted-foreground">Balances as at this bill (O/B + this bill − received). Billed by {sale.billedBy} · {formatDateTime(sale.createdAt)}</p>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1.5" />Print</Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PaymentDialog({ sale, onClose, currency, defaultGoldRate, isSaving, onSave }: {
  sale: Sale
  onClose: () => void
  currency: string
  defaultGoldRate: number
  isSaving: boolean
  onSave: (amount: number, mode: PaymentMode, ref: string, gold: GoldPaymentPayload | null) => void
}) {
  const isWeight = sale.billingMode === 'WEIGHT'
  const fineDue = sale.fineDue ?? 0
  const [amount, setAmount] = React.useState(sale.dueAmount)
  const [mode, setMode] = React.useState<PaymentMode>(sale.dueAmount <= 0 && fineDue > 0 ? 'GOLD' : 'CASH')
  const [ref, setRef] = React.useState('')
  const [goldPay, setGoldPay] = React.useState<GoldPayState>(emptyGoldPay(defaultGoldRate))

  const isGold = mode === 'GOLD'
  // Gold account bill: gold settles the fine due (gm); otherwise gold is valued at the rate (₹)
  const goldFineOnly = isGold && isWeight
  const goldCalc = isGold ? calcGoldPay(goldFineOnly ? { ...goldPay, rate: 1 } : goldPay) : null
  const payAmount = goldFineOnly ? 0 : goldCalc ? goldCalc.value : amount
  const overDue = goldFineOnly ? (goldCalc?.fine ?? 0) > fineDue + 0.0005 : payAmount > sale.dueAmount + 0.001
  const valid = (goldFineOnly ? (goldCalc?.fine ?? 0) > 0 : payAmount > 0) && !overDue

  return (
    <Dialog open onOpenChange={(o) => !isSaving && !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment — {sale.invoiceNo}</DialogTitle>
          <DialogDescription>
            Due: {formatCurrency(sale.dueAmount, currency)}{isWeight ? ` · Fine due: ${formatGrams(fineDue)}` : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5"><Label>Payment Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as PaymentMode)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PAYMENT_OPTIONS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {goldFineOnly ? (
            <div className="border border-amber-500/30 bg-amber-500/5 rounded-lg p-3 space-y-2">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Gold received — credited in fine gm</p>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Weight (g)"><DecimalInput value={goldPay.weight} onValueChange={(v) => setGoldPay({ ...goldPay, weight: v })} decimals={3} className="h-8 px-2 tabular-nums" /></Field>
                <Field label="Touch %"><DecimalInput value={goldPay.touch} onValueChange={(v) => setGoldPay({ ...goldPay, touch: v })} decimals={2} max={100} className="h-8 px-2 tabular-nums" /></Field>
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {fmtG(goldPay.weight || 0)} × {fmtPct(goldPay.touch || 0)} = <span className="font-semibold text-foreground">{fmtG(goldCalc?.fine ?? 0)} fine</span>
                {' '}· fine due after: {fmtG(Math.max(0, fineDue - (goldCalc?.fine ?? 0)))}
              </p>
              {overDue && <p className="text-[11px] text-rose-500">More than the fine due {formatGrams(fineDue)}.</p>}
            </div>
          ) : isGold ? (
            <GoldPaymentFields value={goldPay} onChange={setGoldPay} currency={currency} dueAmount={sale.dueAmount} />
          ) : (
            <div className="space-y-1.5"><Label>Amount (₹)</Label><DecimalInput value={amount} onValueChange={setAmount} decimals={2} /></div>
          )}
          {needsReference(mode) && <div className="space-y-1.5"><Label>{mode === 'RTGS' ? 'UTR No.' : 'Reference'}</Label><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={mode === 'RTGS' ? 'RTGS / NEFT UTR number' : 'Transaction ID'} /></div>}
          {!isGold && overDue && <p className="text-xs text-rose-500">Amount is more than the due {formatCurrency(sale.dueAmount, currency)}.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>Cancel</Button>
          <Button onClick={() => valid && onSave(payAmount, mode, ref, isGold ? toGoldPayload(goldFineOnly ? { ...goldPay, rate: 0 } : goldPay) : null)} disabled={!valid || isSaving}>
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
            Record Payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Payment helpers: RTGS reference, gold (gm) payments, gm + ₹ column
// ---------------------------------------------------------------------------

const PAYMENT_LABELS: Record<string, string> = Object.fromEntries(PAYMENT_OPTIONS.map((o) => [o.value, o.label]))
function paymentModeLabel(mode: string) {
  return PAYMENT_LABELS[mode] ?? mode
}
function needsReference(mode: PaymentMode) {
  return mode !== 'CASH' && mode !== 'GOLD' && mode !== 'CREDIT'
}

interface GoldPayState { weight: number; touch: number; rate: number }
interface GoldPaymentPayload { weightMg: number; touchBps: number; ratePaisePerGram: number }

function emptyGoldPay(rate: number): GoldPayState {
  return { weight: 0, touch: 91.6, rate }
}
function toGoldPayload(g: GoldPayState): GoldPaymentPayload {
  return { weightMg: Math.round(g.weight * 1000), touchBps: percentToBps(g.touch), ratePaisePerGram: Math.round(g.rate * 100) }
}
/** Same integer math as the server: fine = weight × touch, value = fine × rate. */
function calcGoldPay(g: GoldPayState) {
  const p = toGoldPayload(g)
  if (p.weightMg <= 0 || p.touchBps <= 0 || p.touchBps > 10000 || p.ratePaisePerGram <= 0) return { fine: 0, value: 0 }
  const r = goldPaymentValue(BigInt(p.weightMg), p.touchBps, BigInt(p.ratePaisePerGram))
  return { fine: Number(r.fineMg) / 1000, value: Number(r.valuePaise) / 100 }
}

function GoldPaymentFields({ value, onChange, currency, dueAmount }: {
  value: GoldPayState
  onChange: (v: GoldPayState) => void
  currency: string
  dueAmount: number
}) {
  const calc = calcGoldPay(value)
  const balance = dueAmount - calc.value
  return (
    <div className="border border-amber-500/30 bg-amber-500/5 rounded-lg p-3 space-y-2">
      <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Gold received from customer</p>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Weight (g)"><NumInput value={value.weight} onValueChange={(v) => onChange({ ...value, weight: v })} step="0.001" min="0" className="h-8 px-2 tabular-nums" /></Field>
        <Field label="Touch %"><NumInput value={value.touch} onValueChange={(v) => onChange({ ...value, touch: v })} step="0.01" min="0" max="100" className="h-8 px-2 tabular-nums" /></Field>
        <Field label="Rate 24K (₹/g)"><NumInput value={value.rate} onValueChange={(v) => onChange({ ...value, rate: v })} step="0.01" min="0" className="h-8 px-2 tabular-nums" /></Field>
      </div>
      <p className="text-[11px] text-muted-foreground tabular-nums">
        {fmtG(value.weight || 0)} × {fmtPct(value.touch || 0)} = <span className="font-medium text-foreground">{fmtG(calc.fine)} fine</span>
        {' '}× {formatCurrency(value.rate || 0, currency)}/g = <span className="font-semibold text-foreground">{formatCurrency(calc.value, currency)}</span>
      </p>
      {calc.value > 0 && (balance >= -0.001 ? (
        <p className="text-[11px] text-muted-foreground">Balance due after gold: <span className="font-medium text-foreground">{formatCurrency(Math.max(0, balance), currency)}</span></p>
      ) : (
        <p className="text-[11px] text-rose-500">Gold value is more than the due {formatCurrency(dueAmount, currency)} — reduce the weight.</p>
      ))}
    </div>
  )
}

/** Bill amount column: fine gold (gm) and cash (₹) together. */
function SaleGmCash({ sale, currency }: { sale: Sale; currency: string }) {
  const fine = sale.items.reduce((sum, it) => sum + (it.fineWeight ?? 0) * it.quantity, 0)
  const net = sale.items.reduce((sum, it) => sum + (it.netWeight || it.grossWeight || 0) * it.quantity, 0)
  return (
    <div className="tabular-nums">
      <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">{fine > 0 ? `${formatGrams(fine)} fine` : formatGrams(net)}</p>
      <p className="text-base md:text-lg font-bold leading-tight">{formatCurrency(sale.grandTotal, currency)}</p>
      {(sale.goldReceived ?? 0) > 0 && <p className="text-[10px] text-muted-foreground">Gold recd: {formatGrams(sale.goldReceived ?? 0)}</p>}
      {sale.dueAmount > 0 && <p className="text-[10px] text-rose-600 dark:text-rose-400">Due: {formatCurrency(sale.dueAmount, currency)}</p>}
      {(sale.fineDue ?? 0) > 0 && <p className="text-[10px] text-rose-600 dark:text-rose-400">Fine due: {formatGrams(sale.fineDue ?? 0)}</p>}
    </div>
  )
}
