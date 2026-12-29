# 🇿🇲 Build One Zambia 

Full-stack web portal: **React** frontend + **Node.js / Express** backend.

---

## Project Structure

```
boz-portal/
├── backend/                  ← Node.js / Express API server
│   ├── src/
│   │   ├── index.js          ← Main server (all routes)
│   │   ├── db.js             ← JSON file key-value store
│   │   ├── auth.js           ← PBKDF2 hashing + JWT sessions
│   │   ├── leadership.js     ← National & provincial leaders
│   │   ├── news.js           ← News articles
│   │   ├── candidates.js     ← Election candidates
│   │   ├── registrations.js  ← Member / intern / agent sign-ups
│   │   ├── press.js          ← Press statements (with PDF download)
│   │   ├── elections.js      ← Polling results & aggregation
│   │   └── documents.js      ← Document library
│   ├── uploads/
│   │   └── leaders/          ← Leader portrait images (8 included)
│   ├── data/                 ← Auto-created; holds kv.json (database)
│   ├── .env                  ← Backend environment variables
│   └── package.json
│
├── frontend/
│   ├── dist/                 ← Production build (ready to deploy)
│   ├── src/                  ← React source (TypeScript + Vite)
│   ├── .env                  ← Frontend environment variables
│   └── package.json
│
├── start.sh                  ← One-command local start
└── README.md
```

---

## Quick Start (Local)

### 1. Start the backend

```bash
cd backend
npm install          # first time only
node src/index.js
```

The API will be available at **http://localhost:3001**

### 2. Serve the frontend

The `frontend/dist/` folder is a fully built static site. Serve it with any tool:

```bash
# Option A — npx serve (zero install)
npx serve frontend/dist

# Option B — Python
python3 -m http.server 3000 --directory frontend/dist

# Option C — copy dist/ to your web server's public folder
```

Open **http://localhost:3000** in your browser.

---

## Admin Login

There is no default admin password. Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` yourself in `backend/.env` before starting the server — if `ADMIN_PASSWORD` is unset, the superadmin shortcut login is disabled entirely (see Environment Variables below).

> ⚠️ **Never commit real values for these to git.** Choose your own strong, unique password — don't reuse any password that has ever appeared in this repo's history.

---

## Environment Variables

### backend/.env — required for the app to start safely

```env
PORT=3001
JWT_SECRET=              # required in production — a long random string. If unset, a
                          # random one is generated at boot, which invalidates every
                          # login on restart. Never reuse the example value below.
ADMIN_USERNAME=superadmin
ADMIN_PASSWORD=          # required to enable the superadmin shortcut login at all —
                          # if unset, that login is disabled entirely rather than
                          # falling back to a known default (this repo is public).
ADMIN_PIN=                # required for admin actions that ask for a confirmation PIN
```

### backend/.env — required for specific features to work

Each of these powers one feature; the app runs without them, but that feature won't.

```env
# Payments (Flutterwave) — without these, checkout card/mobile-money payment fails
FLUTTERWAVE_PUBLIC_KEY=
FLUTTERWAVE_SECRET_KEY=
# Lets Flutterwave confirm payments directly, even if the customer closes the page.
# Any long random text; enter the same value in Flutterwave > Settings > Webhooks
# (Secret hash) with this URL, and turn on webhook retries:
#   https://www.bozplans.org/make-server-8fca9621/gateway/webhook
# (Not the backend's own railway.app address: Railway can show a browser check
# there, which Flutterwave cannot pass.)
# Open that URL in a browser to check: it shows {"ready":true} once both keys are set.
FLUTTERWAVE_SECRET_HASH=

# SMS OTP verification (Twilio Verify) — without these, phone verification during
# registration fails
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VERIFY_SERVICE_SID=

# Transactional email (Resend) — without this, no confirmation/notification emails send
RESEND_API_KEY=
EMAIL_FROM_ADDRESS=
EMAIL_FROM_NAME=

# Durable Postgres persistence — without this, data only lives in the in-memory
# store + a local JSON file, which is lost on redeploy on most hosts (Railway's
# filesystem is ephemeral). Strongly recommended for any real deployment.
DATABASE_URL=

# CORS — comma-separated list of frontend origins allowed to call this API
ALLOWED_ORIGINS=https://www.bozplans.org,https://bozplans.org

# Used to build links inside outgoing emails (password reset, verification, etc.)
SITE_URL=https://www.bozplans.org
BACKEND_URL=https://api.bozplans.org
VERIFY_BASE_URL=https://www.bozplans.org
```

### frontend/.env

```env
VITE_API_URL=http://localhost:3001
```

For production, set `VITE_API_URL` to your backend's public URL (e.g. `https://api.bozplans.org`), then rebuild the frontend:

```bash
cd frontend
npm run build
```

---

## Deploying to Production

### Backend (Node.js server)

Deploy to any Node.js host (Railway, Render, VPS, etc.):

```bash
# On your server:
cd backend
npm install --production
node src/index.js
```

Recommended: use **PM2** for process management:

```bash
npm install -g pm2
pm2 start src/index.js --name boz-backend
pm2 save
pm2 startup
```

### Frontend (static files)

Upload `frontend/dist/` to:
- **Netlify** — drag and drop the `dist/` folder
- **Vercel** — `vercel --prod` from the `frontend/` directory
- **Nginx / Apache** — copy `dist/` to your web root

**Nginx example config:**

```nginx
server {
    listen 80;
    server_name bozplans.org www.bozplans.org;
    root /var/www/boz/frontend/dist;
    index index.html;

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Backend proxy
    location /make-server-8fca9621/ {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /uploads/ {
        proxy_pass http://localhost:3001/uploads/;
    }
}
```

---

## Leadership Images

All 8 national leadership portraits are included and displayed:

| Name | Position |
|------|----------|
| Vincent Kafula | Presidential  |
| to be appointed| Deputy President |
| to be appointed | Secretary General |
|to be appointed | Deputy Secretary General |
| to be appointed | Chairperson |
| to be appointed | Deputy Chairperson |
| to be appointed | Treasurer General |
| to be appointed| Deputy Treasurer General |

Images are served from `backend/uploads/leaders/` and automatically referenced when the backend seeds the database on first start.

---

## Data Persistence

All data is stored in `backend/data/kv.json`. This file is created automatically on first run.

- **Back up** this file regularly in production
- To **reset** the portal to a clean state, delete `kv.json` and restart

---

## API Endpoints (summary)

All routes are prefixed with `/make-server-8fca9621`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | — | Server health check |
| POST | `/auth/login` | — | Login → JWT token |
| GET | `/leadership` | — | List all leaders |
| GET | `/news/posts` | — | List published news |
| GET | `/candidates` | — | List candidates |
| POST | `/register/member` | — | Member registration |
| POST | `/register/internship` | — | Internship application |
| POST | `/register/agent` | — | Polling agent application |
| GET | `/press` | — | Press statements |
| GET | `/press/:id/download` | — | Download statement PDF |
| GET | `/documents/:id/download` | — | Download document |
| POST | `/candidates` | Admin | Add candidate |
| POST | `/news/posts` | Admin | Create news post |
| POST | `/leadership` | Admin | Add leader |

Full API documentation: see `API_DOCUMENTATION.md`
