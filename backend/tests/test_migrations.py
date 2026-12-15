"""Kiểm tra Alembic.

- Nhóm "offline" chạy ở mọi nơi (không cần DB): chỉ 1 head, SQL sinh ra được.
- Nhóm "pg" cần TEST_DATABASE_URL (Postgres, tên DB có chữ 'test'): chạy migration thật
  và đối chiếu với model. Đây là lưới an toàn chống việc sửa model mà quên tạo migration.
"""
import io
import os
from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect, text

from tests.conftest import assert_disposable_db

ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"
PG_URL = os.environ.get("TEST_DATABASE_URL")


def _cfg(url: str | None = None, buffer=None) -> Config:
    cfg = Config(str(ALEMBIC_INI), output_buffer=buffer)
    if url:
        cfg.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return cfg


# ---------------- offline: chạy ở mọi nơi ----------------
def test_single_migration_head():
    heads = ScriptDirectory.from_config(_cfg()).get_heads()
    assert len(heads) == 1, f"Có nhiều head (nhánh migration bị tách): {heads}"


def test_offline_sql_generation_for_postgres():
    buf = io.StringIO()
    command.upgrade(_cfg("postgresql+psycopg://u:p@localhost/db", buf), "head", sql=True)
    sql = buf.getvalue()
    assert "CREATE TABLE users" in sql
    assert "CREATE TYPE user_role" in sql
    assert "CREATE TABLE alembic_version" in sql


# ---------------- online: cần Postgres ----------------
pg = pytest.mark.skipif(not PG_URL, reason="cần TEST_DATABASE_URL (Postgres)")


@pytest.fixture()
def clean_pg():
    assert_disposable_db(PG_URL)
    engine = create_engine(PG_URL)
    with engine.begin() as c:
        c.execute(text("DROP SCHEMA public CASCADE"))
        c.execute(text("CREATE SCHEMA public"))
    yield engine
    engine.dispose()


def _enum_count(engine) -> int:
    with engine.connect() as c:
        return c.execute(text("select count(*) from pg_type where typtype = 'e'")).scalar()


@pg
def test_upgrade_head_matches_models(clean_pg):
    """Sau `upgrade head`, DB phải khớp Base.metadata 100% (không thiếu migration)."""
    from app.core.database import Base
    import app.models  # noqa: F401

    command.upgrade(_cfg(PG_URL), "head")
    with clean_pg.connect() as conn:
        diff = compare_metadata(
            MigrationContext.configure(conn, opts={"compare_type": True}), Base.metadata
        )
    assert diff == [], f"Model đã đổi nhưng chưa có migration: {diff}"


@pg
def test_downgrade_then_upgrade_is_clean(clean_pg):
    """Downgrade phải dọn sạch cả ENUM, nếu không upgrade lại sẽ lỗi 'type already exists'."""
    command.upgrade(_cfg(PG_URL), "head")
    assert _enum_count(clean_pg) == 6
    command.downgrade(_cfg(PG_URL), "base")
    assert _enum_count(clean_pg) == 0
    assert set(inspect(clean_pg).get_table_names()) <= {"alembic_version"}
    command.upgrade(_cfg(PG_URL), "head")  # không được lỗi
    assert "users" in inspect(clean_pg).get_table_names()
