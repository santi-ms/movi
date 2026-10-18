function bool(value: string | undefined, fallback: boolean) {
  if (value === undefined || value === "") return fallback;
  return value === "true" || value === "1";
}

function num(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const isProduction = process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";

export const env = {
  isProduction,
  databaseUrl: process.env.DATABASE_URL ?? "",
  secretKey: process.env.SECRET_KEY || (isProduction ? "" : "movi-dev-secret"),
  port: num(process.env.PORT, 8787),

  otpDevMode: bool(process.env.OTP_DEV_MODE, !isProduction),
  reviewPhone: process.env.REVIEW_PHONE ?? "",
  reviewCode: process.env.REVIEW_CODE ?? "",
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
    authToken: process.env.TWILIO_AUTH_TOKEN ?? "",
    from: process.env.TWILIO_FROM ?? "",
  },

  googleMapsKey: process.env.GOOGLE_MAPS_API_KEY ?? "",
  coverageMode: (process.env.COVERAGE_MODE === "strict" ? "strict" : "open") as "open" | "strict",
  simTimeScale: num(process.env.SIM_TIME_SCALE, 4),
  /** Si no hay conductores reales cerca, el pedido lo toma uno simulado. */
  simulatedDrivers: bool(process.env.SIMULATED_DRIVERS, true),
  /** Conductores nuevos quedan aprobados al registrarse (en producción, revisión manual). */
  driverAutoApprove: bool(process.env.DRIVER_AUTO_APPROVE, !isProduction),

  mpAccessToken: process.env.MP_ACCESS_TOKEN ?? "",
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? "",
};

export function assertEnv() {
  if (!env.databaseUrl) throw new Error("Falta DATABASE_URL");
  if (!env.secretKey) throw new Error("Falta SECRET_KEY en producción");
}
