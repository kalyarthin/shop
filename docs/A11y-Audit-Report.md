# Accessibility Audit Report (WCAG 2.2 Level AA) — `FASHION CLOTH`

- **Scope**: Public Storefront (`/`, `/shop`, `/products/[slug]`, `/checkout`, `/login`, `/register`, `/orders/track`) & Private Admin (`/admin/*`)
- **Standard**: WCAG 2.2 Level AA + WAI-ARIA 1.2
- **Date**: 2026-12-22

---

## 1. Automated & Manual Checks Summary

| Check | Status | Notes |
| :--- | :--- | :--- |
| **Landmarks & Skip Link** | Pass | Added `.skip-link` (`Skip to main content`) in `(store)/layout.tsx` targeting `<main id="main-content">`. Semantic `<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>` used throughout. |
| **Dialog Focus Management** | Pass | `CartDrawer.tsx` and `SizeGuideModal.tsx` use `role="dialog" aria-modal="true"`, move focus to the `Close` button on open, close on `Escape` or backdrop click, and restore focus to the trigger element on close. |
| **Keyboard & Focus Visible** | Pass | Global `2px solid var(--border-focus)` `:focus-visible` outlines with `2px` offset across all buttons, links, inputs, selects, and textareas. |
| **Form Labels & Errors** | Pass | Every form control has an explicit `<label htmlFor="...">`, `aria-invalid`, and `role="alert"` / inline error messages. Icon-only buttons (`ThemeToggle`, password Eye/Eye-Slash) have descriptive `aria-label` and `aria-pressed`. |
| **Touch Targets (WCAG 2.5.8)** | Pass | Primary buttons (`.btn`), inputs (`.field-input`), and header navigation links enforce `min-height: 44px` (`≥ 40×40px` for compact icon controls). |
| **Color Contrast & Motion** | Pass | Light & Dark palettes maintain ≥ 4.5:1 text contrast; Hero blur scrim ensures white text legibility over photography; `prefers-reduced-motion` disables animations/transitions. |
