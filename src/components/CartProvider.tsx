"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface CartItem {
  variantId: string;
  productSlug: string;
  productName: string;
  color: string;
  size: string;
  unitPriceMmk: number;
  quantity: number;
  maxStock: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  totalCount: number;
  subtotalMmk: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => { ok: boolean; error?: string };
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "rawform_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore malformed localStorage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items, hydrated]);

  const addItem = (
    incoming: Omit<CartItem, "quantity">,
    qty = 1
  ): { ok: boolean; error?: string } => {
    if (incoming.maxStock <= 0) {
      return { ok: false, error: "This variant is sold out." };
    }

    let exceeded = false;
    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === incoming.variantId);
      if (existing) {
        const nextQty = existing.quantity + qty;
        if (nextQty > incoming.maxStock) {
          exceeded = true;
          return prev.map((i) =>
            i.variantId === incoming.variantId
              ? { ...i, quantity: incoming.maxStock, maxStock: incoming.maxStock }
              : i
          );
        }
        return prev.map((i) =>
          i.variantId === incoming.variantId ? { ...i, quantity: nextQty } : i
        );
      }
      return [...prev, { ...incoming, quantity: Math.min(qty, incoming.maxStock) }];
    });

    if (exceeded) {
      return { ok: false, error: "Maximum available stock reached." };
    }
    setIsOpen(true);
    return { ok: true };
  };

  const updateQuantity = (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(variantId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.variantId === variantId ? { ...i, quantity: Math.min(quantity, i.maxStock) } : i
      )
    );
  };

  const removeItem = (variantId: string) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const clearCart = () => setItems([]);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalMmk = items.reduce((sum, item) => sum + item.unitPriceMmk * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        totalCount,
        subtotalMmk,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
