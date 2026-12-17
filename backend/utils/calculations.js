// ============================================================
// utils/calculations.js
// المعادلات الهندسية وحسابات الهالك والانحراف (مطابقة لشيت الإكسل)
// ============================================================

export const DENSITY = {
  LDPE: 0.92,
  HDPE: 0.95,
  SHRINK: 0.92,
  HEAVY: 0.92,
  PET: 1.38,
  BOPP: 0.91,
  CPP: 0.91,
  PP: 0.91,
  NYLON: 1.15,
  // الأسماء العربية المستخدمة في الشيت
  'لو': 0.92,
  'هاي': 0.95,
  'هاى': 0.95,
  'هاي محبب': 0.95,
  'هيفي': 0.92,
  'هيفى': 0.92,
  'شرنك': 0.92,
  'بولي استر': 1.38,
  'بولى استر': 1.38,
  'بولي بروبلين': 0.91,
  'بروبلين': 0.91,
  'كاست': 0.91,
};

export function resolveDensity(materialType, customDensity) {
  if (customDensity && Number(customDensity) > 0) return Number(customDensity);
  if (!materialType) return 0.92;
  const key = String(materialType).trim();
  return DENSITY[key] || DENSITY[key.toUpperCase()] || 0.92;
}

// 1. وزن الكيس بالجرام = (العرض × الطول × السمك × الكثافة × عدد الطبقات) / 10000
export function bagWeightGrams(widthCm, lengthCm, thicknessMicron, density, layers = 2) {
  if (!widthCm || !lengthCm || !thicknessMicron || !density) {
    throw new Error('bagWeightGrams: missing required parameters');
  }
  return (widthCm * lengthCm * thicknessMicron * density * layers) / 10000;
}

// 2. السمك العكسي من عينة = (الوزن × 10000) / (العرض × الطول × الكثافة × عدد الطبقات)
export function reverseThicknessMicron(sampleWeightG, widthCm, lengthCm, density, layers = 2) {
  if (!sampleWeightG || !widthCm || !lengthCm || !density) {
    throw new Error('reverseThicknessMicron: missing required parameters');
  }
  return (sampleWeightG * 10000) / (widthCm * lengthCm * density * layers);
}

// 3. طول الرول بالمتر = (صافي الوزن كجم × 1000000) / (العرض مم × السمك ميكرون × الكثافة)
export function rollLengthMeters(netWeightKg, widthMm, thicknessMicron, density) {
  if (!netWeightKg || !widthMm || !thicknessMicron || !density) {
    throw new Error('rollLengthMeters: missing required parameters');
  }
  return (netWeightKg * 1000000) / (widthMm * thicknessMicron * density);
}

// 4. صافي وزن البكرة
export function netRollWeight(grossKg, coreUnitKg = 0, coresCount = 1) {
  return grossKg - coreUnitKg * coresCount;
}

// 5. نسبة الهالك
export function wastePercentage(totalWasteKg, goodOutputKg) {
  const denom = goodOutputKg + totalWasteKg;
  return denom === 0 ? 0 : (totalWasteKg / denom) * 100;
}

// 6. الانحراف (العجز أو الزيادة = مجموع الهالك + الإنتاج الفعلي - الكمية المطلوبة)
export function orderVariance(goodOutputKg, totalWasteKg, orderedQtyKg) {
  return goodOutputKg + totalWasteKg - orderedQtyKg;
}

// 7. نوع الانحراف
export function varianceType(varianceKg) {
  if (varianceKg > 0.001) return 'OVER_PRODUCTION';
  if (varianceKg < -0.001) return 'SHORTAGE';
  return 'EXACT';
}
