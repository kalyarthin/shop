import type { ReactNode } from "react";
import { CustomerAuthProvider } from "@/components/CustomerAuthProvider";
import { CartProvider } from "@/components/CartProvider";
import { Header } from "@/components/Header";
import { CartDrawer } from "@/components/CartDrawer";
import { Footer } from "@/components/Footer";

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <CustomerAuthProvider>
      <CartProvider>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Header />
        <CartDrawer />
        {children}
        <Footer />
      </CartProvider>
    </CustomerAuthProvider>
  );
}
