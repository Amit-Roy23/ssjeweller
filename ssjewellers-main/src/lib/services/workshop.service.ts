import {
  MetalType,
  WorkPriority,
  WorkStatusValue,
  QCResult,
} from '@prisma/client'
import { db } from '@/lib/db'
import { generateWorkOrderId } from './sequence.service'

export interface CreateWorkOrderInput {
  productCode?: string | null
  productName: string
  customerName?: string | null
  workflowId: string
  grossWeightMg: bigint
  purity: string
  metal?: MetalType
  priority?: WorkPriority
  expectedCompletion: Date
  notes?: string | null
  assignedToId?: string | null
  createdByUserId: string
  createdByUserName: string
  ipAddress?: string | null
}

export interface UpdateStepInput {
  workOrderId: string
  stepIndex: number
  status: WorkStatusValue
  inputWeightMg?: bigint | null
  outputWeightMg?: bigint | null
  assignedToId?: string | null
  remarks?: string | null
  actorUserId: string
  actorUserName: string
  ipAddress?: string | null
}

export interface ReworkInput {
  workOrderId: string
  toStepIndex: number
  reason: string
  actorUserId: string
  actorUserName: string
  ipAddress?: string | null
}

export interface RecordQCInput {
  workOrderId: string
  weightChecked: boolean
  purityChecked: boolean
  designChecked: boolean
  stoneChecked: boolean
  finishingChecked: boolean
  result: QCResult
  remarks?: string | null
  checkedById: string
  checkedByName: string
  ipAddress?: string | null
}

