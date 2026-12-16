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
import sqlalchemy as sa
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


def _expected_enum_count() -> int:
    """Số kiểu ENUM model đang khai báo (không hard-code để khỏi vỡ mỗi khi thêm enum)."""
    from app.core.database import Base
    import app.models  # noqa: F401

    return len({c.type.name for t in Base.metadata.tables.values() for c in t.columns
                if isinstance(c.type, sa.Enum)})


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
    assert _enum_count(clean_pg) == _expected_enum_count()
    command.downgrade(_cfg(PG_URL), "base")
    assert _enum_count(clean_pg) == 0
    assert set(inspect(clean_pg).get_table_names()) <= {"alembic_version"}
    command.upgrade(_cfg(PG_URL), "head")  # không được lỗi
    assert "users" in inspect(clean_pg).get_table_names()


BASELINE_REV = "b654b865d82f"


@pg
def test_payments_migration_backfills_existing_approved_milestones(clean_pg):
    """DB cũ (trước bảng payments) có milestone approved -> sau upgrade phải có payment 'LEGACY-<id>'."""
    from sqlalchemy.orm import Session
    from app.models import Contract, Milestone, MilestoneStatus, Project, Proposal, User, UserRole

    command.upgrade(_cfg(PG_URL), BASELINE_REV)  # schema TRƯỚC khi có payments
    with Session(clean_pg) as db:
        client = User(email="c@x.com", password_hash="x", full_name="C", role=UserRole.CLIENT)
        fl = User(email="f@x.com", password_hash="x", full_name="F", role=UserRole.FREELANCER)
        db.add_all([client, fl]); db.flush()
        project = Project(client_id=client.id, title="P", description="d", budget_min=1, budget_max=9)
        db.add(project); db.flush()
        prop = Proposal(project_id=project.id, freelancer_id=fl.id, proposed_amount=100,
                        estimated_days=3, cover_letter="cl")
        db.add(prop); db.flush()
        contract = Contract(project_id=project.id, proposal_id=prop.id, client_id=client.id,
                            freelancer_id=fl.id, agreed_amount=100)
        db.add(contract); db.flush()
        approved = Milestone(contract_id=contract.id, title="Done", amount=40, status=MilestoneStatus.APPROVED)
        pending = Milestone(contract_id=contract.id, title="Todo", amount=60, status=MilestoneStatus.PENDING)
        db.add_all([approved, pending]); db.commit()
        approved_id, pending_id = approved.id, pending.id

    command.upgrade(_cfg(PG_URL), "head")
    with clean_pg.connect() as c:
        rows = c.execute(text(
            "select milestone_id, transaction_code, method::text, status::text, amount from payments")).all()
    assert len(rows) == 1, rows  # chỉ milestone approved được backfill
    mid, code, method, status_, amount = rows[0]
    assert (mid, code, method, status_) == (approved_id, f"LEGACY-{approved_id}", "MANUAL", "SUCCEEDED")
    assert float(amount) == 40.0
    assert pending_id != mid
