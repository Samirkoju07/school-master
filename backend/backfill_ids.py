import asyncio, random, string, sys
from datetime import datetime

sys.path.insert(0, '.')

async def backfill():
    from app.core.config import settings
    from sqlalchemy.ext.asyncio import create_async_engine
    from sqlalchemy import text

    engine = create_async_engine(settings.DATABASE_URL, echo=False, future=True)
    year = datetime.now().year

    async with engine.begin() as conn:
        # Show and fix students
        r = await conn.execute(text('SELECT id, first_name, last_name, admission_number FROM students WHERE is_deleted = false'))
        students = r.fetchall()
        print('Students:')
        for s in students:
            print(f'  {s[1]} {s[2]} -> [{s[3]}]')
            if not s[3] or s[3].strip() == '':
                for _ in range(20):
                    suffix = ''.join(random.choices(string.digits, k=5))
                    candidate = f'ADM-{year}-{suffix}'
                    chk = await conn.execute(
                        text('SELECT id FROM students WHERE admission_number = :n'),
                        {'n': candidate}
                    )
                    if chk.fetchone() is None:
                        await conn.execute(
                            text('UPDATE students SET admission_number = :n WHERE id = :id'),
                            {'n': candidate, 'id': s[0]}
                        )
                        print(f'    -> Fixed to {candidate}')
                        break

        # Show and fix teachers
        r2 = await conn.execute(text('SELECT id, first_name, last_name, employee_id FROM teachers WHERE is_deleted = false'))
        teachers = r2.fetchall()
        print('Teachers:')
        for t in teachers:
            print(f'  {t[1]} {t[2]} -> [{t[3]}]')
            if not t[3] or t[3].strip() == '':
                for _ in range(20):
                    suffix = ''.join(random.choices(string.digits, k=5))
                    candidate = f'EMP-{suffix}'
                    chk = await conn.execute(
                        text('SELECT id FROM teachers WHERE employee_id = :n'),
                        {'n': candidate}
                    )
                    if chk.fetchone() is None:
                        await conn.execute(
                            text('UPDATE teachers SET employee_id = :n WHERE id = :id'),
                            {'n': candidate, 'id': t[0]}
                        )
                        print(f'    -> Fixed to {candidate}')
                        break

    await engine.dispose()
    print('Backfill complete.')

asyncio.run(backfill())
