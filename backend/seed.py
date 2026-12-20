"""Create a demo account with two boards of real artworks. Run after migrate.py."""
import os, psycopg
from dotenv import load_dotenv
from main import hash_pw, search_artworks

load_dotenv()
EMAIL, PASSWORD = "demo@moodboard.dev", "Demo@1234"
with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True, prepare_threshold=None) as conn:
    conn.execute("delete from users where email=%s", (EMAIL,))
    uid = conn.execute("insert into users(email,password_hash) values (%s,%s) returning id",
                       (EMAIL, hash_pw(PASSWORD))).fetchone()[0]
    for title, desc, q in [("Quiet cats", "Cats in paintings and prints", "cats"),
                           ("Blue hour", "Moody blues and night scenes", "night blue")]:
        bid = conn.execute("insert into boards(user_id,title,description) values (%s,%s,%s) returning id",
                           (uid, title, desc)).fetchone()[0]
        for a in [x for x in search_artworks(q, 1, 10)["results"] if x["image_url"]][:6]:
            conn.execute("insert into pins(board_id,external_id,title,artist,image_url) values (%s,%s,%s,%s,%s)",
                         (bid, a["external_id"], a["title"], a["artist"], a["image_url"]))
print(f"Demo account ready: {EMAIL} / {PASSWORD}")
