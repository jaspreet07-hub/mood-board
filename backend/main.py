import re
import os
import bcrypt, jwt, httpx, psycopg
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

load_dotenv()
DATABASE_URL = os.environ["DATABASE_URL"]
JWT_SECRET = os.environ["JWT_SECRET"]
ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
ARTIC = "https://api.artic.edu/api/v1/artworks/search"
EMAIL_RE = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

app = FastAPI(title="Mood Board API")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["*"], allow_headers=["*"])


# ---------- consistent JSON errors: {"error": "..."} ----------
@app.exception_handler(StarletteHTTPException)
async def http_error(_: Request, exc: StarletteHTTPException):
    return JSONResponse({"error": exc.detail}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError):
    first = exc.errors()[0]
    field = ".".join(str(p) for p in first["loc"] if p != "body")
    return JSONResponse({"error": f"Invalid {field or 'input'}: {first['msg']}"}, status_code=400)


# ---------- schemas ----------
class Credentials(BaseModel):
    email: str = Field(pattern=EMAIL_RE, max_length=254)
    password: str = Field(min_length=8, max_length=72)  # bcrypt ignores bytes past 72


class BoardIn(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=500)


class PinIn(BaseModel):
    external_id: int
    title: str = Field(min_length=1, max_length=300)
    artist: str = Field(default="", max_length=300)
    image_url: str | None = Field(default=None, max_length=500)
    note: str = Field(default="", max_length=500)


class NoteIn(BaseModel):
    note: str = Field(max_length=500)


# ---------- db + auth helpers ----------
def get_db():
    conn = psycopg.connect(DATABASE_URL, autocommit=True, row_factory=dict_row, prepare_threshold=None)
    try:
        yield conn
    finally:
        conn.close()


bearer = HTTPBearer(auto_error=False)


def make_token(user_id: int) -> str:
    exp = datetime.now(timezone.utc) + timedelta(days=7)
    return jwt.encode({"sub": str(user_id), "exp": exp}, JWT_SECRET, algorithm="HS256")


