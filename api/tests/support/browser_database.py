import argparse
import os
import re
from copy import deepcopy

from sqlalchemy import create_engine, delete
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from compatibility_lab.identity.models import LoginThrottle
from compatibility_lab.identity.passwords import Passwords
from compatibility_lab.identity.persistence import IdentityRepository
from compatibility_lab.profiles.persistence import ProfileRepository
from compatibility_lab.profiles.schemas import ProfileInput
from compatibility_lab.questionnaires.models import QuestionnaireVersion
from compatibility_lab.questionnaires.rules import definition_checksum


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "action", choices=["create", "drop", "account", "version", "reset-login-limits"]
    )
    parser.add_argument("--schema")
    parser.add_argument("--email")
    parser.add_argument("--name")
    parser.add_argument("--version")
    parser.add_argument("--with-profile", action="store_true")
    args = parser.parse_args()
    url = os.environ["DATING_DATABASE_URL"]
    parsed = make_url(url)
    if parsed.database != "dating_poc_test":
        raise ValueError("Browser fixtures require the isolated test database.")
    engine = create_engine(url, hide_parameters=True)
    try:
        if args.action in {"create", "drop"}:
            if not args.schema or not re.fullmatch(r"web_[a-f0-9]{32}", args.schema):
                raise ValueError("Invalid test schema.")
            statement = "CREATE SCHEMA" if args.action == "create" else "DROP SCHEMA IF EXISTS"
            suffix = " CASCADE" if args.action == "drop" else ""
            with engine.begin() as tx:
                tx.exec_driver_sql(f'{statement} "{args.schema}"{suffix}')
        else:
            if not re.fullmatch(
                r"-csearch_path=web_[a-f0-9]{32}", str(parsed.query.get("options", ""))
            ):
                raise ValueError("Account fixtures require this run's isolated schema.")
            if args.action == "reset-login-limits":
                # Browser scenarios share a loopback IP, but not a rate-limit budget.
                # The strict test database + run-specific schema guards above are mandatory.
                with sessionmaker(engine).begin() as tx:
                    tx.execute(delete(LoginThrottle))
                return
            if args.action == "version":
                if not args.version or not re.fullmatch(r"core-v[2-9]", args.version):
                    raise ValueError("Invalid test questionnaire version.")
                with sessionmaker(engine).begin() as tx:
                    if tx.get(QuestionnaireVersion, args.version) is None:
                        source = tx.get(QuestionnaireVersion, "core-v1")
                        assert source is not None
                        definition = deepcopy(source.definition)
                        definition["version"] = args.version
                        definition["title"] = "Alternative synthetic questionnaire"
                        tx.add(
                            QuestionnaireVersion(
                                version=args.version,
                                definition=definition,
                                checksum=definition_checksum(definition),
                            )
                        )
                return
            if not args.email or not args.name:
                raise ValueError("Test account details are required.")
            passwords = Passwords()
            with sessionmaker(engine).begin() as tx:
                user = IdentityRepository(tx).seed_account(
                    args.email, args.name, passwords.hash("DemoOnly!2026")
                )
                if user and args.with_profile:
                    ProfileRepository(tx).create(
                        user, ProfileInput(display_name=args.name, age=28).model_dump(mode="json")
                    )
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
