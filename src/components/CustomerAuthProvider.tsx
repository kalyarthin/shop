"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
}

interface CustomerAuthContextValue {
  customer: CustomerProfile | null;
  loading: boolean;
  setCustomer: (customer: CustomerProfile | null) => void;
  refreshCustomer: () => Promise<void>;
  logout: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshCustomer = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCustomer(data.customer ?? null);
      }
    } catch {
      // Ignore network errors on initial check
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCustomer();
  }, [refreshCustomer]);

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setCustomer(null);
  };

  return (
    <CustomerAuthContext.Provider
      value={{ customer, loading, setCustomer, refreshCustomer, logout }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error("useCustomerAuth must be used within CustomerAuthProvider");
  return ctx;
}
