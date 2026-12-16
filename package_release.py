"""Create source and static distribution archives without traversing local data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
dist = root / "dist"
dist.mkdir(exist_ok=True)
pages = ["docs/index.html", "docs/offline.html", "docs/source.html", "docs/llm.html", "docs/.nojekyll"]
files = set(pages + [".gitignore", "publish_source.py", "package_release.py"])
for pattern in ("README.md", "REPRODUCE.md", "*.mjs", "*.sql"):
    files.update(p.name for p in root.glob(pattern))
for directory in ("ask", "docs/hotels", "warehouse", "knowledge_base", "eda"):
    for path in (root/directory).rglob("*"):
        if not path.is_file() or path.is_symlink():
            continue
        relative = path.relative_to(root)
        if any(p.startswith(".") or p in ("logs","target","__pycache__","dbt_packages") for p in relative.parts):
            continue
        if relative.as_posix() in {"eda/trends.html", "ask/template.html"}:
            continue
        if path.suffix in {".md",".py",".js",".sql",".html",".css",".csv",".svg",".yml"} or path.name=="requirements.txt":
            files.add(relative.as_posix())

for name, members in [("source", sorted(files)), ("pages", pages)]:
    output = dist / f"tripora-{name}.zip"
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for member in members:
            path = root/member
            if not path.resolve().is_relative_to(root) or path.is_symlink():
                raise ValueError(member)
            archive.write(path, path.name if name=="pages" else member)
    with ZipFile(output) as archive:
        if archive.testzip():
            raise ValueError("Failed ZIP validation")
        print(output.name, len(archive.namelist()), "files", output.stat().st_size, "bytes")
