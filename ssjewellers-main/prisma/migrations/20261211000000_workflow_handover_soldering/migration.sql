-- Production flow change: after "Design & Cutting" come "Handover" (5) and "Soldering" (6);
-- the remaining steps keep their order after them.
-- Applies to every workflow template that has a Design & Cutting step and no Handover step yet,
-- and to open work orders that have not finished Design & Cutting (so their step indexes stay valid).

-- 1) Workflow templates
CREATE TEMP TABLE _wf_dc AS
SELECT s."workflowId", MIN(s."order") AS dc_order
FROM "WorkflowStep" s
WHERE lower(regexp_replace(s.name, '\s+', ' ', 'g')) IN ('design & cutting', 'design and cutting', 'design & cutting step')
  AND NOT EXISTS (
    SELECT 1 FROM "WorkflowStep" h WHERE h."workflowId" = s."workflowId" AND lower(h.name) = 'handover'
  )
GROUP BY s."workflowId";

UPDATE "WorkflowStep" s
SET "order" = s."order" + 2, "updatedAt" = NOW()
FROM _wf_dc d
WHERE s."workflowId" = d."workflowId" AND s."order" > d.dc_order;

INSERT INTO "WorkflowStep" ("id", "workflowId", "name", "order", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, d."workflowId", 'Handover', d.dc_order + 1, NOW(), NOW() FROM _wf_dc d
UNION ALL
SELECT gen_random_uuid()::text, d."workflowId", 'Soldering', d.dc_order + 2, NOW(), NOW() FROM _wf_dc d;

-- 2) Open work orders that have not completed Design & Cutting yet
CREATE TEMP TABLE _wo_dc AS
SELECT s."workOrderId", MIN(s."order") AS dc_order
FROM "WorkOrderStep" s
JOIN "WorkOrder" w ON w.id = s."workOrderId"
WHERE lower(regexp_replace(s."stepName", '\s+', ' ', 'g')) IN ('design & cutting', 'design and cutting')
  AND s.status NOT IN ('COMPLETED', 'APPROVED', 'SKIPPED')
  AND w.status NOT IN ('COMPLETED', 'APPROVED', 'CANCELLED')
  AND NOT EXISTS (
    SELECT 1 FROM "WorkOrderStep" h WHERE h."workOrderId" = s."workOrderId" AND lower(h."stepName") = 'handover'
  )
GROUP BY s."workOrderId";

UPDATE "WorkOrderStep" s
SET "order" = s."order" + 2, "updatedAt" = NOW()
FROM _wo_dc d
WHERE s."workOrderId" = d."workOrderId" AND s."order" > d.dc_order;

INSERT INTO "WorkOrderStep" ("id", "workOrderId", "stepId", "stepName", "order", "status", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, d."workOrderId", 'handover', 'Handover', d.dc_order + 1, 'PENDING'::"WorkStatusValue", NOW(), NOW() FROM _wo_dc d
UNION ALL
SELECT gen_random_uuid()::text, d."workOrderId", 'soldering', 'Soldering', d.dc_order + 2, 'PENDING'::"WorkStatusValue", NOW(), NOW() FROM _wo_dc d;

DROP TABLE _wf_dc;
DROP TABLE _wo_dc;
