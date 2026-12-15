from tests.conftest import register


def _make_project(client, headers):
    r = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "title": "Build landing page",
            "description": "Need a responsive landing page built.",
            "budget_min": 100,
            "budget_max": 500,
            "skills_required": "react",
        },
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


# ---------- #4 featured-freelancers ----------
def test_featured_freelancers_route_not_shadowed(client):
    _, fl_headers = register(client, "fl@example.com", "freelancer", "Free Lancer")
    client.put(
        "/api/v1/users/me",
        headers=fl_headers,
        json={"hourly_rate": 25, "skills": "react, python"},
    )
    r = client.get("/api/v1/users/featured-freelancers")
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body) == 1
    assert body[0]["rate"] == "25 / giờ"
    assert body[0]["skills"] == ["react", "python"]


def test_featured_freelancers_excludes_clients(client):
    register(client, "c@example.com", "client")
    assert client.get("/api/v1/users/featured-freelancers").json() == []


# ---------- #3 PII ----------
def test_public_profile_hides_email_and_is_active(client):
    target_id, _ = register(client, "victim@example.com", "freelancer", "Victim")
    _, other = register(client, "snoop@example.com", "client", "Snoop")
    r = client.get(f"/api/v1/users/{target_id}", headers=other)
    assert r.status_code == 200
    body = r.json()
    assert "email" not in body
    assert "is_active" not in body
    assert body["full_name"] == "Victim"


def test_me_still_returns_email(client):
    _, h = register(client, "me@example.com", "client")
    assert client.get("/api/v1/users/me", headers=h).json()["email"] == "me@example.com"


# ---------- #2 chat authz ----------
def test_cannot_message_stranger_via_unrelated_project(client):
    _, client_h = register(client, "owner@example.com", "client")
    project_id = _make_project(client, client_h)
    attacker_id, attacker_h = register(client, "attacker@example.com", "freelancer")
    victim_id, _ = register(client, "victim2@example.com", "freelancer")

    # Trước khi vá: gửi được vì chỉ cần project tồn tại. Nay phải 403.
    r = client.post(
        "/api/v1/social/messages",
        headers=attacker_h,
        json={"project_id": project_id, "receiver_id": victim_id, "content": "spam"},
    )
    assert r.status_code == 403, r.text


def test_freelancer_can_ask_client_before_bidding_on_open_project(client):
    client_id, client_h = register(client, "owner2@example.com", "client")
    project_id = _make_project(client, client_h)
    _, fl_h = register(client, "asker@example.com", "freelancer")
    r = client.post(
        "/api/v1/social/messages",
        headers=fl_h,
        json={"project_id": project_id, "receiver_id": client_id, "content": "Câu hỏi?"},
    )
    assert r.status_code == 201, r.text


def test_client_cannot_cold_message_non_applicant(client):
    _, client_h = register(client, "owner3@example.com", "client")
    project_id = _make_project(client, client_h)
    stranger_id, _ = register(client, "stranger@example.com", "freelancer")
    r = client.post(
        "/api/v1/social/messages",
        headers=client_h,
        json={"project_id": project_id, "receiver_id": stranger_id, "content": "hi"},
    )
    assert r.status_code == 403


def test_client_can_reply_after_inquiry_and_chat_with_applicant(client):
    client_id, client_h = register(client, "owner4@example.com", "client")
    project_id = _make_project(client, client_h)
    fl_id, fl_h = register(client, "fl4@example.com", "freelancer")

    # freelancer hỏi trước -> client trả lời được
    client.post(
        "/api/v1/social/messages",
        headers=fl_h,
        json={"project_id": project_id, "receiver_id": client_id, "content": "Hỏi"},
    )
    r = client.post(
        "/api/v1/social/messages",
        headers=client_h,
        json={"project_id": project_id, "receiver_id": fl_id, "content": "Trả lời"},
    )
    assert r.status_code == 201, r.text

    # có proposal -> hai chiều đều OK
    client.post(
        f"/api/v1/projects/{project_id}/proposals",
        headers=fl_h,
        json={"proposed_amount": 200, "estimated_days": 5, "cover_letter": "Tôi làm được."},
    )
    r = client.post(
        "/api/v1/social/messages",
        headers=fl_h,
        json={"project_id": project_id, "receiver_id": client_id, "content": "Ok"},
    )
    assert r.status_code == 201


def test_dm_without_project_still_requires_friendship(client):
    a_id, a_h = register(client, "a@example.com", "freelancer")
    b_id, _ = register(client, "b@example.com", "freelancer")
    r = client.post(
        "/api/v1/social/messages",
        headers=a_h,
        json={"receiver_id": b_id, "content": "hi"},
    )
    assert r.status_code == 403


def test_cannot_read_thread_of_unrelated_project(client):
    _, client_h = register(client, "owner5@example.com", "client")
    project_id = _make_project(client, client_h)
    _, a_h = register(client, "x@example.com", "freelancer")
    y_id, _ = register(client, "y@example.com", "freelancer")
    r = client.get(
        f"/api/v1/social/messages?project_id={project_id}&peer_id={y_id}", headers=a_h
    )
    assert r.status_code == 403
