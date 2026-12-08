import asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from app.core.config import settings

async def fix_alembic():
    engine = create_async_engine(str(settings.DATABASE_URL))
    async with engine.begin() as conn:
        await conn.execute(text("CREATE TABLE IF NOT EXISTS public.alembic_version (version_num character varying(32) NOT NULL, CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num))"))
        await conn.execute(text("TRUNCATE TABLE public.alembic_version"))
        await conn.execute(text("INSERT INTO public.alembic_version (version_num) VALUES ('b455ced731a6')"))
    print("Fixed alembic")

if __name__ == '__main__':
    asyncio.run(fix_alembic())
