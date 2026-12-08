import argparse
import json
from pathlib import Path

from compatibility_lab.config import Settings
from compatibility_lab.exports.dataset import DATASET_RECORD
from compatibility_lab.main import create_app


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export the public API contract without a database."
    )
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--output", type=Path, default=Path("contracts/openapi.json"))
    args = parser.parse_args()
    settings = Settings(database_url="postgresql+psycopg://unused/unused")
    contracts = {
        args.output: create_app(settings).openapi(),
        args.output.with_name("dataset.schema.json"): DATASET_RECORD.json_schema(),
    }
    for target, value in contracts.items():
        contract = json.dumps(value, indent=2, sort_keys=True) + "\n"
        if args.check:
            if not target.exists() or target.read_text(encoding="utf-8") != contract:
                raise SystemExit("API/dataset contract is stale. Run pnpm contracts:generate.")
        else:
            target.parent.mkdir(exist_ok=True)
            target.write_text(contract, encoding="utf-8")


if __name__ == "__main__":
    main()
