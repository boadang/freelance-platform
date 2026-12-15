import os

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest-only-0123456789")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core import database
from app.core.database import Base, get_db


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    # Import models để Base.metadata đầy đủ trước khi create_all
    import app.models  # noqa: F401
    from app.models import notification, social  # noqa: F401

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    from app.main import app

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


PASSWORD = "Str0ng!Pass"


def register(client, email, role, name="User Test"):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "full_name": name, "role": role},
    )
    assert r.status_code == 201, r.text
    r = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    data = r.json()
    return data["user"]["id"], {"Authorization": f"Bearer {data['access_token']}"}


# ---------- helpers dùng chung cho test hợp đồng ----------
def setup_contract(client, agreed=100, suffix=""):
    """Tạo client, freelancer, project, proposal -> accept. Trả về dict id/headers."""
    client_id, client_h = register(client, f"owner{suffix}@example.com", "client")
    r = client.post(
        "/api/v1/projects",
        headers=client_h,
        json={
            "title": "Build landing page",
            "description": "Need a responsive landing page built.",
            "budget_min": 1,
            "budget_max": 100000,
        },
    )
    assert r.status_code == 201, r.text
    project_id = r.json()["id"]
    fl_id, fl_h = register(client, f"fl{suffix}@example.com", "freelancer")
    r = client.post(
        f"/api/v1/projects/{project_id}/proposals",
        headers=fl_h,
        json={"proposed_amount": agreed, "estimated_days": 5, "cover_letter": "Tôi làm được."},
    )
    assert r.status_code == 201, r.text
    proposal_id = r.json()["id"]
    r = client.post(f"/api/v1/proposals/{proposal_id}/accept", headers=client_h)
    assert r.status_code == 200, r.text
    contract_id = client.get("/api/v1/contracts", headers=client_h).json()[0]["id"]
    return dict(
        project_id=project_id, contract_id=contract_id, client_h=client_h,
        fl_h=fl_h, client_id=client_id, fl_id=fl_id, proposal_id=proposal_id,
    )


def add_milestone(client, ctx, amount, title="Milestone"):
    return client.post(
        f"/api/v1/contracts/{ctx['contract_id']}/milestones",
        headers=ctx["client_h"],
        json={"title": title, "description": "", "amount": amount},
    )


def deliver_and_approve(client, ctx, milestone_id):
    r = client.post(
        f"/api/v1/milestones/{milestone_id}/submit",
        headers=ctx["fl_h"],
        json={"submission_note": "done!"},
    )
    assert r.status_code == 200, r.text
    return client.post(f"/api/v1/milestones/{milestone_id}/approve", headers=ctx["client_h"])


def assert_disposable_db(url: str) -> None:
    """Chặn tai nạn: test PG có drop/reset schema nên chỉ chạy trên DB có chữ 'test' trong tên."""
    from sqlalchemy.engine import make_url

    name = make_url(url).database or ""
    if "test" not in name.lower():
        raise RuntimeError(
            f"TEST_DATABASE_URL trỏ tới DB '{name}'. Test sẽ XÓA toàn bộ dữ liệu; "
            "chỉ dùng DB riêng có chứa chữ 'test' trong tên (vd. freelance_test)."
        )
