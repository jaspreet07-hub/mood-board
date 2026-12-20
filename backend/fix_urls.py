import os, psycopg
from dotenv import load_dotenv

load_dotenv()
with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True, prepare_threshold=None) as conn:
    n = conn.execute("update pins set image_url = replace(image_url, '/full/400,/', '/full/843,/')").rowcount
print(f"Updated {n} pins")