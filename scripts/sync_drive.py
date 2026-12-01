"""Refresh the public catalog from three explicitly authorized Drive folders."""
import json
import os
import re
import sys
import time
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote

ROOTS = (
    ("1M8GpTA7xMkhGWytT5PQd06Zj1oc1XoeH", "Temas especiales"),
    ("17b41Fz-ZJo-_6yhZ3k9YT9Cr_S5cm376", "Himnario Partituras"),
    ("1XdUUlM9IHXlw3UtjQkiGVgV9vIV-6Vl3", "Himnario Histórico"),
)
FOLDER = "application/vnd.google-apps.folder"
FIELDS = "id,name,mimeType,parents,size,webViewLink,resourceKey,trashed"
API = "https://www.googleapis.com/drive/v3/files"


# A preparation marker excludes the folder and its entire subtree from the public index.
STATUS_SUFFIX = re.compile(
    r"(?:\s*[-–—]\s*|\s+)(preparacion|prioritario)\s*$|"
    r"(?:\s*[-–—]\s*)?\s*\((preparacion|prioritario)\)\s*$"
)


def in_preparation(name):
    name = "".join(
        c for c in unicodedata.normalize("NFD", name.casefold())
        if not unicodedata.combining(c)
    ).strip()
    while name:
        if name == "preparacion":
            return True
        match = STATUS_SUFFIX.search(name)
        if not match:
            return False
        if (match.group(1) or match.group(2)) == "preparacion":
            return True
        name = name[:match.start()].strip()
    return False


def request_json(session, url, params):
    for attempt in range(5):
        response = session.get(url, params=params, timeout=45)
        if response.status_code in (429, 500, 502, 503, 504) or (
            response.status_code == 403 and any(
                reason in response.text for reason in ("rateLimitExceeded", "userRateLimitExceeded")
            )
        ):
            if attempt == 4:
                raise RuntimeError("Drive temporarily unavailable; existing catalog preserved")
            time.sleep(2 ** attempt)
            continue
        if not response.ok:
            raise RuntimeError(f"Drive API request failed (HTTP {response.status_code}); existing catalog preserved")
        return response.json()
    raise RuntimeError("Drive request failed")


def list_tree(session):
    nodes = {}
    children = defaultdict(set)
    frontier = []
    for root_id, _ in ROOTS:
        item = request_json(session, f"{API}/{root_id}", {
            "fields": FIELDS, "supportsAllDrives": "true",
        })
        if item.get("mimeType") != FOLDER or item.get("trashed"):
            raise RuntimeError("An authorized root folder is unavailable")
        nodes[root_id] = item
        if not in_preparation(item["name"]):
            frontier.append(root_id)
    visited = set()
    while frontier:
        pending = sorted(set(frontier) - visited)
        frontier = []
        for offset in range(0, len(pending), 25):
            batch = pending[offset:offset + 25]
            visited.update(batch)
            q = "trashed = false and (" + " or ".join(f"'{x}' in parents" for x in batch) + ")"
            params = {
                "q": q,
                "pageSize": 100,
                "fields": f"nextPageToken,incompleteSearch,files({FIELDS})",
                "supportsAllDrives": "true",
                "includeItemsFromAllDrives": "true",
            }
            while True:
                data = request_json(session, API, params)
                if data.get("incompleteSearch"):
                    raise RuntimeError("Drive returned an incomplete listing; existing catalog preserved")
                for item in data.get("files", []):
                    parents = set(item.get("parents", [])) & set(batch)
                    if not parents or item.get("trashed"):
                        continue
                    item_id = item["id"]
                    nodes[item_id] = item
                    for parent in parents:
                        children[parent].add(item_id)
                    if (item["mimeType"] == FOLDER and item_id not in visited
                            and not in_preparation(item["name"])):
                        frontier.append(item_id)
                token = data.get("nextPageToken")
                if not token:
                    break
                params["pageToken"] = token
    return nodes, children


