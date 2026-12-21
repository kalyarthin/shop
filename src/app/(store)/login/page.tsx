"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCustomerAuth } from "@/components/CustomerAuthProvider";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/shop";
  const justRegistered = searchParams.get("registered") === "1";
  const oauthError = searchParams.get("oauth_error");
  const { setCustomer } = useCustomerAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Invalid email or password.");
      }
      setCustomer(data.customer);
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        backgroundColor: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-md)",
        padding: "28px",
      }}
    >
      <h1 style={{ fontSize: "24px", fontWeight: 800, marginBottom: "6px" }}>Sign In</h1>
      <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "20px" }}>
        Sign in to add items to your cart and place orders.
      </p>

      {justRegistered && (
        <div
          role="status"
          style={{
            padding: "10px 12px",
            borderRadius: "var(--radius-sm)",
            backgroundColor: "#ecfdf5",
            border: "1px solid #a7f3d0",
            color: "var(--status-success)",
            fontSize: "13px",
            marginBottom: "16px",
          }}
        >
          Account created successfully! Please sign in to continue.
        </div>
      )}

      {oauthError && (
        <div
          role="alert"
          style={{
            padding: "10px 12px",
            borderRadius: "var(--radius-sm)",
            backgroundColor: "#fef2f2",
            border: "1px solid #fca5a5",
            color: "var(--status-danger)",
            fontSize: "13px",
            marginBottom: "16px",
          }}
        >
          {oauthError}
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <div>
          <label htmlFor="u-email" className="field-label">
            Email
          </label>
          <input
            id="u-email"
            name="login_email"
            type="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="field-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div>
          <label htmlFor="u-pass" className="field-label">
            Password
          </label>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <input
              id="u-pass"
              name="login_password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              className="field-input"
              style={{ paddingRight: "44px" }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              style={{
                position: "absolute",
                right: "4px",
                minWidth: "40px",
                minHeight: "40px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-secondary)",
              }}
            >
              {showPassword ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: "100%", marginTop: "4px" }}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          margin: "20px 0 16px",
          color: "var(--text-secondary)",
          fontSize: "12px",
        }}
      >
        <span style={{ flex: 1, height: "1px", backgroundColor: "var(--border-default)" }} />
        <span>or continue with</span>
        <span style={{ flex: 1, height: "1px", backgroundColor: "var(--border-default)" }} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        <button
          type="button"
          onClick={() => {
            window.location.href = "/api/v1/auth/oauth/google";
          }}
          className="btn btn-secondary"
          style={{ width: "100%", textTransform: "none", fontSize: "13px" }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          Google
        </button>

        <button
          type="button"
          onClick={() => {
            window.location.href = "/api/v1/auth/oauth/facebook";
          }}
          className="btn btn-secondary"
          style={{ width: "100%", textTransform: "none", fontSize: "13px" }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#1877F2" d="M22 12c0-5.5-4.5-10-10-10S2 6.5 2 12c0 5 3.7 9.1 8.4 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7C18.3 21.1 22 17 22 12z" />
          </svg>
          Facebook
        </button>
      </div>

      <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "18px", textAlign: "center" }}>
        Don&apos;t have an account?{" "}
        <Link
          href={`/register?next=${encodeURIComponent(nextPath)}`}
          style={{ color: "var(--accent-primary)", fontWeight: 600, textDecoration: "underline" }}
        >
          Create Account
        </Link>
      </p>
    </div>
  );
}

export default function CustomerLoginPage() {
  return (
    <main className="container" style={{ paddingTop: "48px", paddingBottom: "72px", maxWidth: "440px" }}>
      <Suspense fallback={<p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>Loading...</p>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
