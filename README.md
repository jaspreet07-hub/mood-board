# Mood Board

A small web app where you search the Art Institute of Chicago's collection, pin artworks onto your own boards, and add notes to them. I built it for the XDE Studios Full Stack Developer Intern assessment.

- Live app: https://mood-board-blue.vercel.app
- API: https://mood-board-skbg.onrender.com
- Repo: https://github.com/jaspreet07-hub/mood-board
- Demo login: demo@moodboard.dev / Demo@1234

The API runs on Render's free plan, so it sleeps when idle. The first request after a quiet spell can take about 50 seconds. Opening `/health` first wakes it up.

## How it works

The frontend is Next.js on Vercel. It connects to a FastAPI backend on Render, which connects to a PostgreSQL database on Supabase. The backend is also the only thing that communicates with the Art Institute API, so the browser never calls it directly. Search results are trimmed to the few fields the frontend needs.

Passwords are hashed with bcrypt and sessions are JWTs sent in the `Authorization` header. Every board and pin query is filtered by the user id from the token, so you can only see and change your own. All errors come back as `{"error": "message"}`.

## Running it locally

You'll need Python 3.11+, Node 18+ and a Postgres database (a free Supabase or Neon project works).

Backend:

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Fill in `.env` with `DATABASE_URL` (ending in `?sslmode=require`), `JWT_SECRET` and `CORS_ORIGINS` (`http://localhost:3000`). Then:

```bash
python migrate.py
python seed.py
uvicorn main:app --reload --port 8000
```

Frontend, in a second terminal:

```bash
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` in `.env.local` to `http://localhost:8000`, and the app runs at http://localhost:3000.

## API endpoints

- `POST /auth/register`, `POST /auth/login`: create an account or log in, returns a token
- `GET /boards`, `POST /boards`: list my boards, create one
- `GET /boards/{id}`, `PUT /boards/{id}`, `DELETE /boards/{id}`: read, update or delete a board
- `POST /boards/{id}/pins`: save an artwork to a board
- `PATCH /pins/{id}`, `DELETE /pins/{id}`: edit a pin's note, remove a pin
- `GET /search?q=&page=`: search the museum collection, 12 results per page
- `GET /img/{image_id}`: image proxy (explained below)
- `GET /health`: health check

Everything except register, login, `/img` and `/health` needs a token. Status codes: 400 for bad input, 401 for a missing or invalid token, 404 for anything not found (including other people's boards), 409 for duplicates, 502 when the museum API is down.

## Decisions I made

- **Plain SQL instead of an ORM.** The schema is small, and I wanted every query to be easy to read and explain. The tables are in `backend/schema.sql`, using the suggested model. Boards delete their pins with them, and the same artwork can't be pinned to a board twice.
- **404 instead of 403 for other people's boards.** That way the API doesn't reveal which board ids exist.
- **Images go through my backend.** The museum's image server tells browsers not to show its pictures on other sites, so loading them directly broke. The `/img` route fetches them and serves them from my own domain. It's public because an `<img>` tag can't send a token, and it only accepts a strict image id, so it can't fetch anything else.
- **Pins keep a copy of the title, artist and image URL**, so a board still works if the museum API is down.
- **Supabase's pooler connection.** Render's free tier has no IPv6 and Supabase's direct connection is IPv6-only, so the deployed API couldn't reach the database until I switched.
- **JWT in localStorage.** Simple, but exposed to XSS. With more time I'd use httpOnly cookies.

## What I didn't finish

- No automated tests. API tests for auth and the ownership checks would come first.
- None of the optional extras.
- No rate limiting on login and no refresh tokens.
- The layout reflows on small screens but isn't tuned for phones yet.
- `npm audit` flags a couple of frontend dependencies that I haven't looked into yet.
- I committed in larger chunks than I'd like.

## AI tools

I used Claude (Anthropic) to write the first version of the backend and frontend, and to help debug along the way. I set up the database, Render and Vercel, tested the app locally and on the live site, and fixed the CORS, image and database-connection issues from the browser console and server logs.