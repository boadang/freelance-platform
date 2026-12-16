from tests.conftest import add_milestone, register, setup_contract


def _submit(client, ctx, milestone_id):
    r = client.post(f"/api/v1/milestones/{milestone_id}/submit", headers=ctx["fl_h"],
                    json={"submission_note": "done!"})
    assert r.status_code == 200, r.text


def _pay(client, headers, milestone_id, **kw):
    return client.post(f"/api/v1/milestones/{milestone_id}/pay", headers=headers, **kw)


def _ready(client, agreed=100, amount=100, suffix=""):
    ctx = setup_contract(client, agreed=agreed, suffix=suffix)
    ms = add_milestone(client, ctx, amount).json()
    _submit(client, ctx, ms["id"])
    return ctx, ms


def test_pay_records_payment_and_approves(client):
    ctx, ms = _ready(client, agreed=100, amount=40)
    r = _pay(client, ctx["client_h"], ms["id"])
    assert r.status_code == 200, r.text
    body = r.json()
    pay = body["payment"]
    assert pay["amount"] == 40.0
    assert pay["method"] == "momo_sandbox" and pay["status"] == "succeeded"
    assert pay["transaction_code"].startswith("MOMO-SBX-")
    assert pay["payer_id"] == ctx["client_id"] and pay["payee_id"] == ctx["fl_id"]
    assert body["milestone"]["status"] == "approved"
    assert body["milestone"]["transaction_code"] == pay["transaction_code"]
    assert body["contract_status"] == "active"  # mới trả 40/100


def test_last_payment_completes_contract(client):
    ctx = setup_contract(client, agreed=100)
    ids = [add_milestone(client, ctx, a).json()["id"] for a in (60, 40)]
    for i in ids:
        _submit(client, ctx, i)
    assert _pay(client, ctx["client_h"], ids[0]).json()["contract_status"] == "active"
    assert _pay(client, ctx["client_h"], ids[1]).json()["contract_status"] == "completed"


def test_amount_cannot_be_chosen_by_client(client):
    ctx, ms = _ready(client, agreed=100, amount=100)
    r = _pay(client, ctx["client_h"], ms["id"], json={"amount": 1, "transaction_code": "HACK-1"})
    assert r.status_code == 200
    assert r.json()["payment"]["amount"] == 100.0
    assert r.json()["payment"]["transaction_code"] != "HACK-1"


def test_cannot_pay_twice(client):
    ctx, ms = _ready(client)
    assert _pay(client, ctx["client_h"], ms["id"]).status_code == 200
    assert _pay(client, ctx["client_h"], ms["id"]).status_code == 400
    pays = client.get(f"/api/v1/contracts/{ctx['contract_id']}/payments", headers=ctx["client_h"]).json()
    assert len(pays) == 1


def test_only_the_contract_client_can_pay(client):
    ctx, ms = _ready(client)
    assert _pay(client, ctx["fl_h"], ms["id"]).status_code == 403  # freelancer: sai role
    _, other_client_h = register(client, "otherclient@example.com", "client")
    assert _pay(client, other_client_h, ms["id"]).status_code == 403  # client khác hợp đồng
    assert _pay(client, {}, ms["id"]).status_code in (401, 403)  # chưa đăng nhập


def test_cannot_pay_milestone_not_yet_submitted(client):
    ctx = setup_contract(client, agreed=100)
    ms = add_milestone(client, ctx, 100).json()  # còn pending
    assert _pay(client, ctx["client_h"], ms["id"]).status_code == 400


def test_pay_unknown_milestone_404(client):
    ctx = setup_contract(client)
    assert _pay(client, ctx["client_h"], 99999).status_code == 404


def test_manual_approve_also_records_payment(client):
    """/approve (thanh toán ngoài hệ thống) vẫn để lại biên lai method=manual."""
    ctx, ms = _ready(client)
    r = client.post(f"/api/v1/milestones/{ms['id']}/approve", headers=ctx["client_h"])
    assert r.status_code == 200
    assert r.json()["payment_method"] == "manual"
    assert r.json()["transaction_code"].startswith("MANUAL-")
    pays = client.get(f"/api/v1/contracts/{ctx['contract_id']}/payments", headers=ctx["client_h"]).json()
    assert [p["method"] for p in pays] == ["manual"]


def test_payments_list_visible_to_both_parties_but_not_outsiders(client):
    ctx, ms = _ready(client)
    _pay(client, ctx["client_h"], ms["id"])
    url = f"/api/v1/contracts/{ctx['contract_id']}/payments"
    assert len(client.get(url, headers=ctx["client_h"]).json()) == 1
    assert len(client.get(url, headers=ctx["fl_h"]).json()) == 1
    _, outsider = register(client, "outsider@example.com", "freelancer")
    assert client.get(url, headers=outsider).status_code == 403


def test_contract_payload_exposes_receipt_only_after_payment(client):
    ctx, ms = _ready(client)
    url = f"/api/v1/contracts/{ctx['contract_id']}"
    before = client.get(url, headers=ctx["fl_h"]).json()["milestones"][0]
    assert before["transaction_code"] is None and before["paid_at"] is None
    _pay(client, ctx["client_h"], ms["id"])
    after = client.get(url, headers=ctx["fl_h"]).json()["milestones"][0]
    assert after["transaction_code"].startswith("MOMO-SBX-") and after["paid_at"]
    listed = client.get("/api/v1/contracts", headers=ctx["fl_h"]).json()[0]["milestones"][0]
    assert listed["transaction_code"] == after["transaction_code"]


def test_freelancer_is_notified_of_payment(client):
    ctx, ms = _ready(client)
    _pay(client, ctx["client_h"], ms["id"])
    notes = client.get("/api/v1/notifications", headers=ctx["fl_h"]).json()
    paid = [n for n in notes if "đã được thanh toán" in n["title"]]
    assert len(paid) == 1
    assert "MOMO-SBX-" in paid[0]["message"]
