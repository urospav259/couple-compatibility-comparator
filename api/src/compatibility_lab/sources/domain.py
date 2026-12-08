from typing import Literal

SourceKind = Literal["simulated_comment", "survey"]


class DuplicateSource(Exception):
    """The profile already contains the normalized source content."""
