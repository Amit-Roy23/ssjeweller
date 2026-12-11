import { NextRequest } from 'next/server'
import { z } from 'zod'
import { requirePermission } from '@/lib/auth/guards'
import { WorkshopService } from '@/lib/services/workshop.service'
import { jsonResponse, errorResponse } from '@/lib/api-helpers'

const reworkSchema = z.object({
  toStepIndex: z.number().int().nonnegative(),
  reason: z.string().trim().min(1, 'Reason is required'),
})

interface RouteParams {
  params: Promise<{ id: string }>
}

// POST /api/workshop/orders/[id]/rework - Send a work order back to an earlier step
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requirePermission('workshop:update_step')
    const { id } = await params
    const parsed = reworkSchema.safeParse(await request.json())
    if (!parsed.success) return errorResponse('Invalid rework data', 400, parsed.error.issues)

    const workOrder = await WorkshopService.reworkWorkOrder({
      workOrderId: id,
      toStepIndex: parsed.data.toStepIndex,
      reason: parsed.data.reason,
      actorUserId: user.id,
      actorUserName: user.name,
      ipAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
    })
    return jsonResponse({ success: true, workOrder })
  } catch (err: unknown) {
    return errorResponse((err as Error).message || 'Failed to send for rework', 400)
  }
}
