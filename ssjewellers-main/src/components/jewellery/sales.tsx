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
          gstRateBps: Math.round((it.gstRate || 3) * 100),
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
                          {s.dueAmount > 0 && s.status !== 'CANCELLED' && (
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
  const [oldGoldAdj, setOldGoldAdj] = React.useState(0)
  const [paymentMode, setPaymentMode] = React.useState<PaymentMode>('CASH')
  const [amountPaid, setAmountPaid] = React.useState(0)
  const [status, setStatus] = React.useState<Sale['status']>('PAID')

  const [goldPay, setGoldPay] = React.useState<GoldPayState>(emptyGoldPay(defaultGoldRate))
  const [paymentRef, setPaymentRef] = React.useState('')
  const [addingCustomer, setAddingCustomer] = React.useState(false)
  const createCustomer = useCreateCustomer()

  // Reset the form only when the dialog opens — not whenever the customer list refetches
  // (that used to wipe a half-filled bill).
  React.useEffect(() => {
    if (open) {
      setCustomerId('')
      setItems([])
      setGoldRate(defaultGoldRate)
      setOldGoldAdj(0)
      setPaymentMode('CASH')
      setAmountPaid(0)
      setStatus('PAID')
      setGoldPay(emptyGoldPay(defaultGoldRate))
      setPaymentRef('')
      setAddingCustomer(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Pick the first customer once the list has loaded, if none is chosen yet
  React.useEffect(() => {
    if (open && !customerId && customers.length > 0) setCustomerId(customers[0].id)
  }, [open, customerId, customers])

  const customer = customers.find((c) => c.id === customerId)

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
    const netWeight = p.netWeight || p.grossWeight || 0
    // Product wastage is stored in grams — express it as % of net weight
    const wastage = netWeight > 0 && p.wastage > 0 ? Math.round((p.wastage / netWeight) * 10000) / 100 : 0
    setItems((arr) => [...arr, {
      productId: p.id,
      productCode: p.productCode,
      name: p.name,
      hsn: p.hsnCode || '7113',
      metal: p.metal || 'GOLD',
      purity: p.purity || '22K',
      grossWeight: p.grossWeight,
      netWeight,
      stoneWeight: p.stoneWeight,
      rate: goldRate,
      makingAmount: p.makingCharge,
      stoneAmount: 0,
      otherCharges: p.otherCharges,
      subtotal: 0,
      discount: 0,
      gstRate: p.gstRate || 3,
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
    // Editing net weight keeps gross = net + stones
    if (patch.netWeight != null) next.grossWeight = Math.round((patch.netWeight + (it.stoneWeight || 0)) * 1000) / 1000
    return next
  }))

  // Same integer math as the server (src/lib/fine-gold.ts) so the preview equals the saved bill
  const lines = React.useMemo(() => items.map((it) => calculateFineLine({
    netWeightMg: toMg(it.netWeight),
    touchBps: percentToBps(it.touch ?? 0),
    wastageBps: percentToBps(it.wastage ?? 0),
    ratePaisePerGram: toPaise(goldRate),
    makingAmountPaise: toPaise(it.makingAmount),
    stoneAmountPaise: toPaise(it.stoneAmount),
    otherChargesPaise: toPaise(it.otherCharges),
    gstRateBps: percentToBps(it.gstRate || 3),
  })), [items, goldRate])

  const totals = React.useMemo(() => {
    const totalNet = items.reduce((s, it) => s + (it.netWeight || 0), 0)
    const totalFine = lines.reduce((s, l) => s + Number(l.fineWeightMg) / 1000, 0)
    const subtotalP = lines.reduce((s, l) => s + l.subtotalPaise, 0n)
    const gstP = lines.reduce((s, l) => s + l.gstAmountPaise, 0n)
    const oldP = toPaise(oldGoldAdj)
    const gross = subtotalP + gstP
    const grandP = gross > oldP ? gross - oldP : 0n
    return {
      totalNet,
      totalFine,
      subtotal: Number(subtotalP) / 100,
      gst: Number(gstP) / 100,
      grandTotal: Number(grandP) / 100,
    }
  }, [items, lines, oldGoldAdj])

  const goldCalc = paymentMode === 'GOLD' ? calcGoldPay(goldPay) : null
  const goldTooMuch = !!goldCalc && goldCalc.value > totals.grandTotal
  const goldMissing = paymentMode === 'GOLD' && !(goldCalc && goldCalc.value > 0)

  const itemError = items.find((it) =>
    !(it.netWeight > 0) || !((it.touch ?? 0) > 0 && (it.touch ?? 0) <= 100) || (it.wastage ?? 0) < 0 || (it.wastage ?? 0) > 50,
  )
  const valid = items.length > 0 && !!customerId && goldRate > 0 && !itemError && !goldTooMuch && !goldMissing

  return (
    <Dialog open={open} onOpenChange={(o) => !isSaving && onOpenChange(o)}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Bill</DialogTitle>
          <DialogDescription>Billed on fine weight: Net Wt × (Touch % + Wastage %)</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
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
              <QuickCustomerForm
                isSaving={createCustomer.isPending}
                onCancel={() => setAddingCustomer(false)}
                onSave={handleQuickAddCustomer}
              />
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
            {!addingCustomer && customer && (
              <div className="bg-muted/40 rounded-lg p-2 text-xs">
                <p className="font-medium">{customer.name}</p>
                <p className="text-muted-foreground">{[customer.phone, customer.address || customer.city].filter(Boolean).join(' · ')}</p>
                {customer.gstin && <p className="text-muted-foreground">GSTIN: {customer.gstin}</p>}
              </div>
            )}
          </div>

          <div className="space-y-1.5 max-w-xs">
            <Label>Fine Gold Rate — 24K (₹/g) *</Label>
            <NumInput value={goldRate} onValueChange={setGoldRate} step="0.01" min="0" />
          </div>

          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Items</Label>
            {products.length > 0 && (
              <Select value="" onValueChange={addItem}>
                <SelectTrigger><SelectValue placeholder="+ Add product from inventory" /></SelectTrigger>
                <SelectContent>{products.filter((p) => p.stock > 0 && !items.some((i) => i.productId === p.id)).map((p) => <SelectItem key={p.id} value={p.id}>{p.productCode} · {p.name} · {p.purity} · {(p.netWeight || p.grossWeight).toFixed(3)} g ({p.stock} in stock)</SelectItem>)}</SelectContent>
              </Select>
            )}
            {items.length === 0 ? <p className="text-xs text-muted-foreground py-4 text-center bg-muted/30 rounded-md">No items added</p> : (
              <div className="border border-border rounded-lg overflow-hidden">
                {items.map((it, idx) => {
                  const line = lines[idx]
                  const totalPct = (it.touch ?? 0) + (it.wastage ?? 0)
                  const fine = line ? Number(line.fineWeightMg) / 1000 : 0
                  return (
                    <div key={it.productId ?? idx} className="p-2.5 border-b border-border last:border-0 space-y-2">
                      <div className="flex items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{it.name}</p>
                          <p className="text-[11px] text-muted-foreground">{it.productCode} · {it.purity}{it.stoneWeight > 0 ? ` · stones ${fmtG(it.stoneWeight)}` : ''}</p>
                        </div>
                        <p className="text-sm font-semibold tabular-nums text-right">{formatCurrency(line ? Number(line.subtotalPaise) / 100 : 0, currency)}</p>
                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-destructive" onClick={() => removeItem(idx)}><X className="h-3.5 w-3.5" /></Button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Field label="Net Wt (g)">
                          <NumInput value={it.netWeight} onValueChange={(v) => updateItem(idx, { netWeight: v })} step="0.001" min="0" className="h-8 px-2 tabular-nums" />
                        </Field>
                        <Field label="Touch %">
                          <NumInput value={it.touch ?? 0} onValueChange={(v) => updateItem(idx, { touch: v })} step="0.01" min="0" max="100" className="h-8 px-2 tabular-nums" />
                        </Field>
                        <Field label="Wastage %">
                          <NumInput value={it.wastage ?? 0} onValueChange={(v) => updateItem(idx, { wastage: v })} step="0.01" min="0" max="50" className="h-8 px-2 tabular-nums" />
                        </Field>
                        <Field label="Total %">
                          <div className="h-8 px-2 flex items-center rounded-md bg-muted/50 text-sm font-medium tabular-nums">{fmtPct(totalPct)}</div>
                        </Field>
                        <Field label="Fine Wt (g)">
                          <div className="h-8 px-2 flex items-center rounded-md bg-amber-500/10 text-sm font-semibold text-amber-700 dark:text-amber-400 tabular-nums">{fine.toFixed(3)}</div>
                        </Field>
                        <Field label="Making (₹)">
                          <NumInput value={it.makingAmount} onValueChange={(v) => updateItem(idx, { makingAmount: v })} step="0.01" min="0" className="h-8 px-2 tabular-nums" />
                        </Field>
                      </div>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {fmtG(it.netWeight || 0)} × {fmtPct(totalPct)} = <span className="font-medium text-foreground">{fmtG(fine)} fine</span>
                        {' '}× {formatCurrency(goldRate, currency)}/g = {formatCurrency(line ? Number(line.metalValuePaise) / 100 : 0, currency)}
                        {it.makingAmount > 0 && <> + making {formatCurrency(it.makingAmount, currency)}</>}
                        {it.otherCharges > 0 && <> + other {formatCurrency(it.otherCharges, currency)}</>}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
            {itemError && <p className="text-xs text-rose-500">Each item needs a net weight above 0, touch between 0–100% and wastage between 0–50%.</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Old Gold Adjustment (₹)</Label><NumInput value={oldGoldAdj} onValueChange={setOldGoldAdj} step="0.01" min="0" /></div>
            <div className="space-y-1.5"><Label>Payment Mode</Label>
              <Select value={paymentMode} onValueChange={(v) => setPaymentMode(v as PaymentMode)}>
                <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PAYMENT_OPTIONS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {paymentMode !== 'GOLD' && (
              <div className="space-y-1.5"><Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as Sale['status'])}>
                  <SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PAID">Paid</SelectItem><SelectItem value="PARTIAL">Partial</SelectItem><SelectItem value="DUE">Due</SelectItem></SelectContent>
                </Select>
              </div>
            )}
            {paymentMode !== 'GOLD' && status !== 'PAID' && (
              <div className="space-y-1.5"><Label>Amount Paid (₹)</Label><NumInput value={amountPaid} onValueChange={setAmountPaid} step="0.01" min="0" /></div>
            )}
            {needsReference(paymentMode) && (
              <div className="space-y-1.5"><Label>{paymentMode === 'RTGS' ? 'UTR No.' : 'Reference'}</Label><Input value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} placeholder={paymentMode === 'RTGS' ? 'RTGS / NEFT UTR number' : 'Transaction ID'} /></div>
            )}
          </div>
          {paymentMode === 'GOLD' && (
            <GoldPaymentFields value={goldPay} onChange={setGoldPay} currency={currency} dueAmount={totals.grandTotal} />
          )}

          <div className="bg-muted/40 rounded-lg p-3 space-y-2 text-sm">
            <Row label="Total Net Weight" value={fmtG(totals.totalNet)} />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Total Fine Gold</span>
              <span className="font-bold text-amber-600 dark:text-amber-400 tabular-nums">{fmtG(totals.totalFine)}</span>
            </div>
            <div className="border-t border-border my-1" />
            <Row label="Sub Total" value={formatCurrency(totals.subtotal, currency)} />
            <Row label="GST" value={formatCurrency(totals.gst, currency)} />
            {oldGoldAdj > 0 && <Row label="Old Gold Adj" value={`- ${formatCurrency(oldGoldAdj, currency)}`} />}
            <div className="border-t border-border my-1" />
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm sm:text-base">Grand Total</span>
              <span className="text-lg sm:text-xl font-bold text-primary tabular-nums">
                {formatCurrency(totals.grandTotal, currency)}
              </span>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
          <Button onClick={() => valid && onSave({
            customerId: customerId,
            customerName: customer?.name ?? 'Customer',
            customerPhone: customer?.phone ?? '',
            customerAddress: customer?.address,
            customerGstin: customer?.gstin,
            items: items.map((it) => ({ ...it, rate: goldRate, quantity: 1 })),
            subtotal: totals.subtotal,
            grandTotal: totals.grandTotal,
            paidAmount: paymentMode === 'GOLD' ? (goldCalc?.value ?? 0) : status === 'PAID' ? totals.grandTotal : amountPaid,
            goldPayment: paymentMode === 'GOLD' ? toGoldPayload(goldPay) : null,
            paymentRef: needsReference(paymentMode) ? paymentRef : null,
            paymentMode,
            oldGoldAdjustment: oldGoldAdj,
          })} disabled={!valid || isSaving}>
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
            Create Bill
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
  return (
    <Dialog open={!!sale} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {sale && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2"><ReceiptIndianRupee className="h-5 w-5 text-primary" />{sale.invoiceNo}</span>
                <StatusBadge status={sale.status} />
              </DialogTitle>
              <DialogDescription>{formatDateTime(sale.createdAt)} · Billed by {sale.billedBy}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="bg-muted/40 rounded-lg p-3 text-sm">
                <p className="font-semibold">{sale.customerName}</p>
                <p className="text-[11px] text-muted-foreground">{sale.customerPhone}</p>
                {sale.customerAddress && <p className="text-[11px] text-muted-foreground">{sale.customerAddress}</p>}
                {sale.customerGstin && <p className="text-[11px] text-muted-foreground">GSTIN: {sale.customerGstin}</p>}
              </div>
              <div className="border border-border rounded-lg overflow-hidden">
                {sale.items.map((it, idx) => (
                  <div key={idx} className="flex items-start gap-2 p-2.5 border-b border-border last:border-0">
                    <Gem className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{it.name}</p>
                      <p className="text-[11px] text-muted-foreground">{it.productCode} · {it.purity} · {it.netWeight.toFixed(3)} g net</p>
                      {it.touch != null && (
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          Touch {fmtPct(it.touch)} + Wastage {fmtPct(it.wastage ?? 0)} = {fmtPct(it.touch + (it.wastage ?? 0))}
                          {' '}→ <span className="font-medium text-amber-600 dark:text-amber-400">{fmtG(it.fineWeight ?? 0)} fine</span> @ {formatCurrency(it.rate, currency)}/g
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      {it.quantity > 1 && <p className="text-[11px] text-muted-foreground">x{it.quantity}</p>}
                      <p className="text-sm font-semibold tabular-nums">{formatCurrency(it.total, currency)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5 text-sm">
                <Row label="Total Net Weight" value={fmtG(sale.items.reduce((sum, it) => sum + (it.netWeight || it.grossWeight || 0) * it.quantity, 0))} />
                {sale.items.some((it) => it.fineWeight != null) && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total Fine Gold</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400 tabular-nums">{fmtG(sale.items.reduce((sum, it) => sum + (it.fineWeight ?? 0) * it.quantity, 0))}</span>
                  </div>
                )}
                <div className="border-t border-border my-1" />
                <Row label="Sub Total" value={formatCurrency(sale.subtotal, currency)} />
                {sale.totalGst > 0 && <Row label="GST" value={formatCurrency(sale.totalGst, currency)} />}
                {sale.oldGoldAdjustment > 0 && <Row label="Old Gold Adj" value={`- ${formatCurrency(sale.oldGoldAdjustment, currency)}`} />}
                <div className="border-t border-border my-1" />
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Grand Total</span>
                  <span className="text-lg font-bold text-primary tabular-nums">
                    {formatCurrency(sale.grandTotal, currency)}
                  </span>
                </div>
                {sale.dueAmount > 0 && <div className="flex items-center justify-between text-rose-600 dark:text-rose-400"><span>Due</span><span className="font-medium">{formatCurrency(sale.dueAmount, currency)}</span></div>}
                <Row label="Payment Mode" value={paymentModeLabel(sale.paymentMode)} />
                {(sale.goldReceived ?? 0) > 0 && <Row label="Gold Received (fine)" value={formatGrams(sale.goldReceived ?? 0)} />}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1.5" />Print</Button>
              <Button onClick={onClose}>Close</Button>
            </DialogFooter>
          </>
        )}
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
  const [amount, setAmount] = React.useState(sale.dueAmount)
  const [mode, setMode] = React.useState<PaymentMode>('CASH')
  const [ref, setRef] = React.useState('')
  const [goldPay, setGoldPay] = React.useState<GoldPayState>(emptyGoldPay(defaultGoldRate))

  const goldCalc = mode === 'GOLD' ? calcGoldPay(goldPay) : null
  const payAmount = goldCalc ? goldCalc.value : amount
  const overDue = payAmount > sale.dueAmount + 0.001
  const valid = payAmount > 0 && !overDue

  return (
    <Dialog open onOpenChange={(o) => !isSaving && !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment — {sale.invoiceNo}</DialogTitle>
          <DialogDescription>Due: {formatCurrency(sale.dueAmount, currency)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5"><Label>Payment Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as PaymentMode)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PAYMENT_OPTIONS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {mode === 'GOLD' ? (
            <GoldPaymentFields value={goldPay} onChange={setGoldPay} currency={currency} dueAmount={sale.dueAmount} />
          ) : (
            <div className="space-y-1.5"><Label>Amount (₹)</Label><NumInput value={amount} onValueChange={setAmount} step="0.01" min="0" /></div>
          )}
          {needsReference(mode) && <div className="space-y-1.5"><Label>{mode === 'RTGS' ? 'UTR No.' : 'Reference'}</Label><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={mode === 'RTGS' ? 'RTGS / NEFT UTR number' : 'Transaction ID'} /></div>}
          {mode !== 'GOLD' && overDue && <p className="text-xs text-rose-500">Amount is more than the due {formatCurrency(sale.dueAmount, currency)}.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>Cancel</Button>
          <Button onClick={() => valid && onSave(payAmount, mode, ref, mode === 'GOLD' ? toGoldPayload(goldPay) : null)} disabled={!valid || isSaving}>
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
    </div>
  )
}
