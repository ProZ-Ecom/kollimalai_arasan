export interface ShippingCalculationResult {
  courierType: "st_courier" | "mss" | "shiprocket";
  courierName: string;
  totalWeightKg: number;
  billableKg: number;
  ratePerKg?: number;
  shippingZone?: string;
  shippingCharge: number;
  rateDescription: string;
}

const ST_COURIER_TN_STATES = new Set([
  "tamil nadu",
  "tamilnadu",
  "tn",
  "puducherry",
  "pondicherry",
  "py",
]);

const ST_COURIER_SOUTH_STATES = new Set([
  "andhra pradesh",
  "andhrapradesh",
  "ap",
  "kerala",
  "kl",
  "karnataka",
  "ka",
  "telangana",
  "ts",
  "tg",
]);

export function getSTCourierRateInfo(state?: string | null): {
  ratePerKg: number;
  zoneLabel: string;
} {
  const normalized = (state || "").trim().toLowerCase().replace(/\s+/g, " ");

  if (!normalized) {
    return {
      ratePerKg: 40,
      zoneLabel: "Tamil Nadu",
    };
  }

  if (ST_COURIER_TN_STATES.has(normalized)) {
    return {
      ratePerKg: 40,
      zoneLabel: state!.trim(),
    };
  }

  if (ST_COURIER_SOUTH_STATES.has(normalized)) {
    return {
      ratePerKg: 120,
      zoneLabel: state!.trim(),
    };
  }

  return {
    ratePerKg: 150,
    zoneLabel: state!.trim(),
  };
}

export function calculateVariantWeightKg(unitPrice?: {
  weight_kg?: number | string | any;
  unit_value?: number | string | any;
  product_units?: { code?: string; name?: string } | null;
} | null): number {
  if (!unitPrice) return 0.5;

  const rawWeight = Number(unitPrice.weight_kg);

  // Derive weight from unit_value and product_units code/name if possible
  const unitCode =
    unitPrice.product_units?.code?.toLowerCase() ||
    unitPrice.product_units?.name?.toLowerCase();
  const unitVal = Number(unitPrice.unit_value);

  if (!isNaN(unitVal) && unitVal > 0 && unitCode) {
    if (unitCode === "mg") {
      return Number((unitVal / 1000000).toFixed(6));
    }
    if (
      unitCode === "g" ||
      unitCode === "gm" ||
      unitCode === "gram" ||
      unitCode === "grams" ||
      unitCode === "ml"
    ) {
      return Number((unitVal / 1000).toFixed(3));
    }
    if (
      unitCode === "kg" ||
      unitCode === "kilogram" ||
      unitCode === "kilograms" ||
      unitCode === "l" ||
      unitCode === "litre" ||
      unitCode === "liter"
    ) {
      return Number(unitVal.toFixed(3));
    }
  }

  // If weight_kg is explicitly customized and not 0.5 default
  if (!isNaN(rawWeight) && rawWeight > 0) {
    return rawWeight;
  }

  return 0.5;
}

/**
 * Calculate shipping charges according to courier rules:
 * - ST Courier (state-based):
 *     - Tamil Nadu & Puducherry: ₹40 per kg
 *     - Andhra Pradesh, Kerala, Karnataka, Telangana: ₹120 per kg
 *     - All other states in India: ₹150 per kg
 *     - Defaults to ₹40 per kg when no delivery state is selected yet
 * - MSS (Mettur Super Services): ₹200 flat for 1 - 20 kg
 * Note: Free shipping is completely eliminated.
 */
export function calculateShippingCharge(
  courierType: "st_courier" | "mss" | "shiprocket" = "st_courier",
  totalWeightKg: number = 0.5,
  state?: string | null
): ShippingCalculationResult {
  const safeWeight = Math.max(0.01, Number(totalWeightKg) || 0.5);

  if (courierType === "mss") {
    // 1 to 20 kg -> ₹200 flat
    const blocks = Math.max(1, Math.ceil(safeWeight / 20));
    const shippingCharge = blocks * 200;
    return {
      courierType: "mss",
      courierName: "Mettur Super Services (MSS)",
      totalWeightKg: Number(safeWeight.toFixed(3)),
      billableKg: Math.ceil(safeWeight),
      shippingCharge,
      rateDescription: blocks === 1 ? "₹200 (1 - 20 kg)" : `₹${shippingCharge} (${blocks} × 20 kg)`,
    };
  }

  if (courierType === "shiprocket") {
    // Shiprocket Pan-India Express (Delhivery/Bluedart): ₹60 per kg
    const billableKg = Math.max(1, Math.ceil(safeWeight));
    const shippingCharge = billableKg * 60;
    return {
      courierType: "shiprocket",
      courierName: "Shiprocket Express (All India)",
      totalWeightKg: Number(safeWeight.toFixed(3)),
      billableKg,
      ratePerKg: 60,
      shippingCharge,
      rateDescription: `₹${shippingCharge} (₹60 × ${billableKg} kg)`,
    };
  }

  // ST Courier: state-based rate per kg (within 1kg -> 1 * rate, above 1kg -> ceil(kg) * rate)
  const billableKg = Math.max(1, Math.ceil(safeWeight));
  const { ratePerKg, zoneLabel } = getSTCourierRateInfo(state);
  const shippingCharge = billableKg * ratePerKg;
  const hasState = Boolean(state && state.trim());

  return {
    courierType: "st_courier",
    courierName: "ST Courier",
    totalWeightKg: Number(safeWeight.toFixed(3)),
    billableKg,
    ratePerKg,
    shippingZone: zoneLabel,
    shippingCharge,
    rateDescription: hasState
      // ? `₹${shippingCharge} (₹${ratePerKg}/kg × ${billableKg} kg · ${zoneLabel})`
      // : `₹${shippingCharge} (₹${ratePerKg}/kg × ${billableKg} kg · varies by state)`,
      ? `₹${shippingCharge}`
      : `₹${shippingCharge}`,
  };
}

