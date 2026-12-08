import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
from app.core.config import settings

async def main():
    engine = create_async_engine(str(settings.DATABASE_URL))
    async with engine.connect() as conn:
        res = await conn.execute(text("SELECT * FROM users WHERE email = 'sumit.kharbuja@gmail.com'"))
        user = res.mappings().first()
        print('User:', dict(user) if user else None)
        if user:
            res = await conn.execute(text(f"SELECT * FROM tenant_users WHERE user_id = '{user['id']}'"))
            t_user = res.mappings().all()
            print('Tenant Users:', [dict(t) for t in t_user])
            if t_user:
                res = await conn.execute(text(f"SELECT * FROM tenants WHERE id = '{t_user[0]['tenant_id']}'"))
                tenant = res.mappings().first()
                print('Tenant:', dict(tenant) if tenant else None)
            else:
                print('No tenants found. Creating a test tenant...')
                from app.engines.tenant.models import Tenant
                from app.engines.user.models import TenantUser
                from sqlalchemy.orm import sessionmaker
                from sqlalchemy.ext.asyncio import AsyncSession
                
                async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
                async with async_session() as session:
                    new_tenant = Tenant(
                        name="EduOS Demo",
                        subdomain="demo",
                        schema_name="tenant_demo",
                        contact_email="admin@eduos.com",
                    )
                    session.add(new_tenant)
                    await session.flush()
                    
                    new_tenant_user = TenantUser(
                        user_id=user['id'],
                        tenant_id=new_tenant.id,
                        role="admin"
                    )
                    session.add(new_tenant_user)
                    
                    await session.execute(text("CREATE SCHEMA IF NOT EXISTS tenant_demo"))
                    await session.commit()
                    
                print('Tenant created and assigned:', new_tenant.id)

if __name__ == '__main__':
    asyncio.run(main())