export const WorkshopService = {
  /**
   * Creates a new Work Order with sequential steps copied from Workflow template.
   */
  async createWorkOrder(input: CreateWorkOrderInput) {
    return db.$transaction(async (tx) => {
      // 1. Fetch workflow template with steps
      const workflow = await tx.workflow.findUnique({
        where: { id: input.workflowId },
        include: { steps: { orderBy: { order: 'asc' } } },
      })

      if (!workflow) throw new Error('Workflow not found')
      if (workflow.steps.length === 0) throw new Error('Workflow has no defined steps')

      // 2. Generate atomic gap-free work ID (e.g. WF-10029)
      const workId = await generateWorkOrderId(tx)

      let assignedToName: string | null = null
      if (input.assignedToId) {
        const user = await tx.user.findUnique({ where: { id: input.assignedToId } })
        assignedToName = user?.name ?? null
      }

      // 3. Create work order
      const workOrder = await tx.workOrder.create({
        data: {
          workId,
          productCode: input.productCode || null,
          productName: input.productName,
          customerName: input.customerName || null,
          workflowId: workflow.id,
          workflowName: workflow.name,
          currentStepIndex: 0,
          grossWeightMg: input.grossWeightMg,
          purity: input.purity,
          metal: input.metal ?? MetalType.GOLD,
          priority: input.priority ?? WorkPriority.NORMAL,
          status: WorkStatusValue.ASSIGNED,
          assignedToId: input.assignedToId || null,
          assignedToName,
          expectedCompletion: input.expectedCompletion,
          notes: input.notes || null,
          steps: {
            create: workflow.steps.map((s, idx) => ({
              stepId: s.id,
              stepName: s.name,
              order: s.order,
              assignedToId: idx === 0 && input.assignedToId ? input.assignedToId : s.defaultUserId,
              status: idx === 0 ? WorkStatusValue.ASSIGNED : WorkStatusValue.PENDING,
            })),
          },
          history: {
            create: {
              userId: input.createdByUserId,
              userName: input.createdByUserName,
              action: 'CREATE_WORK_ORDER',
              details: `Created work order ${workId} (${input.productName}) under ${workflow.name}`,
            },
          },
        },
        include: {
          steps: { orderBy: { order: 'asc' } },
          history: true,
        },
      })

      // 4. Log audit
      await tx.auditLog.create({
        data: {
          userId: input.createdByUserId,
          userName: input.createdByUserName,
          action: 'CREATE_WORK_ORDER',
          entity: 'WorkOrder',
          entityId: workOrder.id,
          details: `Created work order ${workId} for ${input.productName}`,
          ipAddress: input.ipAddress || null,
        },
      })

      return workOrder
    })
  },

  /**
   * Updates the current step of a work order.
   *  - IN_PROGRESS: starts the step. Input weight = previous step's output (carried forward), else the order's gross.
   *  - COMPLETED:   records output weight + wastage, hands the piece to the next step with that weight.
   *  - Same status with assignedToId: reassigns the step.
   */
  async updateWorkOrderStep(input: UpdateStepInput) {
    return db.$transaction(async (tx) => {
      const workOrder = await tx.workOrder.findUnique({
        where: { id: input.workOrderId },
        include: { steps: { orderBy: { order: 'asc' } } },
      })

      if (!workOrder) throw new Error('Work order not found')
      if (workOrder.status === WorkStatusValue.CANCELLED) throw new Error('Work order is cancelled')
      const targetStep = workOrder.steps[input.stepIndex]
      if (!targetStep) throw new Error(`Step index ${input.stepIndex} does not exist`)

      const isStarting = input.status === WorkStatusValue.IN_PROGRESS && targetStep.status !== WorkStatusValue.IN_PROGRESS
      const isCompleting = input.status === WorkStatusValue.COMPLETED
      const isReassignOnly = input.status === targetStep.status && !isCompleting

      if ((isStarting || isCompleting) && input.stepIndex !== workOrder.currentStepIndex) {
        throw new Error(`Only the current step (${workOrder.steps[workOrder.currentStepIndex]?.stepName}) can be started or completed`)
      }
      if (isStarting && !(targetStep.status === WorkStatusValue.ASSIGNED || targetStep.status === WorkStatusValue.PENDING || targetStep.status === WorkStatusValue.REWORK_REQUIRED)) {
        throw new Error(`${targetStep.stepName} cannot be started from status ${targetStep.status}`)
      }
      if (isCompleting && targetStep.status !== WorkStatusValue.IN_PROGRESS) {
        throw new Error(`Start ${targetStep.stepName} before completing it`)
      }

      let assignedToName = targetStep.assignedToName
      const assignedToId = input.assignedToId !== undefined && input.assignedToId !== null ? input.assignedToId : targetStep.assignedToId
      if (input.assignedToId && input.assignedToId !== targetStep.assignedToId) {
        const assignedUser = await tx.user.findUnique({ where: { id: input.assignedToId } })
        if (!assignedUser) throw new Error('Assigned user not found')
        assignedToName = assignedUser.name
      }

      // Weight carried into this step: explicit value, else what the previous step handed over, else gross
      const carriedInMg = targetStep.inputWeightMg ?? workOrder.netWeightMg ?? workOrder.grossWeightMg
      const inputWeightMg = input.inputWeightMg ?? (isStarting ? carriedInMg : targetStep.inputWeightMg)
      const outputWeightMg = isCompleting ? (input.outputWeightMg ?? inputWeightMg ?? carriedInMg) : targetStep.outputWeightMg

      let wastageMg: bigint | null = targetStep.wastageMg
      if (isCompleting && inputWeightMg != null && outputWeightMg != null) {
        if (outputWeightMg > inputWeightMg) {
          throw new Error(`Output weight (${Number(outputWeightMg) / 1000} g) cannot be more than input weight (${Number(inputWeightMg) / 1000} g)`)
        }
        wastageMg = inputWeightMg - outputWeightMg
      }

      const updatedStep = await tx.workOrderStep.update({
        where: { id: targetStep.id },
        data: {
          status: input.status,
          inputWeightMg,
          outputWeightMg,
          wastageMg,
          assignedToId,
          assignedToName,
          remarks: input.remarks ?? targetStep.remarks,
          startedAt: isStarting ? new Date() : targetStep.startedAt,
          completedAt: isCompleting ? new Date() : targetStep.completedAt,
        },
      })

      // One wastage record per completed step (the client no longer posts a second one)
      if (isCompleting && wastageMg && wastageMg > 0n && inputWeightMg && inputWeightMg > 0n) {
        await tx.wastageRecord.create({
          data: {
            workOrderId: workOrder.id,
            workId: workOrder.workId,
            stepName: targetStep.stepName,
            userId: input.actorUserId,
            userName: input.actorUserName,
            inputWeightMg,
            outputWeightMg: outputWeightMg!,
            wastageWeightMg: wastageMg,
            wastageBps: Math.round(Number((wastageMg * 10000n) / inputWeightMg)),
          },
        })
      }

      let nextStepIndex = workOrder.currentStepIndex
      let nextStatus = workOrder.status
      let orderAssigneeId = workOrder.assignedToId
      let orderAssigneeName = workOrder.assignedToName

      if (isStarting) {
        nextStatus = WorkStatusValue.IN_PROGRESS
        orderAssigneeId = assignedToId
        orderAssigneeName = assignedToName
      } else if (isReassignOnly && input.stepIndex === workOrder.currentStepIndex) {
        orderAssigneeId = assignedToId
        orderAssigneeName = assignedToName
      } else if (isCompleting && input.stepIndex + 1 < workOrder.steps.length) {
        nextStepIndex = input.stepIndex + 1
        const nextStep = workOrder.steps[nextStepIndex]
        // Hand the piece (with its weight) to the next step; it becomes ready to start
        await tx.workOrderStep.update({
          where: { id: nextStep.id },
          data: { status: WorkStatusValue.ASSIGNED, inputWeightMg: outputWeightMg, startedAt: null, completedAt: null },
        })
        nextStatus = WorkStatusValue.IN_PROGRESS
        orderAssigneeId = nextStep.assignedToId
        orderAssigneeName = nextStep.assignedToName
      } else if (isCompleting) {
        nextStatus = WorkStatusValue.COMPLETED
      }

      const updatedWorkOrder = await tx.workOrder.update({
        where: { id: workOrder.id },
        data: {
          currentStepIndex: nextStepIndex,
          status: nextStatus,
          assignedToId: orderAssigneeId,
          assignedToName: orderAssigneeName,
          netWeightMg: isCompleting ? outputWeightMg : workOrder.netWeightMg,
          actualCompletion: nextStatus === WorkStatusValue.COMPLETED ? new Date() : workOrder.actualCompletion,
          version: { increment: 1 },
        },
        include: {
          steps: { orderBy: { order: 'asc' } },
          history: { orderBy: { timestamp: 'desc' } },
          qualityChecks: true,
          wastageRecords: true,
          workflow: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true } },
        },
      })

      const action = isReassignOnly ? 'STEP_REASSIGNED' : `STEP_${input.status}`
      const details = isReassignOnly
        ? `${targetStep.stepName} assigned to ${assignedToName ?? 'nobody'}`
        : `${targetStep.stepName} marked as ${input.status}` +
          (isStarting && inputWeightMg != null ? ` (In: ${(Number(inputWeightMg) / 1000).toFixed(3)} g)` : '') +
          (isCompleting && outputWeightMg != null ? ` (Out: ${(Number(outputWeightMg) / 1000).toFixed(3)} g${wastageMg ? `, Wastage: ${(Number(wastageMg) / 1000).toFixed(3)} g` : ''})` : '')

      await tx.workHistory.create({
        data: { workOrderId: workOrder.id, userId: input.actorUserId, userName: input.actorUserName, action, details },
      })
      await tx.auditLog.create({
        data: {
          userId: input.actorUserId,
          userName: input.actorUserName,
          action: 'UPDATE_WORK_STEP',
          entity: 'WorkOrder',
          entityId: workOrder.id,
          details: `${details} on ${workOrder.workId}`,
          ipAddress: input.ipAddress || null,
        },
      })

      return { workOrder: updatedWorkOrder, step: updatedStep }
    })
  },

  /**
   * Sends a work order back to an earlier (or the current) step for rework.
   * That step becomes ready again with the piece's current weight; every later step resets to PENDING.
   */
  async reworkWorkOrder(input: ReworkInput) {
    return db.$transaction(async (tx) => {
      const workOrder = await tx.workOrder.findUnique({
        where: { id: input.workOrderId },
        include: { steps: { orderBy: { order: 'asc' } } },
      })
      if (!workOrder) throw new Error('Work order not found')
      if (workOrder.status === WorkStatusValue.CANCELLED) throw new Error('Work order is cancelled')

      const lastReached = workOrder.status === WorkStatusValue.COMPLETED || workOrder.status === WorkStatusValue.APPROVED
        ? workOrder.steps.length - 1
        : workOrder.currentStepIndex
      const target = workOrder.steps[input.toStepIndex]
      if (!target) throw new Error(`Step index ${input.toStepIndex} does not exist`)
      if (input.toStepIndex > lastReached) throw new Error('Can only send back to a step the piece has already reached')
      if (!input.reason.trim()) throw new Error('A reason is required for rework')

      // The piece's current weight goes back into the rework step
      const currentWeightMg = workOrder.netWeightMg ?? workOrder.grossWeightMg

      for (let i = input.toStepIndex; i < workOrder.steps.length; i++) {
        const st = workOrder.steps[i]
        await tx.workOrderStep.update({
          where: { id: st.id },
          data: i === input.toStepIndex
            ? { status: WorkStatusValue.ASSIGNED, inputWeightMg: currentWeightMg, outputWeightMg: null, wastageMg: null, startedAt: null, completedAt: null, remarks: `Rework: ${input.reason}` }
            : { status: WorkStatusValue.PENDING, inputWeightMg: null, outputWeightMg: null, wastageMg: null, startedAt: null, completedAt: null },
        })
      }

      const updated = await tx.workOrder.update({
        where: { id: workOrder.id },
        data: {
          currentStepIndex: input.toStepIndex,
          status: WorkStatusValue.REWORK_REQUIRED,
          assignedToId: target.assignedToId,
          assignedToName: target.assignedToName,
          actualCompletion: null,
          version: { increment: 1 },
        },
        include: {
          steps: { orderBy: { order: 'asc' } },
          history: { orderBy: { timestamp: 'desc' } },
          workflow: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true } },
        },
      })

      const details = `Sent back to step ${input.toStepIndex + 1} (${target.stepName}): ${input.reason}`
      await tx.workHistory.create({
        data: { workOrderId: workOrder.id, userId: input.actorUserId, userName: input.actorUserName, action: 'REWORK', details },
      })
      await tx.auditLog.create({
        data: {
          userId: input.actorUserId,
          userName: input.actorUserName,
          action: 'REWORK_WORK_ORDER',
          entity: 'WorkOrder',
          entityId: workOrder.id,
          details: `${workOrder.workId}: ${details}`,
          ipAddress: input.ipAddress || null,
        },
      })

      return updated
    })
  },

  /**
   * Records Quality Check (QC) inspection result.
   */
  async recordQualityCheck(input: RecordQCInput) {
    return db.$transaction(async (tx) => {
      const workOrder = await tx.workOrder.findUnique({
        where: { id: input.workOrderId },
      })

      if (!workOrder) throw new Error('Work order not found')

      const qc = await tx.qualityCheck.create({
        data: {
          workOrderId: workOrder.id,
          workId: workOrder.workId,
          productName: workOrder.productName,
          weightChecked: input.weightChecked,
          purityChecked: input.purityChecked,
          designChecked: input.designChecked,
          stoneChecked: input.stoneChecked,
          finishingChecked: input.finishingChecked,
          result: input.result,
          remarks: input.remarks || null,
          checkedById: input.checkedById,
        },
      })

      const isApproved = input.result === QCResult.APPROVED
      const newStatus = isApproved ? WorkStatusValue.APPROVED : WorkStatusValue.REWORK_REQUIRED

      await tx.workOrder.update({
        where: { id: workOrder.id },
        data: {
          status: newStatus,
          actualCompletion: isApproved ? new Date() : null,
          version: { increment: 1 },
        },
      })

      await tx.workHistory.create({
        data: {
          workOrderId: workOrder.id,
          userId: input.checkedById,
          userName: input.checkedByName,
          action: isApproved ? 'QC_APPROVED' : 'QC_REJECTED',
          details: isApproved
            ? 'Quality inspection passed. Ready for catalog/delivery.'
            : `QC rejected: ${input.remarks || 'Needs rework'}`,
        },
      })

      await tx.auditLog.create({
        data: {
          userId: input.checkedById,
          userName: input.checkedByName,
          action: isApproved ? 'QC_APPROVED' : 'QC_REJECTED',
          entity: 'WorkOrder',
          entityId: workOrder.id,
          details: `QC inspection ${input.result} for ${workOrder.workId}`,
          ipAddress: input.ipAddress || null,
        },
      })

      return qc
    })
  },
}
