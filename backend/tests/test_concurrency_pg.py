"""Test khóa dòng thật sự. Chỉ chạy khi có Postgres:

    TEST_DATABASE_URL=postgresql+psycopg://user:pw@localhost:5432/freelance_test pytest tests/test_concurrency_pg.py

(SQLite bỏ qua FOR UPDATE nên không kiểm chứng được.)

Cách làm tất định (không phụ thuộc may rủi về thời gian): test giữ khóa dòng
bằng một session riêng, bắn request vào, xác nhận request BỊ CHẶN chờ khóa,
rồi nhả khóa và kiểm tra kết quả.
"""
import os
import threading
import time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from tests.conftest import add_milestone, assert_disposable_db, register, setup_contract

PG_URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not PG_URL, reason="cần TEST_DATABASE_URL (Postgres)")


@pytest.fixture()
def pg():
    from app.core.database import Base, get_db
    import app.models as _models  # noqa: F401
    from app.main import app as fastapi_app
    from app.models import notification, social  # noqa: F401

    assert_disposable_db(PG_URL)
    engine = create_engine(PG_URL)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    fastapi_app.dependency_overrides[get_db] = override
    with TestClient(fastapi_app) as c:
        yield c, engine
    fastapi_app.dependency_overrides.clear()
    engine.dispose()


def _fire(app_client_factory, method, url, headers, json=None):
    """Chạy 1 request trong thread riêng, trả về (thread, kết quả dict)."""
    out = {}

    def run():
        from app.main import app

        with TestClient(app) as c:
            t0 = time.time()
            out["resp"] = getattr(c, method)(url, headers=headers, json=json)
            out["elapsed"] = time.time() - t0

    th = threading.Thread(target=run)
    th.start()
    return th, out


def _hold(engine, sql):
    """Giữ khóa FOR UPDATE trong một transaction mở."""
    conn = engine.connect()
    tx = conn.begin()
    conn.execute(text(sql))
    return conn, tx


def test_accept_proposal_takes_project_lock_and_only_one_wins(pg):
    client, engine = pg
    ctx = setup_contract(client, agreed=100, suffix="a")
    # setup đã accept proposal 1 -> tạo project mới cho kịch bản 2 proposal
    r = client.post(
        "/api/v1/projects", headers=ctx["client_h"],
        json={"title": "Second project", "description": "Another project here.",
              "budget_min": 1, "budget_max": 1000},
    )
    pid = r.json()["id"]
    props = []
    for i in range(2):
        _, h = register(client, f"racer{i}@example.com", "freelancer")
        props.append(client.post(
            f"/api/v1/projects/{pid}/proposals", headers=h,
            json={"proposed_amount": 50, "estimated_days": 3, "cover_letter": "Tôi làm được."},
        ).json()["id"])

    conn, tx = _hold(engine, f"SELECT id FROM projects WHERE id = {pid} FOR UPDATE")
    t1, o1 = _fire(None, "post", f"/api/v1/proposals/{props[0]}/accept", ctx["client_h"])
    t2, o2 = _fire(None, "post", f"/api/v1/proposals/{props[1]}/accept", ctx["client_h"])
    time.sleep(1.5)
    # Cả hai PHẢI đang bị chặn chờ khóa (bản chưa vá sẽ chạy xong ngay)
    assert t1.is_alive() and t2.is_alive(), "accept_proposal không khóa dòng project"
    tx.commit(); conn.close()
    t1.join(10); t2.join(10)

    codes = sorted([o1["resp"].status_code, o2["resp"].status_code])
    assert codes == [200, 400], codes
    with engine.connect() as c:
        n = c.execute(text(f"SELECT count(*) FROM contracts WHERE project_id = {pid}")).scalar()
    assert n == 1


def test_milestone_creation_serialized_cannot_exceed_total(pg):
    client, engine = pg
    ctx = setup_contract(client, agreed=100, suffix="b")
    url = f"/api/v1/contracts/{ctx['contract_id']}/milestones"
    body = {"title": "Part", "description": "", "amount": 60}

    conn, tx = _hold(engine, f"SELECT id FROM contracts WHERE id = {ctx['contract_id']} FOR UPDATE")
    t1, o1 = _fire(None, "post", url, ctx["client_h"], body)
    t2, o2 = _fire(None, "post", url, ctx["client_h"], body)
    time.sleep(1.5)
    assert t1.is_alive() and t2.is_alive(), "create_milestone không khóa dòng contract"
    tx.commit(); conn.close()
    t1.join(10); t2.join(10)

    codes = sorted([o1["resp"].status_code, o2["resp"].status_code])
    assert codes == [201, 400], codes  # 60 + 60 > 100: chỉ một bản được tạo
    with engine.connect() as c:
        total = c.execute(text(
            f"SELECT sum(amount) FROM milestones WHERE contract_id = {ctx['contract_id']}")).scalar()
    assert float(total) == 60.0


def test_concurrent_approvals_still_complete_contract(pg):
    """Hai milestone duyệt cùng lúc: hợp đồng vẫn phải được đóng (không request nào bị 'mù')."""
    client, engine = pg
    ctx = setup_contract(client, agreed=100, suffix="c")
    ids = [add_milestone(client, ctx, 50).json()["id"] for _ in range(2)]
    for i in ids:
        r = client.post(f"/api/v1/milestones/{i}/submit", headers=ctx["fl_h"],
                        json={"submission_note": "done!"})
        assert r.status_code == 200

    conn, tx = _hold(engine, f"SELECT id FROM contracts WHERE id = {ctx['contract_id']} FOR UPDATE")
    ts = [_fire(None, "post", f"/api/v1/milestones/{i}/approve", ctx["client_h"]) for i in ids]
    time.sleep(1.5)
    assert all(t.is_alive() for t, _ in ts), "approve_milestone không khóa hợp đồng"
    tx.commit(); conn.close()
    for t, _ in ts:
        t.join(10)
    assert [o["resp"].status_code for _, o in ts] == [200, 200]
    with engine.connect() as c:
        st = c.execute(text(f"SELECT status FROM contracts WHERE id = {ctx['contract_id']}")).scalar()
    assert str(st).lower().endswith("completed")


def test_double_pay_same_milestone_creates_single_payment(pg):
    """Hai request /pay đồng thời cho cùng milestone: chỉ MỘT thành công, chỉ MỘT bản ghi payment."""
    client, engine = pg
    ctx = setup_contract(client, agreed=100, suffix="d")
    mid = add_milestone(client, ctx, 100).json()["id"]
    assert client.post(f"/api/v1/milestones/{mid}/submit", headers=ctx["fl_h"],
                       json={"submission_note": "done!"}).status_code == 200

    conn, tx = _hold(engine, f"SELECT id FROM contracts WHERE id = {ctx['contract_id']} FOR UPDATE")
    ts = [_fire(None, "post", f"/api/v1/milestones/{mid}/pay", ctx["client_h"]) for _ in range(2)]
    time.sleep(1.5)
    assert all(t.is_alive() for t, _ in ts), "pay_milestone không khóa hợp đồng"
    tx.commit(); conn.close()
    for t, _ in ts:
        t.join(10)

    codes = sorted(o["resp"].status_code for _, o in ts)
    assert codes == [200, 400], codes
    with engine.connect() as c:
        n = c.execute(text(f"SELECT count(*) FROM payments WHERE milestone_id = {mid}")).scalar()
    assert n == 1
