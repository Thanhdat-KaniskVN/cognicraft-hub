"""Only the owner changes the roadmap; everyone may read it and leave a like."""
import os
import shutil
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import app as hub  # noqa: E402

PASSWORD = "mật-khẩu-đủ-dài-để-thử"
WRITES = [("POST", "/api/admin/node", {"id": "x", "name": "X"}), ("DELETE", "/api/admin/node/math", None),
          ("POST", "/api/admin/link", {"source": "a", "target": "b"}), ("DELETE", "/api/admin/link", {"source": "a", "target": "b"}),
          ("POST", "/api/node/note", {"id": "math", "note": "n"})]


@pytest.fixture
def web(tmp_path, monkeypatch):
    for name in ("DATA_FILE", "LIKES_FILE"):
        copy = tmp_path / os.path.basename(getattr(hub, name))
        shutil.copy(getattr(hub, name), copy)
        monkeypatch.setattr(hub, name, str(copy))
    monkeypatch.delenv("HUB_ADMIN_PASSWORD", raising=False)
    return hub.app.test_client()


def tries(web, **more):
    return [web.open(path, method=method, json=body, **more).status_code for method, path, body in WRITES]


def test_locked_until_a_password_is_set(web, monkeypatch):
    before = hub.read_data()
    assert tries(web) == tries(web, auth=("x", "")) == [403] * 5 and web.get("/admin").status_code == 403
    monkeypatch.setenv("HUB_ADMIN_PASSWORD", "short")
    assert tries(web, auth=("x", "short")) == [403] * 5
    assert hub.read_data() == before


def test_only_the_right_password_opens(web, monkeypatch):
    monkeypatch.setenv("HUB_ADMIN_PASSWORD", PASSWORD)
    before = hub.read_data()
    assert tries(web) == tries(web, auth=("x", "wrong")) == [401] * 5 and web.get("/admin").status_code == 401
    assert hub.read_data() == before
    assert web.post("/api/admin/node", json={"id": "x", "name": "X"}, auth=("dat", PASSWORD)).status_code == 200
    assert any(n["id"] == "x" for n in hub.read_data()["nodes"])


def test_visitors_still_read_and_like(web):
    assert [web.get(p).status_code for p in ("/", "/expertise", "/projects", "/books", "/contact", "/api/roadmap", "/api/likes")] == [200] * 7
    assert web.post("/api/like").status_code == 200


def test_a_new_write_is_locked_by_itself():
    writes = {r.endpoint for r in hub.app.url_map.iter_rules() if r.methods & {"POST", "PUT", "PATCH", "DELETE"}}
    assert hub.OPEN_WRITES == {"add_like"} and hub.OPEN_WRITES < writes
