import { divRoundHalfUp } from "@/lib/money";

/** balance × annual rate / 12 / 100, rounded half-up to the cent. rateBp: 12% = 1200. */
export function monthlyInterest(balanceCents: number, rateBp: number): number {
  if (balanceCents <= 0 || rateBp <= 0) return 0;
  // cents × (bp / 100 / 100) / 12 = cents × bp / 120000
  return divRoundHalfUp(balanceCents * rateBp, 120_000);
}
