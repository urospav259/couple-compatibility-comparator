import argparse
from importlib.resources import files

from pydantic import BaseModel, ConfigDict, TypeAdapter
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from compatibility_lab.config import Settings
from compatibility_lab.identity.passwords import Passwords
from compatibility_lab.identity.persistence import IdentityRepository
from compatibility_lab.profiles.persistence import ProfileRepository
from compatibility_lab.profiles.schemas import ProfileInput


class DemoAccount(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str
    display_name: str
    password: str
    with_profile: bool


def seed_demo(settings: Settings) -> int:
    if settings.environment == "production":
        raise ValueError("Demo seeding is not available in production.")
    accounts = TypeAdapter(list[DemoAccount]).validate_json(
        files("compatibility_lab.identity")
        .joinpath("demo_accounts.json")
        .read_text(encoding="utf-8")
    )
    passwords = Passwords()
    engine = create_engine(settings.database_url.get_secret_value(), hide_parameters=True)
    sessions = sessionmaker(engine)
    created = 0
    try:
        with sessions.begin() as tx:
            repo = IdentityRepository(tx)
            for account in accounts:
                user = repo.seed_account(
                    account.email, account.display_name, passwords.hash(account.password)
                )
                if user is None:
                    continue
                created += 1
                if account.with_profile:
                    profile = ProfileInput(
                        display_name=account.display_name,
                        age=29,
                        gender="woman",
                        relationship_intent="long_term",
                    )
                    ProfileRepository(tx).create(user, profile.model_dump(mode="json"))
    finally:
        engine.dispose()
    return created


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Create local synthetic demo accounts without resetting existing data."
    )
    parser.add_argument("--demo", action="store_true", required=True)
    parser.parse_args()
    count = seed_demo(Settings())
    print(f"Created {count} synthetic demo accounts. Existing accounts and edits were preserved.")


if __name__ == "__main__":
    main()
