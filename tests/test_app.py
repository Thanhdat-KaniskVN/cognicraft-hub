import json
import os
import pytest
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app import app


@pytest.fixture
def client(tmp_path):
    """Create a test client with temporary data files."""
    # Copy real data to tmp so tests don't mutate production data
    src_data = os.path.join(app.root_path, 'data')
    tmp_data = str(tmp_path / 'data')
    shutil.copytree(src_data, tmp_data)

    original_data_file = app.config.get('_DATA_FILE')
    original_likes_file = app.config.get('_LIKES_FILE')

    import app as app_module
    app_module.DATA_FILE = os.path.join(tmp_data, 'roadmap.json')
    app_module.LIKES_FILE = os.path.join(tmp_data, 'likes.json')

    app.config['TESTING'] = True
    with app.test_client() as c:
        yield c

    # Restore originals
    app_module.DATA_FILE = os.path.join(app.root_path, 'data', 'roadmap.json')
    app_module.LIKES_FILE = os.path.join(app.root_path, 'data', 'likes.json')


# --- Page Routes ---

class TestPageRoutes:
    def test_index(self, client):
        rv = client.get('/')
        assert rv.status_code == 200

    def test_expertise(self, client):
        rv = client.get('/expertise')
        assert rv.status_code == 200

    def test_roadmap_redirects(self, client):
        rv = client.get('/roadmap')
        assert rv.status_code == 302
        assert '/expertise' in rv.headers['Location']

    def test_projects(self, client):
        rv = client.get('/projects')
        assert rv.status_code == 200

    def test_books(self, client):
        rv = client.get('/books')
        assert rv.status_code == 200

    def test_contact(self, client):
        rv = client.get('/contact')
        assert rv.status_code == 200

    def test_admin(self, client):
        rv = client.get('/admin')
        assert rv.status_code == 200


# --- API Routes ---

class TestAPIRoutes:
    def test_get_roadmap(self, client):
        rv = client.get('/api/roadmap')
        assert rv.status_code == 200
        data = rv.get_json()
        assert 'nodes' in data
        assert 'links' in data
        assert len(data['nodes']) > 0

    def test_get_likes(self, client):
        rv = client.get('/api/likes')
        assert rv.status_code == 200
        data = rv.get_json()
        assert 'count' in data

    def test_add_like(self, client):
        before = client.get('/api/likes').get_json()['count']
        rv = client.post('/api/like')
        assert rv.status_code == 200
        after = rv.get_json()['count']
        assert after == before + 1

    def test_save_node_new(self, client):
        new_node = {"id": "test_node", "name": "Test Node", "desc": "A test"}
        rv = client.post('/api/admin/node', json=new_node)
        assert rv.status_code == 200
        assert rv.get_json()['status'] == 'success'

        roadmap = client.get('/api/roadmap').get_json()
        node = next((n for n in roadmap['nodes'] if n['id'] == 'test_node'), None)
        assert node is not None
        assert node['name'] == 'Test Node'

    def test_save_node_update(self, client):
        new_node = {"id": "test_upd", "name": "Original"}
        client.post('/api/admin/node', json=new_node)

        updated = {"id": "test_upd", "name": "Updated Name"}
        client.post('/api/admin/node', json=updated)

        roadmap = client.get('/api/roadmap').get_json()
        node = next((n for n in roadmap['nodes'] if n['id'] == 'test_upd'), None)
        assert node['name'] == 'Updated Name'

    def test_delete_node(self, client):
        client.post('/api/admin/node', json={"id": "to_delete", "name": "Delete Me"})
        rv = client.delete('/api/admin/node/to_delete')
        assert rv.status_code == 200

        roadmap = client.get('/api/roadmap').get_json()
        assert not any(n['id'] == 'to_delete' for n in roadmap['nodes'])

    def test_save_link(self, client):
        new_link = {"source": "math", "target": "python"}
        rv = client.post('/api/admin/link', json=new_link)
        assert rv.status_code == 200

    def test_save_link_duplicate(self, client):
        link = {"source": "dup_src", "target": "dup_tgt"}
        client.post('/api/admin/link', json=link)
        client.post('/api/admin/link', json=link)

        roadmap = client.get('/api/roadmap').get_json()
        matches = [l for l in roadmap['links'] if l['source'] == 'dup_src' and l['target'] == 'dup_tgt']
        assert len(matches) == 1

    def test_delete_link(self, client):
        link = {"source": "del_src", "target": "del_tgt"}
        client.post('/api/admin/link', json=link)
        rv = client.delete('/api/admin/link', json=link)
        assert rv.status_code == 200

        roadmap = client.get('/api/roadmap').get_json()
        assert not any(l['source'] == 'del_src' and l['target'] == 'del_tgt' for l in roadmap['links'])

    def test_save_note_success(self, client):
        roadmap = client.get('/api/roadmap').get_json()
        first_node_id = roadmap['nodes'][0]['id']

        rv = client.post('/api/node/note', json={"id": first_node_id, "note": "My personal note"})
        assert rv.status_code == 200
        assert rv.get_json()['status'] == 'success'

    def test_save_note_not_found(self, client):
        rv = client.post('/api/node/note', json={"id": "nonexistent_xyz", "note": "test"})
        assert rv.status_code == 404
        assert rv.get_json()['status'] == 'error'
