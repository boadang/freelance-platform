from tests.conftest import add_milestone, deliver_and_approve, setup_contract


def _contract(client, ctx):
    return client.get(f"/api/v1/contracts/{ctx['contract_id']}", headers=ctx["client_h"]).json()


def _project_status(client, ctx):
    return client.get(f"/api/v1/projects/{ctx['project_id']}", headers=ctx["client_h"]).json()["status"]


def test_partial_milestone_does_not_complete_contract(client):
    """Lỗi cũ: duyệt 1 milestone nhỏ (10/100) là đóng luôn cả dự án."""
    ctx = setup_contract(client, agreed=100)
    ms = add_milestone(client, ctx, 10).json()
    assert deliver_and_approve(client, ctx, ms["id"]).status_code == 200
    assert _contract(client, ctx)["status"] == "active"
    assert _project_status(client, ctx) == "in_progress"


def test_contract_completes_when_total_equals_agreed(client):
    ctx = setup_contract(client, agreed=100)
    m1 = add_milestone(client, ctx, 60).json()
    m2 = add_milestone(client, ctx, 40).json()
    deliver_and_approve(client, ctx, m1["id"])
    assert _contract(client, ctx)["status"] == "active"  # mới duyệt 60/100
    deliver_and_approve(client, ctx, m2["id"])
    assert _contract(client, ctx)["status"] == "completed"
    assert _project_status(client, ctx) == "completed"


def test_decimal_amounts_sum_exactly(client):
    """33.33 + 33.33 + 33.34 phải đúng bằng 100.00 (không lỗi làm tròn float)."""
    ctx = setup_contract(client, agreed=100)
    ids = [add_milestone(client, ctx, a).json()["id"] for a in (33.33, 33.33, 33.34)]
    for i in ids:
        assert deliver_and_approve(client, ctx, i).status_code == 200
    assert _contract(client, ctx)["status"] == "completed"


def test_cannot_exceed_agreed_amount(client):
    ctx = setup_contract(client, agreed=100)
    assert add_milestone(client, ctx, 60).status_code == 201
    r = add_milestone(client, ctx, 50)
    assert r.status_code == 400
    assert add_milestone(client, ctx, 40).status_code == 201  # đủ 100 thì được


def test_cannot_approve_twice(client):
    ctx = setup_contract(client, agreed=100)
    m = add_milestone(client, ctx, 50).json()
    assert deliver_and_approve(client, ctx, m["id"]).status_code == 200
    r = client.post(f"/api/v1/milestones/{m['id']}/approve", headers=ctx["client_h"])
    assert r.status_code == 400


def test_no_milestones_after_completion_and_review_flow(client):
    ctx = setup_contract(client, agreed=100)
    m = add_milestone(client, ctx, 100).json()
    deliver_and_approve(client, ctx, m["id"])
    assert add_milestone(client, ctx, 1).status_code == 400

    body = {"rating": 5, "comment": "Làm rất tốt!"}
    url = f"/api/v1/contracts/{ctx['contract_id']}/reviews"
    assert client.post(url, headers=ctx["client_h"], json=body).status_code == 201
    assert client.post(url, headers=ctx["client_h"], json=body).status_code == 409


def test_second_accept_on_same_project_rejected(client):
    ctx = setup_contract(client, agreed=100)
    r = client.post(f"/api/v1/proposals/{ctx['proposal_id']}/accept", headers=ctx["client_h"])
    assert r.status_code == 400
