"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MYANMAR_PHONE_REGEX = /^09\d{7,9}$/;

function normalizeMyanmarPhoneClient(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+9509")) return "09" + digits.slice(5);
  if (digits.startsWith("+959")) return "09" + digits.slice(4);
  if (digits.startsWith("9509")) return "09" + digits.slice(4);
  if (digits.startsWith("959")) return "09" + digits.slice(3);
  if (digits.startsWith("9") && digits.length >= 8 && digits.length <= 10) return "0" + digits;
  return digits;
}

function validatePasswordFormat(pw: string): string | null {
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(pw)) return "Include at least 1 uppercase letter (A-Z).";
  if (!/[a-z]/.test(pw)) return "Include at least 1 lowercase letter (a-z).";
  if (!/\d/.test(pw)) return "Include at least 1 number (0-9).";
  return null;
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/shop";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleAvatarChange = async (file: File | null) => {
    if (!file) return;
    setError("");
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Upload a JPG, PNG, or WebP profile photo under 5 MB.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/auth/avatar", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "Failed to upload profile photo.");
      }
      setAvatarUrl(data.avatarUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload profile photo.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) {
      nextErrors.name = "Name must be at least 2 characters.";
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      nextErrors.email = "Enter a valid email address (e.g., name@gmail.com).";
    }
    const normalizedPhone = normalizeMyanmarPhoneClient(phone.trim());
    if (!MYANMAR_PHONE_REGEX.test(normalizedPhone)) {
      nextErrors.phone = "Enter a valid Myanmar mobile number (e.g., 09 791 234 567).";
    }
    const pwError = validatePasswordFormat(password);
    if (pwError) {
      nextErrors.password = pwError;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: normalizedPhone,
          avatarUrl: avatarUrl || undefined,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.error?.details && typeof data.error.details === "object") {
          const mapped: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.error.details)) {
            if (Array.isArray(v) && typeof v[0] === "string") mapped[k] = v[0];
          }
          setFieldErrors(mapped);
        }
        throw new Error(data?.error?.message ?? "Unable to register.");
      }
      router.push(`/login?next=${encodeURIComponent(nextPath)}&registered=1`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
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
      <h1 style={{ fontSize: "24px", fontWeight: 800, marginBottom: "6px" }}>Create Account</h1>
      <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "20px" }}>
        Register to save your cart and shop KALYAR drops.
      </p>

      <form onSubmit={handleSubmit} noValidate autoComplete="off" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "999px",
              border: "1px solid var(--border-default)",
              backgroundColor: "var(--bg-subtle)",
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              fontSize: "12px",
              color: "var(--text-secondary)",
            }}
          >
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={avatarUrl} alt="Profile preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <span>Photo</span>
            )}
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="r-avatar" className="field-label">
              Profile Photo (Optional)
            </label>
            <input
              id="r-avatar"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleAvatarChange(e.target.files?.[0] ?? null)}
              style={{ fontSize: "12px", width: "100%" }}
            />
            {uploadingAvatar && (
              <p style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px" }}>
                Uploading photo...
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="r-name" className="field-label">
            Full Name
          </label>
          <input
            id="r-name"
            name="register_name"
            autoComplete="off"
            className="field-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            placeholder="e.g., Su Su"
            required
          />
          {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor="r-email" className="field-label">
            Email
          </label>
          <input
            id="r-email"
            name="register_email"
            type="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="field-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            placeholder="name@gmail.com"
            required
          />
          <p style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px" }}>
            Format: valid email address (e.g., name@gmail.com)
          </p>
          {fieldErrors.email && <p className="field-error">{fieldErrors.email}</p>}
        </div>

        <div>
          <label htmlFor="r-phone" className="field-label">
            Phone Number (Myanmar)
          </label>
          <div style={{ display: "flex", alignItems: "stretch", gap: "8px" }}>
            <div
              aria-label="Myanmar country code +95"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "0 12px",
                minHeight: "44px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-default)",
                backgroundColor: "var(--bg-subtle)",
                fontSize: "13px",
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              <svg width="22" height="15" viewBox="0 0 18 12" aria-hidden="true" style={{ borderRadius: "2px", display: "block" }}>
                <rect width="18" height="4" y="0" fill="#FECB00" />
                <rect width="18" height="4" y="4" fill="#34B233" />
                <rect width="18" height="4" y="8" fill="#EA2839" />
                <polygon
                  points="9,2.1 9.85,4.7 12.6,4.7 10.38,6.32 11.22,8.95 9,7.32 6.78,8.95 7.62,6.32 5.4,4.7 8.15,4.7"
                  fill="#FFFFFF"
                />
              </svg>
              <span className="mono">+95</span>
            </div>

            <input
              id="r-phone"
              name="register_phone"
              type="tel"
              autoComplete="off"
              className="field-input mono"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={Boolean(fieldErrors.phone)}
              placeholder="Phone Number"
              required
            />
          </div>
          <p style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px" }}>
            Myanmar format: 09 791 234 567 (or 9 791 234 567)
          </p>
          {fieldErrors.phone && <p className="field-error">{fieldErrors.phone}</p>}
        </div>

        <div>
          <label htmlFor="r-pass" className="field-label">
            Password
          </label>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <input
              id="r-pass"
              name="register_password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              className="field-input"
              style={{ paddingRight: "44px" }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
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
          <p style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px" }}>
            Format: 8+ characters with uppercase, lowercase, and a number
          </p>
          {fieldErrors.password && <p className="field-error">{fieldErrors.password}</p>}
        </div>

        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={loading || uploadingAvatar} style={{ width: "100%", marginTop: "4px" }}>
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "18px", textAlign: "center" }}>
        Already have an account?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          style={{ color: "var(--accent-primary)", fontWeight: 600, textDecoration: "underline" }}
        >
          Sign In
        </Link>
      </p>
    </div>
  );
}

export default function CustomerRegisterPage() {
  return (
    <main className="container" style={{ paddingTop: "48px", paddingBottom: "72px", maxWidth: "440px" }}>
      <Suspense fallback={<p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>Loading...</p>}>
        <RegisterForm />
      </Suspense>
    </main>
  );
}
