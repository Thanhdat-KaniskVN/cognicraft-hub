"""Every page opens, and every picture and inner link on it leads somewhere."""
import os
import re
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import app as hub  # noqa: E402


@pytest.mark.parametrize("path", ["/", "/projects", "/expertise", "/books", "/contact"])
def test_a_page_and_all_it_points_at(path):
    web = hub.app.test_client()
    page = web.get(path)
    text = page.get_data(as_text=True)
    assert page.status_code == 200 and "unpkg.com" not in text
    for to in set(re.findall(r'(?:href|src)="(/[^"]*)"', text)):
        assert web.get(to).status_code == 200, to


def test_about_and_projects_show_the_apps():
    web = hub.app.test_client()
    about, projects = (web.get(p).get_data(as_text=True) for p in ("/", "/projects"))
    assert about.count('class="work"') == 2 and projects.count('class="work"') == 4
    assert "https://feriostudio.com" in about and "https://solipse.app" in about and "Coming Soon" not in projects


def test_every_subject_is_in_the_list_once():
    text = hub.app.test_client().get("/expertise").get_data(as_text=True)
    assert sorted(re.findall(r'data-node="([^"]+)"', text)) == sorted(n["id"] for n in hub.read_data()["nodes"])
