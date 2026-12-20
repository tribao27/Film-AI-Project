import unittest
from unittest.mock import MagicMock

from pydantic import SecretStr
from sqlalchemy import Engine
from sqlalchemy.exc import OperationalError

from app.config import Settings
from app.db import check_database, make_engine


class ConnectionTests(unittest.TestCase):
    def test_missing_configuration(self):
        self.assertIsNone(make_engine(Settings(db_password=SecretStr(""))))
        self.assertEqual(check_database(None), "unconfigured")

    def test_reserved_characters_are_preserved(self):
        secret = "demo@?#%: /+"
        engine = make_engine(Settings(db_password=SecretStr(secret)))
        self.assertIsNotNone(engine)
        try:
            self.assertEqual(engine.url.password, secret)
            self.assertNotIn(secret, str(engine.url))
        finally:
            engine.dispose()

    def test_schema_access(self):
        engine = MagicMock(spec=Engine)
        connection = engine.connect.return_value.__enter__.return_value
        for allowed, expected in [(True, "connected"), (False, "no_permission")]:
            with self.subTest(allowed=allowed):
                connection.scalar.return_value = allowed
                self.assertEqual(check_database(engine), expected)

    def test_connection_error_is_not_exposed(self):
        engine = MagicMock(spec=Engine)
        engine.connect.side_effect = OperationalError(None, None, OSError("private"))
        self.assertEqual(check_database(engine), "unavailable")


if __name__ == "__main__":
    unittest.main()
