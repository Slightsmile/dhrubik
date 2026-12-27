/** Single source of truth for the Pro offer shown on the landing page and in the app. */
export const PRO_PRICE_BDT = 199;
export const PRO_DURATION_DAYS = 30;
export const PRO_PRICE_LABEL = `৳${PRO_PRICE_BDT}`;
export const PRO_REFUND_DAYS = 7;
export const SUPPORT_EMAIL = "hello@dhrubik.app";
export const SITE_NAME = "Dhrubik";

/** Target BCS batches offered as a select on register/profile. */
export const BCS_BATCHES = [
  { value: "45th BCS", label: "৪৫তম বিসিএস" },
  { value: "46th BCS", label: "৪৬তম বিসিএস" },
  { value: "47th BCS", label: "৪৭তম বিসিএস" },
  { value: "48th BCS", label: "৪৮তম বিসিএস" },
  { value: "49th BCS", label: "৪৯তম বিসিএস" },
  { value: "50th BCS", label: "৫০তম বিসিএস" },
] as const;
