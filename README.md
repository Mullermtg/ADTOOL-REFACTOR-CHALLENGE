# Adtool Refactor Challenge

## 1. Setup

```bash
pnpm install && pnpm dev
```

Open http://localhost:3001.

---

## 2. The Challenge

Your task is to refactor the Facebook/Instagram pages management system. The current implementation fetches pages from **3 different API endpoints**, creating duplicates, race conditions, and inconsistent state.

### Folder Structure

```
src/
├── services/           # ← YOUR FOCUS: Refactor these
│   ├── facebookAdAccountService.ts   # Fetches via /me/accounts
│   ├── FBSingleAccountService.ts     # Fetches via /promote_pages
│   ├── pagesService.ts               # Another /me/accounts fetch
│   └── manualConnectPagesUtils.ts    # Yet another fetch source
├── state/
│   └── adAccountStore.ts             # Zustand store (can modify)
├── mock-api/           # DO NOT MODIFY
│   ├── mockData.ts                   # Mock API responses
│   └── mockFacebookApi.ts            # Simulates Facebook API
├── app/
│   └── page.tsx        # DO NOT MODIFY - Test UI
└── types/              # TypeScript definitions
```

### Key Details

- **Some pages only exist in certain endpoints** (e.g., "Coca Cola Zero" only in `/me/accounts`, not in `promote_pages`)
- **Some ad accounts lack `business.id`** (Nike, Tesla) — these can't auto-match pages and **require manual connection**
- **Manual connection is intentional** — not all pages can be auto-mapped, so users must be able to manually connect pages via the "+ Pages" button
- **Instagram profiles** sometimes need a fallback fetch per-page
- **Yellow "ghost" boxes** in the UI show missing pages that should be connected
- **`manual_connected` flag** must be preserved — don't lose manually connected pages on refresh

### Do NOT Modify

- `src/mock-api/*` — The mock data simulates real edge cases
- `src/app/page.tsx` — The UI is for testing, not the focus

---

## 3. Goal

We're **not** looking for a perfect solution or complete rewrite.

We want to see:

- **Good effort** — Show us your thinking process
- **Hand-raising** — If you're stuck or unsure, say so
- **Reasoning** — Explain why you made your choices

Focus on creating a **single source of truth** for pages. Ask yourself: what's the simplest architecture that eliminates duplicates and inconsistency?

---

## 4. Overview

After the challenge, we'll discuss:

- What issues did you find in the current implementation?
- Walk us through your solution and the tradeoffs you made
