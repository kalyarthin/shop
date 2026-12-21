import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "RAWFORM — Private Admin Portal",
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
        backgroundColor: "#0b0b0c",
        color: "#f4f4f5",
      }}
    >
      {children}
    </div>
  );
}
