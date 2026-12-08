from sqlalchemy import Engine, select

from compatibility_lab.database import Workspace


class HealthRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def verify_schema(self) -> None:
        with self.engine.connect() as connection:
            connection.execute(select(Workspace.id).limit(1))
