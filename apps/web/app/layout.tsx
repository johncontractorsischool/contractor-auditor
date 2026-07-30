import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "Contractor Presence Audit", template: "%s | Contractor Presence Audit" },
  description: "A clear, evidence-backed website readiness audit for newly licensed California contractors."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
