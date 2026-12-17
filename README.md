# Dast-e-Umeed WMS - Welfare Management System

## Quick Start

### 1. Install Dependencies
```powershell
npm install
```

### 2. Configure Environment
```powershell
Copy-Item .env.example .env
notepad .env
```
Add your Supabase credentials to `.env`:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Run Development Server
```powershell
npm run dev
```
Open http://localhost:3000

### 4. Build for Production
```powershell
npm run build
```
Output in `dist/` folder - deploy to Cloudflare Pages.

---

## Project Structure

```
src/
├── components/
│   ├── ui/           # Reusable UI components (Button, Input, Select, etc.)
│   └── layout/       # Layout components (Sidebar, Header)
├── contexts/
│   └── AuthContext.tsx  # Authentication state management
├── lib/
│   ├── supabase/     # Supabase client & queries
│   ├── auth/         # Auth helpers (role checks, formatting)
│   └── utils/        # Utility functions
├── pages/
│   ├── login/        # Login page
│   ├── admin/        # Admin pages (Dashboard + placeholders)
│   ├── finance/      # Finance pages (Dashboard, Donations, Aid, Statements, Summary)
│   └── president/    # President pages (Dashboard + placeholders)
├── types/            # TypeScript types
├── App.tsx           # Routing & role-based protection
└── main.tsx          # Entry point
```

---

## Day 3: Completed
- ✅ Login page with email/password
- ✅ Auth context with role-based access
- ✅ Three role dashboards (Admin, Finance, President)
- ✅ Profile page with CNIC/mobile validation
- ✅ Role-based sidebar navigation
- ✅ Route protection

## Day 4: Completed
- ✅ Finance Donations: List + Create form
- ✅ Finance Welfare Aid: List + Create form with file uploads
- ✅ Finance Statements: List + Upload (Official & Public)
- ✅ Finance Summary: Monthly/Yearly filters + Export buttons (PDF/Excel placeholders)

## Day 5: Next
- President approval workflow (approve/reject/correction)
- Detail pages with action buttons
- Audit logs for President
- PDF/Excel export implementation