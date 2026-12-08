from sqlalchemy.exc import SQLAlchemyError

from compatibility_lab.health.persistence import HealthRepository


class HealthService:
    def __init__(self, repository: HealthRepository) -> None:
        self.repository = repository

    def is_ready(self) -> bool:
        try:
            self.repository.verify_schema()
        except SQLAlchemyError:
            return False
        return True
