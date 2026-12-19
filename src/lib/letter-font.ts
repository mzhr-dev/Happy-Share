import { Fraunces } from "next/font/google";

// Fraunces: a soft, friendly serif, only on the reminder letter (loaded on that page alone).
export const letterFont = Fraunces({ subsets: ["latin"], variable: "--font-letter", style: ["normal", "italic"] });
