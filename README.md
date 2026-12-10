# Jobify

Jobify is a full-stack job discovery and application tracking platform. It aggregates recent job listings, helps users manage applications on a Kanban board, and uses AI to compare resumes with job descriptions.

[![Telegram — @jobify_jobs](https://img.shields.io/badge/Telegram-@jobify_jobs-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/jobify_jobs)

**Telegram:** [**@jobify_jobs**](https://t.me/jobify_jobs) — new listings as they are published (View & Apply on each post).

[![Website — live demo](https://img.shields.io/badge/Website-live_demo-0F172A?style=for-the-badge&logo=googlechrome&logoColor=white)](https://jobify-jo.vercel.app/)

**Website:** [Jobify live demo](https://jobify-jo.vercel.app/)

*On GitHub, README links always open in the same tab ([GitHub removes `target="_blank"`](https://github.com/github/markup/issues/1677)). Use **Ctrl+click** (Windows) or **⌘+click** (Mac), or open links from the [live site](https://jobify-jo.vercel.app/) (footer / home hero) — those open Telegram in a new tab.*

### Normal user login (demo)

| | |
|---|---|
| **Email** | `joabera@gmail.com` |
| **Password** | `12345Jo` |

Sign in on the live site to browse jobs, save listings, and use the tracker.

### Admin login (demo)

| | |
|---|---|
| **Email** | `joadmin@gmail.com` |
| **Password** | `12345Jo` |

Sign in on the live site, then open **/admin** for the admin dashboard.

![Jobify](frontend/src/assets/home.png)

## Features

### Jobs & discovery

- Browse and search recent job listings (title, company, description)
- **Companies** directory (`/companies`) and company profile pages with aggregated open roles
- Filter by category, work mode, experience, date range, and source; optional “use my profile preferences” for logged-in users
- **Remembers your last job filters** on `/jobs` in the browser (restored when you return with no URL params)
- Show jobs from the latest seven days, ordered newest first
- Job detail view with **cleaned descriptions** (structured bullets, trimmed Telegram/channel footers)

### Applications & resume

- Save jobs and track application progress on a Kanban-style tracker
- **Apply with resume** on job detail: opens the listing’s apply link and downloads your saved resume file
- Upload a PDF, DOCX, or TXT resume for AI matching (Groq) against a job or pasted description

### Account & profile

- Register and sign in with email/password or Google OAuth
- Reset passwords by email
- Manage profile, job preferences, avatar, and optional **GitHub / LinkedIn / portfolio** links
- **Profile strength** checklist on the Career profile tab and subtle **action-needed** hints in the account menu when setup is incomplete

### Admin & data

- Admin dashboard for jobs, users, statistics, and manual scraping
- Telegram job scraping with hourly scheduling
- Outbound Telegram channel posts (cron + admin/manual) with dedup; View & Apply links to employer / Afriwork apply URLs
- Bot `/start job_<id>` for attribution (optional deep links); Jobify web opens with `utm_source=telegram` when using Open on Jobify (HTTPS)
- **Telegram Login** widget on Login/Register (`/setdomain` in @BotFather for your frontend URL)
- Employer names and locations normalized from scraped text; categories inferred when posts omit them

### UI

- Light/dark theme
- **Empty states** on jobs, companies, tracker columns, and detail pages when there is nothing to show
- **Wave shimmer loading skeletons** while lists are fetching

## Tech Stack

**Frontend**

- React 19
- Vite
- React Router
- Axios
- Tailwind CSS
- Chart.js

**Backend**

- Node.js
- Express
- Prisma ORM
- PostgreSQL
- JWT authentication
- Passport Google OAuth
- Nodemailer
- Groq AI
- Telegram scraping with Cheerio
- Cloudinary (profile avatars + resume files)

## Project Structure

```text
jobify/
├── backend/
│   ├── prisma/schema.prisma
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── scraper/
│   │   ├── ai/
│   │   └── utils/
│   └── server.js
└── frontend/
	└── src/
		├── api/
		├── components/
		├── context/
		└── pages/
```

## Requirements

- Node.js 18 or newer
- npm
- PostgreSQL database
- A Telegram bot token for scraping
- A Groq API key for resume scoring

Optional integrations:

- Google OAuth
- SMTP email provider such as Brevo
- Cloudinary for avatar uploads

## Local Setup

### 1. Clone and install dependencies

```bash
git clone <repository-url>
cd jobify

cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure the backend

Create `backend/.env`:

```env
DATABASE_URL=your_postgresql_connection_string
PORT=5000
FRONTEND_URL=http://localhost:5174

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

TELEGRAM_BOT_TOKEN=your_telegram_bot_token
GROQ_API_KEY=your_groq_api_key

# Optional Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# Optional SMTP email
EMAIL_HOST=sandbox.smtp.mailtrap.io
EMAIL_PORT=2525
EMAIL_USERNAME=your_smtp_username
EMAIL_PASSWORD=your_smtp_password
EMAIL_FROM=no-reply@example.com

# Cloudinary (required in production for avatars and resumes)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Optional API rate limits (defaults: 300 req / 15 min per IP; 12 AI scores / 15 min per user)
# RATE_LIMIT_API_WINDOW_MS=900000
# RATE_LIMIT_API_MAX=300
# RATE_LIMIT_AI_WINDOW_MS=900000
# RATE_LIMIT_AI_MAX=12

# Optional response cache for GET /api/jobs (default: in-memory, 60s TTL)
# CACHE_STORE=memory
# CACHE_STORE=redis
# REDIS_URL=redis://...
# CACHE_DEFAULT_TTL_SECONDS=60
```

Never commit `.env` files or real credentials to source control.

### Resume file storage (Cloudinary)

- Each saved resume version is uploaded as a **raw** asset under `jobify/resumes/` (public id `{versionId}.{pdf|docx|txt}`).
- The database stores the Cloudinary `secure_url` on `User` and `ResumeVersion`; view/download/scoring always go through the API (`GET /api/resume/current/file`, version file routes) so auth stays on your backend.
- **Production:** set all three `CLOUDINARY_*` variables. Without them, resume upload returns **503**.
- **Local development:** if Cloudinary is unset, files are written to `backend/uploads/resumes/` with a private `local:resume:…` reference; download only via `GET /api/resume/current/file` (JWT). There is no public `/uploads/resumes` static route.
- Deleting a history entry removes the object from Cloudinary (or local disk) when that version is deleted.
- **Optional backups:** `npm run cloudinary:backup` (from `backend/`) copies `jobify/resumes` and `jobify/avatars` into `jobify/backups/YYYY-MM-DD/` and deletes backup folders older than `CLOUDINARY_BACKUP_RETAIN_DAYS` (default 28). On the server, set `CLOUDINARY_BACKUP_ENABLED=true` for a weekly cron (default `0 3 * * 0` — Sunday 03:00 UTC; override with `CLOUDINARY_BACKUP_CRON`).

### 3. Initialize Prisma

The repository currently contains the Prisma schema but no migration history. For an initial development database:

```bash
cd backend
npx prisma generate
npx prisma db push
```

For production, use a reviewed Prisma migration workflow after the initial schema setup.

**Upgrading an existing database?** Run `npx prisma db push` (or your migration workflow) so the database matches `backend/prisma/schema.prisma`. Re-run the scraper or re-import jobs if you need fresh categories, locations, or company names.

### 4. Start the applications

In one terminal:

```bash
cd backend
npm run dev
```

In another terminal:

```bash
cd frontend
npm run dev
```

The frontend runs at `http://localhost:5174` and the API runs at `http://localhost:5000`.

## Frontend Environment

The frontend uses `http://localhost:5000` by default. To point it at another backend, create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
# Same bot as backend (Login widget only — not the API token)
VITE_TELEGRAM_BOT_USERNAME=JobifyJobsBot
```

**Telegram Login widget** — Telegram checks the browser hostname against the domain linked to your bot. In **@BotFather**: send `/setdomain`, choose **JobifyJobsBot** (or your bot), then enter only the hostname, e.g. `your-app.vercel.app` (no `https://`, path, or port). The login page must be opened on that same host. **`localhost` is not accepted**; local dev shows a short note instead of the widget. To test locally, use an HTTPS tunnel (ngrok, Cloudflare Tunnel), set `/setdomain` to the tunnel hostname, open the app at that URL, and set `VITE_TELEGRAM_LOGIN_FORCE=true` if needed.

Vite environment variables are embedded during the build, so rebuild after changing them.

## Scripts

### Frontend

```bash
npm run dev       # Start Vite development server
npm run build     # Create production build
npm run preview   # Preview production build locally
npm run lint      # Run ESLint
```

### Backend

```bash
npm run dev       # Start with Nodemon
npm start         # Start production server
```

## Job Scraper

The backend scraper reads recent posts from configured public Telegram channels and stores them in PostgreSQL. It runs automatically at the start of every hour while the backend process is running.

The public jobs endpoint filters records to the last seven days and orders them by `postedAt` descending. Telegram publication timestamps are stored when available. Posts without an external application URL use a unique Telegram message URL so they do not overwrite other posts from the same channel.

Each scraped job gets a **`category`** (Engineering, Sales, Marketing, etc.): the parser reads labels such as `Category:`, `Department:`, `Industry:`, or `Sector:` when present; otherwise `jobCategoryClassifier` infers from title and description. Re-scraping updates category with the latest post text and sets **`postedToTelegram: true`** (inbound scrape marker) and **`isArchived: false`** for Telegram-sourced rows so they stay visible after a fresh ingest. Outbound posts to your Jobify channel use **`telegramChannelPosted`**, **`telegramChannelPostedAt`**, and **`telegramChannelMessageId`** so the publish cron never duplicates listings. Jobs older than the listing window are **archived** (`isArchived: true`), not deleted. Employer **`company`** names and **`location`** fields are normalized on ingest for listing, filtering, and company pages.

An administrator can also start a scrape manually from the admin dashboard.

## API Overview

Base URL: `http://localhost:5000`

### Public routes

```text
GET  /api/jobs
GET  /api/jobs/:id
GET  /api/jobs/stats
GET  /api/companies
GET  /api/companies/:slug
POST /api/auth/register
POST /api/auth/login
POST /api/auth/forgot-password
PATCH /api/auth/reset-password/:token
GET  /api/auth/google
```

### Authenticated routes

```text
GET    /api/auth/me
PATCH  /api/auth/profile
PATCH  /api/auth/preferences
POST   /api/auth/avatar
GET    /api/tracker
POST   /api/tracker
PATCH  /api/tracker/:id
DELETE /api/tracker/:id
POST   /api/resume/score          (resume + jobId or jobDescription)
POST   /api/resume/score-file      (multipart; jobId or jobDescription)
POST   /api/resume/score-stored    (saved resume + jobId or jobDescription)
GET    /api/resume/current/file
```

Resume **apply-with-download** uses your authenticated saved resume (`GET /api/resume/current/file`) from the frontend when you choose Apply with resume on a job.

### Admin routes

All admin routes require a JWT belonging to an administrator.

```text
GET    /api/admin/stats
GET    /api/admin/jobs
POST   /api/admin/jobs
PATCH  /api/admin/jobs/:id
DELETE /api/admin/jobs/:id
GET    /api/admin/users
PATCH  /api/admin/users/:id/ban
PATCH  /api/admin/users/:id/unban
PATCH  /api/admin/users/:id/promote
DELETE /api/admin/users/:id
GET    /api/admin/scraper/status
POST   /api/admin/scraper/run
```

## Deployment

Deploy the frontend and backend as separate services.

### Backend on Render

Use a Node web service with:

```text
Root directory: backend
Build command: npm install && npx prisma generate
Start command: npm start
```

Configure these production variables in Render:

```env
DATABASE_URL=your_production_database_url
FRONTEND_URL=https://your-app.vercel.app
JWT_SECRET=your_production_secret
JWT_EXPIRES_IN=7d
GROQ_API_KEY=your_groq_api_key
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
GOOGLE_CALLBACK_URL=https://your-api.onrender.com/api/auth/google/callback
```

Add production SMTP and Cloudinary variables when those integrations are enabled. The backend must remain running for the hourly scraper to execute.

#### Response cache on Render (Redis / Key Value)

Public job listing endpoints (`GET /api/jobs`, filters, stats, etc.) are cached to reduce PostgreSQL load. **Locally** the default is an in-process store (`CACHE_STORE=memory`). **On Render**, use a managed **Key Value (Redis)** instance so cache entries are shared if the API ever runs more than one instance.

1. In the Render dashboard, create a **Key Value** store (Redis).
2. On your **web service**, add environment variables (Render can link the Redis **internal** URL automatically, or paste it manually):

   ```env
   CACHE_STORE=redis
   REDIS_URL=<from Render Key Value — prefer internal URL on the same region>
   CACHE_DEFAULT_TTL_SECONDS=60
   ```

3. Redeploy the backend. Logs on boot should include `[cache] Using Redis`.
4. **Smoke checks**
   - `GET https://your-api.onrender.com/api/health` → `{ "ok": true, "cache": "redis" }`
   - Same browser or `curl` session: call `GET /api/jobs?limit=1` twice within the TTL → second response header `X-Cache: HIT`
   - From your machine (optional): `cd backend && npm run cache:smoke` with the same `REDIS_URL` in `.env`

If `CACHE_STORE=redis` is set but `REDIS_URL` is missing, the app **falls back to memory** and logs a warning (safe for dev, not ideal for multi-instance production).

The same Redis connection is used for a **scraper distributed lock** (`jobify:scraper:lock`, optional `SCRAPER_LOCK_TTL_SECONDS`, default 3600) so hourly cron, startup scrape, and admin manual runs do not overlap across instances.

### Frontend on Vercel

Create a Vercel project using:

```text
Root directory: frontend
Build command: npm run build
Output directory: dist
```

Set this Vercel environment variable:

```env
VITE_API_URL=https://your-api.onrender.com
```

Set the Render `FRONTEND_URL` to the exact Vercel URL. This is required for CORS. Update Google OAuth authorized origins and callback URLs to use the production domains.

### Render free tier (sleep + jobs scraper)

Render web services spin down after ~15 minutes without **inbound** HTTP traffic. While asleep, the hourly scraper does not run and the API may be slow on first visit.

- The frontend pings `GET /api/health` on production (default every 14 minutes while a tab is open).
- On Render, the scraper runs automatically ~10 seconds after the server wakes (`SCRAPER_ON_STARTUP`, enabled by default on Render).
- Set `SCRAPER_ON_STARTUP=false` on Render if you only want the hourly cron (no scrape on every restart/wake).
- `SCRAPER_SKIP_STARTUP_IF_LOCKED` defaults to **true** on Render: after a wake, startup scrape is skipped if the Redis scraper lock is still held (avoids stacking on a long run or another instance).
- Local dev: startup scrape is **off** unless `SCRAPER_ON_STARTUP=true`.
- Hourly cron does not “catch up” missed ticks while the service was asleep (`execution:missed` is ignored).
- For 24/7 uptime without an open browser tab, use a free monitor (for example [UptimeRobot](https://uptimerobot.com)) to request `https://your-api.onrender.com/api/health` every 5–14 minutes.

Optional backend variables:

```env
SCRAPER_ON_STARTUP=true
SCRAPER_ON_STARTUP=false
STARTUP_SCRAPER_DELAY_MS=10000
SCRAPER_SKIP_STARTUP_IF_LOCKED=true
```

Optional Vercel variable (not recommended below ~5 minutes):

```env
VITE_BACKEND_PING_MS=840000
```

## Security Notes

- The API uses **helmet** for safer default HTTP headers (`X-Content-Type-Options`, `X-Frame-Options`, etc.). CSP is disabled on the API since the SPA is hosted separately; resume file downloads use `Cross-Origin-Resource-Policy: cross-origin` so the Vercel app can load blobs from Render.
- User and scraped text (profile bio, tracker notes, job descriptions, pasted resume/job text for scoring) is passed through **`sanitizeText`** (`xss` with no allowed tags) before save or AI scoring.
- Use separate production credentials; never reuse development secrets.
- Store secrets in Render/Vercel environment settings.
- Use a verified sender domain for production email.
- Rotate any credentials that have been exposed.
- Use HTTPS for both deployed services.
- Back up the production PostgreSQL database before schema changes.

## License

This project is being developed as a learning and portfolio project.

