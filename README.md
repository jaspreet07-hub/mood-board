# Mood Board

Search the Art Institute of Chicago collection, pin artworks to your own boards, and add notes.
Built for the XDE Studios full stack assessment.

- **Live app:** `<FRONTEND_URL>`  ·  **API:** `<API_URL>`  ·  **Demo login:** `demo@moodboard.dev` / `Demo@1234`
- Note: the API is on Render's free tier and sleeps when idle. The first request after a pause can take ~30–50 seconds.

## Architecture

```
Browser (Next.js, Vercel) ──JSON + Bearer JWT──▶ FastAPI (Render) ──SQL──▶ PostgreSQL (Supabase/Neon)
                                                      └──HTTPS──▶ Art Institute of Chicago API
```
- The browser never calls the external API. `GET /search` on the backend calls it, trims the response
  to `{external_id, title, artist, image_url}`, and paginates (12 per page, max 50 pages).
- Auth: bcrypt-hashed passwords, JWT (HS256, 7 days) sent as `Authorization: Bearer`.
- Authorisation: every board/pin query is scoped by the token's `user_id` in SQL.
- Errors are always `{"error": "message"}`.

## Run locally

Prerequisites: Python 3.11+, Node 18+, a Postgres database (a free Supabase or Neon project works).

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                # fill in DATABASE_URL and JWT_SECRET
python migrate.py                                   # applies schema.sql
python seed.py                                      # optional: demo account with sample pins
uvicorn main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
cp .env.example .env.local
npm install && npm run dev                          # http://localhost:3000
```

## API

| Method | Path | Auth | Purpose | Success |
|---|---|---|---|---|
| POST | `/auth/register` | no | Create account, returns token | 201 |
| POST | `/auth/login` | no | Log in, returns token | 200 |
| GET | `/boards` | yes | List my boards (pin count + cover) | 200 |
| POST | `/boards` | yes | Create board | 201 |
| GET | `/boards/{id}` | yes | Board with its pins | 200 |
| PUT | `/boards/{id}` | yes | Update title/description | 200 |
| DELETE | `/boards/{id}` | yes | Delete board and its pins | 200 |
| POST | `/boards/{id}/pins` | yes | Save an artwork | 201 |
| PATCH | `/pins/{id}` | yes | Edit a pin's note | 200 |
| DELETE | `/pins/{id}` | yes | Remove a pin | 200 |
| GET | `/search?q=&page=` | yes | Search artworks (proxied) | 200 |
| GET | `/health` | no | Liveness check | 200 |

Error codes: 400 validation, 401 missing/invalid token or bad login, 404 not found, 409 duplicate
(email already registered, or artwork already on that board), 502 external API failure.

## Deployment

1. **Database:** create a Supabase/Neon project; run `python migrate.py` with its connection string.
   Use the *pooled / IPv4* connection string (Render's free tier has no IPv6) and keep `sslmode=require`.
2. **Backend (Render web service):** root `backend`, build `pip install -r requirements.txt`,
   start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Env vars: `DATABASE_URL`, `JWT_SECRET`,
   `CORS_ORIGINS=<your Vercel URL>` (no trailing slash).
3. **Frontend (Vercel):** root `frontend`, env var `NEXT_PUBLIC_API_URL=<Render URL>`.
4. Update `CORS_ORIGINS` on Render with the final Vercel URL, redeploy, then run `python seed.py` against the hosted DB.

## Key decisions and trade-offs

- **Raw SQL with psycopg + `schema.sql`** instead of an ORM: the schema is small, and the queries are easy to read and explain.
- **Other users' boards return 404, not 403**, so the API doesn't reveal which ids exist.
- **JWT in `localStorage`:** simple and fine for this scope, but exposed to XSS. With more time I'd use httpOnly cookies.
- **Pins store a copy** of title/artist/image URL, so a board still renders if the external API is down.
- **Data model is the suggested one**, with `ON DELETE CASCADE` and `unique(board_id, external_id)`.
- **One connection per request** (`autocommit`) rather than a pool: fine for the free tier and low traffic.

## Not finished / next steps

- No automated tests yet. I'd add pytest for auth and ownership checks first.
- No refresh tokens or logout-everywhere; no rate limiting on login.
- No tags, reordering, or share links. I'd add public read-only board links first.
- Search results aren't cached.

## AI tools disclosure

> **Edit this to be accurate before submitting.** Example: "I used Claude (Anthropic) to generate the initial
> scaffold of the backend and frontend. I then ran, reviewed and modified it, and wrote/checked <X>.
> Part A (APTITUDE.md) was done without any AI tools, in a single timed sitting."
