import { ProductionOrderState, PROD_STAGES } from '../models/ProductionOrderState.js';
import { ProductionShiftEntry } from '../models/ProductionShiftEntry.js';
import { StageHandover } from '../models/StageHandover.js';
import { Order } from '../models/Order.js';

export const STAGE_LABELS_AR = {
  FILM: 'إنتاج الفيلم',
  PRINT: 'الطباعة',
  LAMINATION: 'التبطين',
  SLITTER: 'السليتر',
  CUTTING: 'التقطيع',
  WAREHOUSE: 'المخزن',
  EXTERNAL: 'تشغيل خارجي',
};

export const JOB_TYPE_LABELS_AR = {
  INTERNAL: 'إنتاج داخلي',
  EXTERNAL_INBOUND: 'وارد من الخارج',
  EXTERNAL_OUTBOUND: 'صادر للخارج',
};

export const SHIFT_LABELS_AR = {
  1: 'الوردية الأولى',
  2: 'الوردية الثانية',
  3: 'الوردية الثالثة',
};

export const STATUS_LABELS_AR = {
  NOT_STARTED: 'لم يبدأ التشغيل',
  IN_PROGRESS: 'تحت التشغيل',
  AWAITING_HANDOVER: 'في انتظار الانتقال للمرحلة التالية',
  COMPLETED: 'مكتمل',
  SKIPPED: 'غير مطلوبة',
};

