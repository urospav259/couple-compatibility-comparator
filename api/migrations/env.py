from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from compatibility_lab.config import Settings
from compatibility_lab.metadata import Base

config = context.config
target_metadata = Base.metadata
url = Settings().database_url.get_secret_value()

if context.is_offline_mode():
    context.configure(url=url, target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()
