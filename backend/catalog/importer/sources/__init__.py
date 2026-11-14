from .base import ChainSource, CountrySource
from .rs_data_gov import SOURCE as RS

SOURCES: dict[str, CountrySource] = {RS.code: RS}

__all__ = ["SOURCES", "ChainSource", "CountrySource"]