export function round3(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Format Date to YYYY-MM-DD in local server timezone.
 */
export function toDateStr(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Compute date range for today and last 7 days (inclusive of today).
 */
export function getDefaultDateRanges(refDateStr) {
  const todayStr = refDateStr || toDateStr(new Date());
  const todayDate = new Date(`${todayStr}T00:00:00`);
  const weekStart = new Date(todayDate);
  weekStart.setDate(todayDate.getDate() - 6);
  return {
    todayStr,
    weekStartStr: toDateStr(weekStart),
    weekEndStr: todayStr,
  };
}

/**
 * Build initial ordered stage progress array from selected required_stages.
 */
export function buildStagesArray(requiredStages = [], orderedQtyKg = 0, existingStages = []) {
  const uniqueReq = PROD_STAGES.filter((s) => requiredStages.includes(s));
  const finalReq = uniqueReq.length > 0 ? uniqueReq : [...PROD_STAGES];
  const existingMap = new Map((existingStages || []).map((st) => [st.stage, st]));

  return PROD_STAGES.map((stage) => {
    const isReq = finalReq.includes(stage);
    const seqIdx = finalReq.indexOf(stage);
    const prev = existingMap.get(stage);

    return {
      stage,
      is_required: isReq,
      sequence_order: isReq ? seqIdx + 1 : 0,
      status: isReq ? (prev?.status && prev.status !== 'SKIPPED' ? prev.status : 'NOT_STARTED') : 'SKIPPED',
      input_qty_kg: isReq ? (seqIdx === 0 ? round3(orderedQtyKg) : round3(prev?.accepted_in_qty_kg || 0)) : 0,
      produced_qty_kg: round3(prev?.produced_qty_kg || 0),
      waste_qty_kg: round3(prev?.waste_qty_kg || 0),
      handed_over_qty_kg: round3(prev?.handed_over_qty_kg || 0),
      accepted_in_qty_kg: round3(prev?.accepted_in_qty_kg || 0),
      remaining_qty_kg: 0,
      awaiting_transfer_qty_kg: 0,
      is_manually_completed: Boolean(prev?.is_manually_completed),
      started_at: prev?.started_at || null,
      completed_at: prev?.completed_at || null,
      last_activity_at: prev?.last_activity_at || null,
    };
  });
}

/**
 * Infer required stages from an active Order's specs when user didn't specify them manually.
 */
export function inferStagesFromSpecs({ filmSpec, printLamSpec, finishingSpec, jobType = 'INTERNAL' }) {
  if (jobType === 'EXTERNAL_INBOUND') {
    return ['LAMINATION', 'SLITTER', 'CUTTING'];
  }
  const list = ['FILM'];
  if (
    printLamSpec?.colors_count > 0 ||
    (printLamSpec?.colors_count_text && String(printLamSpec.colors_count_text).trim()) ||
    (printLamSpec?.ink_colors && String(printLamSpec.ink_colors).trim())
  ) {
    list.push('PRINT');
  }
  if (
    (printLamSpec?.lam1_substrate && String(printLamSpec.lam1_substrate).trim()) ||
    (printLamSpec?.lam2_substrate && String(printLamSpec.lam2_substrate).trim()) ||
    (printLamSpec?.glue_type && String(printLamSpec.glue_type).trim())
  ) {
    list.push('LAMINATION');
  }
  if (
    (finishingSpec?.slit_unit_width_cm && String(finishingSpec.slit_unit_width_cm).trim()) ||
    (finishingSpec?.slit_target_meters && String(finishingSpec.slit_target_meters).trim()) ||
    (finishingSpec?.slit_notes && String(finishingSpec.slit_notes).trim())
  ) {
    list.push('SLITTER');
  }
  if (
    (finishingSpec?.cut_dimensions && String(finishingSpec.cut_dimensions).trim()) ||
    (finishingSpec?.seal_type && String(finishingSpec.seal_type).trim()) ||
    (finishingSpec?.bag_shape && String(finishingSpec.bag_shape).trim()) ||
    (finishingSpec?.cutting_notes && String(finishingSpec.cutting_notes).trim())
  ) {
    list.push('CUTTING');
  }
  return list.length === 1 && !filmSpec ? [...PROD_STAGES] : list;
}

/**
 * Pure calculation core: recalculates a ProductionOrderState strictly from its
 * ProductionShiftEntry[] and StageHandover[] records.
 *
 * Guarantees:
 * - Good output (produced_qty_kg) and waste (waste_qty_kg) stay strictly separate.
 * - Downstream stage input_qty_kg increases ONLY on accepted handovers (not on stage open).
 * - total_final_good_kg reflects ONLY the last required stage (zero double-counting across stages).
 * - overall_status becomes COMPLETED ONLY when EVERY required stage is COMPLETED.
 */
export function computeOrderStateSnapshot(stateDoc, entries = [], handovers = []) {
  const reqStages = PROD_STAGES.filter((s) => (stateDoc.required_stages || []).includes(s));
  const finalReq = reqStages.length > 0 ? reqStages : [...PROD_STAGES];
  const existingMap = new Map((stateDoc.stages || []).map((st) => [st.stage, st]));

  let totalWasteAll = 0;
  let latestMovement = null;
  let anyStarted = false;
  let anyInProgress = false;
  let anyAwaitingHandover = false;
  let allCompleted = true;
  let currentStage = finalReq[0];

  const computedStages = PROD_STAGES.map((stage) => {
    const isReq = finalReq.includes(stage);
    const seqIdx = finalReq.indexOf(stage);
    const isFirstReq = seqIdx === 0;
    const isLastReq = seqIdx === finalReq.length - 1;
    const prev = existingMap.get(stage);

    if (!isReq) {
      return {
        stage,
        is_required: false,
        sequence_order: 0,
        status: 'SKIPPED',
        input_qty_kg: 0,
        produced_qty_kg: 0,
        waste_qty_kg: 0,
        handed_over_qty_kg: 0,
        accepted_in_qty_kg: 0,
        remaining_qty_kg: 0,
        awaiting_transfer_qty_kg: 0,
        is_manually_completed: false,
        started_at: null,
        completed_at: null,
        last_activity_at: null,
      };
    }

    const stageEntries = entries.filter((e) => e.stage === stage);
    const producedQty = round3(stageEntries.reduce((s, e) => s + (Number(e.produced_qty_kg) || 0), 0));
    const wasteQty = round3(stageEntries.reduce((s, e) => s + (Number(e.waste_qty_kg) || 0), 0));

    const outHandovers = handovers.filter((h) => h.from_stage === stage && h.status !== 'REJECTED');
    const handedOutQty = round3(outHandovers.reduce((s, h) => s + (Number(h.sent_qty_kg) || 0), 0));

    const inHandovers = handovers.filter(
      (h) => h.to_stage === stage && (h.status === 'ACCEPTED' || h.status === 'DISCREPANCY')
    );
    const acceptedInQty = round3(inHandovers.reduce((s, h) => s + (Number(h.received_qty_kg) || 0), 0));

    // Pending outgoing handover means waiting for next stage to receive
    const pendingOutHandovers = handovers.filter((h) => h.from_stage === stage && h.status === 'PENDING');

    // Stage input calculation:
    // First required stage starts with ordered_qty_kg (or accepted external inbound if higher).
    // Subsequent stages ONLY receive quantity from ACCEPTED handovers!
    const inputQty = isFirstReq
      ? round3(Math.max(Number(stateDoc.ordered_qty_kg) || 0, acceptedInQty))
      : acceptedInQty;

    // Remaining to produce inside this stage (strictly good output deducted from input, matching prompt example:
    // input 1000, produced 750, waste 23 => remaining 250)
    const remainingQty = round3(Math.max(0, inputQty - producedQty));
    const awaitingTransferQty = isLastReq
      ? 0
      : round3(Math.max(0, producedQty - handedOutQty));

    totalWasteAll = round3(totalWasteAll + wasteQty);

    const timestamps = [
      ...stageEntries.map((e) => e.created_at || new Date(`${e.production_date}T00:00:00`)),
      ...outHandovers.map((h) => h.sent_at || h.created_at),
      ...inHandovers.map((h) => h.accepted_at || h.created_at),
    ]
      .filter(Boolean)
      .map((d) => new Date(d));

    const startedAt = prev?.started_at || (timestamps.length > 0 ? new Date(Math.min(...timestamps)) : null);
    const lastActivityAt = timestamps.length > 0 ? new Date(Math.max(...timestamps)) : prev?.last_activity_at || null;
    if (lastActivityAt && (!latestMovement || lastActivityAt > latestMovement)) {
      latestMovement = lastActivityAt;
    }

    const hasActivity = producedQty > 0 || wasteQty > 0 || handedOutQty > 0;
    const manualDone = Boolean(prev?.is_manually_completed);
    let status = 'NOT_STARTED';
    let completedAt = prev?.completed_at || null;

    if (manualDone) {
      status = 'COMPLETED';
      if (!completedAt) completedAt = new Date();
    } else if (!hasActivity) {
      status = 'NOT_STARTED';
      completedAt = null;
    } else if (inputQty > 0 && producedQty + 0.001 >= inputQty) {
      if (!isLastReq && (awaitingTransferQty > 0.01 || pendingOutHandovers.length > 0)) {
        status = 'AWAITING_HANDOVER';
        completedAt = null;
      } else {
        status = 'COMPLETED';
        if (!completedAt) completedAt = lastActivityAt || new Date();
      }
    } else if (pendingOutHandovers.length > 0 && remainingQty <= 0.01) {
      status = 'AWAITING_HANDOVER';
      completedAt = null;
    } else {
      status = 'IN_PROGRESS';
      completedAt = null;
    }

    if (hasActivity || acceptedInQty > 0) anyStarted = true;
    if (status === 'IN_PROGRESS') anyInProgress = true;
    if (status === 'AWAITING_HANDOVER') anyAwaitingHandover = true;
    if (status !== 'COMPLETED') allCompleted = false;

    return {
      stage,
      is_required: true,
      sequence_order: seqIdx + 1,
      status,
      input_qty_kg: inputQty,
      produced_qty_kg: producedQty,
      waste_qty_kg: wasteQty,
      handed_over_qty_kg: handedOutQty,
      accepted_in_qty_kg: acceptedInQty,
      remaining_qty_kg: remainingQty,
      awaiting_transfer_qty_kg: awaitingTransferQty,
      is_manually_completed: manualDone,
      started_at: startedAt,
      completed_at: completedAt,
      last_activity_at: lastActivityAt,
    };
  });

  // Choose current active stage for timeline display
  const activeStageObj =
    computedStages.find((s) => s.is_required && s.status === 'IN_PROGRESS') ||
    computedStages.find((s) => s.is_required && s.status === 'AWAITING_HANDOVER') ||
    computedStages.find((s) => s.is_required && s.status === 'NOT_STARTED');

  if (allCompleted) {
    currentStage = 'DONE';
  } else if (activeStageObj) {
    currentStage = activeStageObj.stage;
  }

  let overallStatus = 'NOT_STARTED';
  if (allCompleted) {
    overallStatus = 'COMPLETED';
  } else if (anyInProgress) {
    overallStatus = 'IN_PROGRESS';
  } else if (anyAwaitingHandover) {
    overallStatus = 'AWAITING_HANDOVER';
  } else if (anyStarted) {
    overallStatus = 'IN_PROGRESS';
  }

  // Final good quantity = produced qty of LAST required stage (never double count stages!)
  const lastStageName = finalReq[finalReq.length - 1];
  const lastStageObj = computedStages.find((s) => s.stage === lastStageName);
  const totalFinalGood = round3(lastStageObj?.produced_qty_kg || 0);
  const remainingFinal = round3(Math.max(0, (Number(stateDoc.ordered_qty_kg) || 0) - totalFinalGood));

  return {
    stages: computedStages,
    overall_status: overallStatus,
    current_stage: currentStage,
    total_final_good_kg: totalFinalGood,
    total_waste_kg: totalWasteAll,
    remaining_final_kg: remainingFinal,
    last_movement_at: latestMovement,
  };
}

/**
 * Recalculate and persist a ProductionOrderState from MongoDB entries & handovers.
 * Also syncs parent Order.status non-destructively when linked to an active Order.
 */
export async function recalculateOrderState(stateId) {
  const state = await ProductionOrderState.findById(stateId);
  if (!state) return null;

  const [entries, handovers] = await Promise.all([
    ProductionShiftEntry.find({ state_id: state._id }).lean(),
    StageHandover.find({ state_id: state._id }).lean(),
  ]);

  const snapshot = computeOrderStateSnapshot(state.toObject(), entries, handovers);
  state.stages = snapshot.stages;
  state.overall_status = snapshot.overall_status;
  state.current_stage = snapshot.current_stage;
  state.total_final_good_kg = snapshot.total_final_good_kg;
  state.total_waste_kg = snapshot.total_waste_kg;
  state.remaining_final_kg = snapshot.remaining_final_kg;
  state.last_movement_at = snapshot.last_movement_at;
  await state.save();

  // Keep parent Order.status consistent with production tracking
  if (state.order_source === 'ORDER' && state.order_ref_id) {
    let parentStatus = null;
    if (snapshot.overall_status === 'COMPLETED') parentStatus = 'COMPLETED';
    else if (snapshot.overall_status === 'IN_PROGRESS' || snapshot.overall_status === 'AWAITING_HANDOVER') {
      parentStatus = 'IN_PROGRESS';
    }
    if (parentStatus) {
      await Order.findByIdAndUpdate(state.order_ref_id, { $set: { status: parentStatus } }).catch(() => {});
    }
  }

  return state;
}