def current_user_id(creds: HTTPAuthorizationCredentials | None = Depends(bearer)) -> int:
    if not creds:
        raise HTTPException(401, "Not authenticated")
    try:
        return int(jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"])["sub"])
    except Exception:
        raise HTTPException(401, "Invalid or expired token")


def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def own_board(conn, board_id: int, uid: int) -> dict:
    # Filtering by user_id means other people's boards look exactly like missing ones (404).
    row = conn.execute("select * from boards where id=%s and user_id=%s", (board_id, uid)).fetchone()
    if not row:
        raise HTTPException(404, "Board not found")
    return row


# ---------- auth ----------
@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/auth/register", status_code=201)
def register(body: Credentials, conn=Depends(get_db)):
    email = body.email.strip().lower()
    try:
        user = conn.execute(
            "insert into users(email, password_hash) values (%s, %s) returning id, email",
            (email, hash_pw(body.password)),
        ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "An account with this email already exists")
    return {"token": make_token(user["id"]), "user": user}


@app.post("/auth/login")
def login(body: Credentials, conn=Depends(get_db)):
    user = conn.execute("select * from users where email=%s", (body.email.strip().lower(),)).fetchone()
    if not user or not bcrypt.checkpw(body.password.encode(), user["password_hash"].encode()):
        raise HTTPException(401, "Incorrect email or password")
    return {"token": make_token(user["id"]), "user": {"id": user["id"], "email": user["email"]}}


# ---------- boards ----------
@app.get("/boards")
def list_boards(uid: int = Depends(current_user_id), conn=Depends(get_db)):
    return conn.execute(
        """select b.id, b.title, b.description, b.created_at, count(p.id)::int as pin_count,
                  (select image_url from pins where board_id = b.id and image_url is not null
                   order by created_at desc limit 1) as cover
           from boards b left join pins p on p.board_id = b.id
           where b.user_id = %s group by b.id order by b.created_at desc""",
        (uid,),
    ).fetchall()


@app.post("/boards", status_code=201)
def create_board(body: BoardIn, uid: int = Depends(current_user_id), conn=Depends(get_db)):
    return conn.execute(
        "insert into boards(user_id, title, description) values (%s,%s,%s) returning *",
        (uid, body.title.strip(), body.description.strip()),
    ).fetchone()


@app.get("/boards/{board_id}")
def get_board(board_id: int, uid: int = Depends(current_user_id), conn=Depends(get_db)):
    board = own_board(conn, board_id, uid)
    board["pins"] = conn.execute("select * from pins where board_id=%s order by created_at desc", (board_id,)).fetchall()
    return board


@app.put("/boards/{board_id}")
def update_board(board_id: int, body: BoardIn, uid: int = Depends(current_user_id), conn=Depends(get_db)):
    own_board(conn, board_id, uid)
    return conn.execute(
        "update boards set title=%s, description=%s where id=%s returning *",
        (body.title.strip(), body.description.strip(), board_id),
    ).fetchone()


@app.delete("/boards/{board_id}")
def delete_board(board_id: int, uid: int = Depends(current_user_id), conn=Depends(get_db)):
    own_board(conn, board_id, uid)
    conn.execute("delete from boards where id=%s", (board_id,))  # pins go too (ON DELETE CASCADE)
    return {"deleted": board_id}


# ---------- pins ----------
@app.post("/boards/{board_id}/pins", status_code=201)
def add_pin(board_id: int, body: PinIn, uid: int = Depends(current_user_id), conn=Depends(get_db)):
    own_board(conn, board_id, uid)
    try:
        return conn.execute(
            """insert into pins(board_id, external_id, title, artist, image_url, note)
               values (%s,%s,%s,%s,%s,%s) returning *""",
            (board_id, body.external_id, body.title, body.artist, body.image_url, body.note),
        ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "This artwork is already pinned to that board")


@app.patch("/pins/{pin_id}")
def edit_pin(pin_id: int, body: NoteIn, uid: int = Depends(current_user_id), conn=Depends(get_db)):
    row = conn.execute(
        """update pins set note=%s where id=%s
           and board_id in (select id from boards where user_id=%s) returning *""",
        (body.note, pin_id, uid),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Pin not found")
    return row


@app.delete("/pins/{pin_id}")
def delete_pin(pin_id: int, uid: int = Depends(current_user_id), conn=Depends(get_db)):
    row = conn.execute(
        "delete from pins where id=%s and board_id in (select id from boards where user_id=%s) returning id",
        (pin_id, uid),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Pin not found")
    return {"deleted": pin_id}


# ---------- external API wrapper ----------
def search_artworks(q: str, page: int = 1, limit: int = 12) -> dict:
    try:
        r = httpx.get(
            ARTIC,
            params={"q": q, "page": page, "limit": limit, "fields": "id,title,artist_display,image_id"},
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
                "AIC-User-Agent": "mood-board-assessment (sokhijaspreetkaur5@gmail.com)",
                "Accept": "application/json",
                },
            timeout=10,
        )
        r.raise_for_status()
        data = r.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "The artwork collection is unavailable right now. Try again in a moment.")
    iiif = data.get("config", {}).get("iiif_url", "https://www.artic.edu/iiif/2")
    pg = data.get("pagination", {})
    results = [
        {
            "external_id": a["id"],
            "title": a.get("title") or "Untitled",
            "artist": (a.get("artist_display") or "").split("\n")[0],
            "image_url": f"{iiif}/{a['image_id']}/full/843,/0/default.jpg" if a.get("image_id") else None,
        }
        for a in data.get("data", [])
    ]
    return {
        "results": results,
        "page": pg.get("current_page", page),
        "total_pages": min(pg.get("total_pages", 1), 50),  # keep deep paging out of reach
        "total": pg.get("total", len(results)),
    }


@app.get("/search")
def search(q: str = Query(min_length=1, max_length=100), page: int = Query(1, ge=1, le=50),
           uid: int = Depends(current_user_id)):
    return search_artworks(q.strip(), page)

IMG_ID = re.compile(r"^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$")


@app.get("/img/{image_id}")
def artwork_image(image_id: str):
    # Public on purpose (<img> tags can't send a token). The strict id check means
    # it can only ever fetch Art Institute artwork images, nothing else.
    if not IMG_ID.match(image_id):
        raise HTTPException(400, "Invalid image id")
    try:
        r = httpx.get(
            f"https://www.artic.edu/iiif/2/{image_id}/full/843,/0/default.jpg",
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
                "AIC-User-Agent": "mood-board-assessment (your-email@example.com)",
            },
            timeout=15,
        )
        r.raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(502, "Image unavailable")
    return Response(r.content, media_type=r.headers.get("content-type", "image/jpeg"),
                    headers={"Cache-Control": "public, max-age=86400"})