def url_for(item):
    if item.get("webViewLink"):
        return item["webViewLink"]
    item_id = quote(item["id"], safe="")
    base = (
        f"https://drive.google.com/drive/folders/{item_id}"
        if item["mimeType"] == FOLDER
        else f"https://drive.google.com/file/d/{item_id}/view"
    )
    if item.get("resourceKey"):
        return base + "?resourcekey=" + quote(item["resourceKey"], safe="")
    return base


def make_catalog(nodes, children):
    def ordered(parent):
        return sorted(
            (i for i in children.get(parent, ())
             if not (nodes[i]["mimeType"] == FOLDER and in_preparation(nodes[i]["name"]))),
            key=lambda i: (nodes[i]["name"].casefold(), i),
        )

    def files_in(folder_id):
        result, visited = [], set()
        def visit(parent, path):
            if parent in visited:
                return
            visited.add(parent)
            for child in ordered(parent):
                item = nodes[child]
                if item["mimeType"] == FOLDER:
                    visit(child, path + [item["name"]])
                else:
                    result.append({
                        "id": child, "title": item["name"], "url": url_for(item),
                        "mime": item["mimeType"], "size": int(item.get("size") or 0),
                        "path": " / ".join(path),
                    })
        visit(folder_id, [])
        return sorted(result, key=lambda f: (f["path"].casefold(), f["title"].casefold(), f["id"]))

    catalog = []
    def entry(folder_id, group, collection="", title=None, direct_only=False):
        item = nodes[folder_id]
        files = files_in(folder_id)
        if direct_only:
            files = [f for f in files if not f["path"]]
        catalog.append({
            "id": folder_id, "group": group, "title": title or item["name"],
            "collection": collection, "url": url_for(item), "files": files,
        })
    for group, (root_id, _) in enumerate(ROOTS):
        if in_preparation(nodes[root_id]["name"]):
            continue
        items = ordered(root_id)
        if any(nodes[i]["mimeType"] != FOLDER for i in items):
            entry(root_id, group, title="Material general", direct_only=True)
        for folder_id in items:
            folder = nodes[folder_id]
            if folder["mimeType"] != FOLDER:
                continue
            if group == 1 and re.match(r"^Himnario\b", folder["name"], re.I):
                sub = ordered(folder_id)
                if any(nodes[i]["mimeType"] != FOLDER for i in sub):
                    entry(folder_id, group, collection=folder["name"], title="Material general", direct_only=True)
                for item_id in sub:
                    if nodes[item_id]["mimeType"] == FOLDER:
                        entry(item_id, group, collection=folder["name"])
            elif group == 2 and folder["name"].casefold() in ("himnario iddp 2", "otras partituras"):
                entry(folder_id, group, "Colecciones")
            else:
                entry(folder_id, group)
    return catalog


def main():
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2 import service_account
    secret = os.environ.get("GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON")
    if not secret:
        raise RuntimeError("Missing repository secret GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON")
    try:
        credentials = service_account.Credentials.from_service_account_info(
            json.loads(secret), scopes=["https://www.googleapis.com/auth/drive.metadata.readonly"]
        )
    except Exception:
        raise RuntimeError("Invalid Google Drive service account secret") from None
    session = AuthorizedSession(credentials)
    nodes, children = list_tree(session)
    catalog = make_catalog(nodes, children)
    count = sum(len(e["files"]) for e in catalog)
    excluded = any(item["mimeType"] == FOLDER and in_preparation(item["name"]) for item in nodes.values())
    if (not catalog or not count) and not excluded:
        raise RuntimeError("Catalog unexpectedly empty; existing catalog preserved")
    output = "window.CATALOG = " + json.dumps(catalog, ensure_ascii=False, separators=(",", ":")).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ";\n"
    target = Path("catalog.js")
    if not target.exists() or target.read_text(encoding="utf-8") != output:
        target.write_text(output, encoding="utf-8")
    print(f"Catalog: {len(catalog)} entries; {count} files.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Never print credential values, raw HTTP responses or stack traces.
        print(f"Synchronization failed: {exc if isinstance(exc, RuntimeError) else type(exc).__name__}", file=sys.stderr)
        sys.exit(1)
