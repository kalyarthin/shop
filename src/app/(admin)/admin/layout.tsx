import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "KALYAR — Private Admin Portal",
  description: "Private operations and inventory dashboard.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "var(--admin-bg)",
        color: "var(--admin-text)",
      }}
    >
      {children}
    </div>
  );
}
