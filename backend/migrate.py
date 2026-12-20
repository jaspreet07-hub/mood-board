"""Apply schema.sql to the database in DATABASE_URL (safe to re-run)."""
import os, pathlib, psycopg
from dotenv import load_dotenv

load_dotenv()
sql = (pathlib.Path(__file__).parent / "schema.sql").read_text()
with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True, prepare_threshold=None) as conn:
    conn.execute(sql)
print("Schema applied.")
