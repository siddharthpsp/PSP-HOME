# FamSure — Family Investments & Insurance Tracker

## Original Problem Statement
Build an app for our family investments like LIC and life insurance, medical insurance with all the details, including reminder date for every payment, reminder for maturity, all the details that what we will get in the insurance (what is included). So all family members can see. Also a PDF upload option so it will save the insurance copy and payment receipts and summarise via AI automatically when we upload.

## User Choices
- Auth: Simple shared family login (single password)
- AI: Claude Sonnet 4.5 (anthropic, via Emergent Universal Key)
- Reminders: In-app / dashboard only
- File storage: Cloud object storage (Emergent)
- Categories: LIC, Life, Medical, Vehicle, Term, ULIP, Mutual Fund/SIP, Fixed Deposit

## Architecture
- Backend: FastAPI + MongoDB (motor)
- Frontend: React 19 + Tailwind + Shadcn UI + sonner toasts
- Storage: Emergent object storage
- AI: emergentintegrations LlmChat → claude-sonnet-4-5-20250929
- Theme: Organic & Earthy (Sage `#4A6741`, Terracotta gold `#E8B059`, warm bg `#FDFBF7`), Manrope + IBM Plex Sans

## Implemented (2026-06-23)
- Shared family password auth (`/api/auth/login`, `/api/auth/check`); Bearer token = the password
- Policies CRUD: POST/GET/GET-by-id/PUT/DELETE `/api/policies` with category filter
- Documents per policy: upload PDF/image → object storage; AI summary (PDFs) via Claude
- File download (`/api/documents/{id}/file`) supports `?auth=` query param for `<a>` tags
- Dashboard endpoint: totals, by-category, by-member, upcoming payments (≤60d), upcoming maturities (≤365d)
- Frontend pages: Login, Dashboard (stats + reminders), Policies list (search + category filter), Add/Edit form, Policy Detail (info + upload + docs with inline AI summary)
- Empty states, toasts, accessible 44px+ tap targets, data-testids on all interactive elements

## Backlog
### P1
- Email/SMS reminders (SendGrid/Twilio)
- OCR for scanned PDFs / image policies (no extractable text fallback only)
- Editable family-member chips (rename) and per-member avatar colors
- Per-payment history log (mark premium as paid → auto-advance next_payment_date)

### P2
- Export to CSV / printable family-wallet PDF
- Encrypted document download, share-with-relative read-only links
- Dark mode
- Multi-family workspaces / individual sub-accounts

## Test Credentials
See `/app/memory/test_credentials.md` (family password = `family123`).
