"""Local staging and export for Akoasm's Notebook. Never sends data to a server."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
from datetime import date
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "workspace"
IMAGES = {".png", ".jpg", ".jpeg", ".webp"}
SUPPORTED = IMAGES | {".pdf", ".pptx", ".docx", ".txt", ".md"}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + ".tmp")
    temp.write_text(text, encoding="utf-8")
    temp.replace(path)


def dump(path, data):
    write(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def ensure(condition, reason):
    if not condition:
        raise ValueError(reason)


def units(path, folder):
    ext = path.suffix.lower()
    if ext == ".pdf":
        import pypdfium2 as pdf
        with pdf.PdfDocument(path) as doc:
            for n in range(len(doc)):
                page = doc[n]
                text = page.get_textpage().get_text_bounded().strip()
                thumb = folder / f"p{n+1:04}.webp"
                page.render(scale=min(2, 1600 / max(page.get_size()))).to_pil().save(thumb, quality=90)
                yield text, [thumb.name], len(text) < 30
                page.close()
    elif ext == ".pptx":
        from pptx import Presentation
        from pptx.enum.shapes import MSO_SHAPE_TYPE

        def parts(shapes):
            for shape in sorted(shapes, key=lambda s: (s.top or 0, s.left or 0)):
                if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
                    yield from parts(shape.shapes)
                else:
                    yield shape
        for n, slide in enumerate(Presentation(path).slides, 1):
            text, images, review = [], [], False
            for shape in parts(slide.shapes):
                if shape.has_table:
                    text.extend(" | ".join(c.text for c in row.cells) for row in shape.table.rows)
                elif shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
                    img = shape.image
                    name = f"s{n:04}-{len(images)+1}.{img.ext}"
                    (folder / name).write_bytes(img.blob)
                    images.append(name)
                elif shape.has_text_frame and shape.text.strip():
                    text.append(shape.text.strip())
                else:
                    review = True
            yield "\n\n".join(text), images, review or bool(images) or not text
    elif ext == ".docx":
        from docx import Document
        from docx.table import Table
        doc = Document(path)
        for block in doc.iter_inner_content():
            if isinstance(block, Table):
                yield "\n".join(" | ".join(c.text for c in row.cells) for row in block.rows), [], True
            elif block.text.strip() or "<w:drawing" in block._p.xml or "<m:oMath" in block._p.xml:
                yield block.text, [], "<w:drawing" in block._p.xml or "<m:oMath" in block._p.xml
    elif ext in IMAGES:
        from PIL import Image, ImageOps
        with Image.open(path) as img:
            ImageOps.exif_transpose(img).convert("RGB").save(folder / "scan.webp", quality=95)
        yield "", ["scan.webp"], True
    else:
        yield path.read_text(encoding="utf-8-sig"), [], False


def ingest():
    inbox = WORK / "inbox"
    inbox.mkdir(parents=True, exist_ok=True)
    records, pending = {}, []
    for file in sorted(inbox.rglob("*")):
        if not file.is_file():
            continue
        relative = file.relative_to(inbox).as_posix()
        if file.is_symlink() or not file.resolve().is_relative_to(inbox.resolve()) or file.suffix.lower() not in SUPPORTED:
            pending.append(relative)
            continue
        key = digest(file)
        if key in records:
            records[key]["aliases"].append(relative)
            continue
        folder = WORK / "sources" / key
        folder.mkdir(parents=True, exist_ok=True)
        ledger = folder / "coverage.json"
        if not ledger.exists():
            try:
                entries = []
                for number, (body, images, review) in enumerate(units(file, folder), 1):
                    name = f"{number:04}.txt"
                    write(folder / name, body)
                    entries.append(dict(unit=number, text=name, images=images,
                                        review=review, target="", skip_reason=""))
                ensure(entries, "没有可用的页或段落")
                dump(ledger, entries)
            except Exception as error:
                pending.append(f"{relative} / {error}")
                continue
        entries = json.loads(ledger.read_text("utf-8"))
        records[key] = dict(source=relative, aliases=[], units=len(entries),
                            unmapped=sum(not (u["target"] or u["skip_reason"]) for u in entries),
                            review=sum(u["review"] for u in entries))
    dump(WORK / "inventory.json", {"sources": records, "pending": pending})
    print(f"已归档 {len(records)} 份独立资料，需重查 {len(pending)} 份。详见 workspace/inventory.json")
    if pending:
        raise SystemExit(1)


def draft(uid):
    ensure(re.fullmatch("[a-z0-9][a-z0-9-]{0,70}", uid), "编号只用小写英文、数字和连字符")
    return WORK / "drafts" / uid


def create(uid):
    folder = draft(uid)
    folder.mkdir(parents=True, exist_ok=False)
    dump(folder / "meta.json", dict(uid=uid, title="", area="math", course="", kind="note",
         chapter=1, published_on=date.today().isoformat(), topics=[], lang="zh-CN",
         pdf="", sources=[], approved=False))
    write(folder / "body.md", "")
    (folder / "images").mkdir()


def export(uid):
    folder = draft(uid)
    meta = json.loads((folder / "meta.json").read_text("utf-8"))
    body = (folder / "body.md").read_text("utf-8-sig").strip()
    ensure(meta.get("approved") is True, "只导出明确批准公开的版本")
    ensure(meta["uid"] == uid and meta["area"] in ("math", "electives"), "编号或分类无效")
    ensure(meta["kind"] in ("note", "textbook") and meta["lang"] in ("zh-CN", "en"), "类型或语言无效")
    ensure(all(isinstance(meta[k], str) and meta[k].strip() for k in ("title","course")), "缺少课程名或标题")
    ensure(type(meta["chapter"]) is int and meta["chapter"] >= 0, "讲次应为非负整数")
    ensure(isinstance(meta["topics"], list) and all(isinstance(x,str) for x in meta["topics"]), "标签格式无效")
    ensure(date.fromisoformat(meta.get("revised_on", meta["published_on"])) >= date.fromisoformat(meta["published_on"]), "修订日期早于首发")
    ensure(body or meta["pdf"], "正文与附件不能同时为空")
    ensure(not re.search(r"(?i)(?:file:|[a-z]:[\\/]|workspace/|javascript:|<script|<iframe|<object|<embed|\bon\w+\s*=|\{%|\{\{)",body), "请检查本机路径、活动代码或模板表达式")
    ensure(body.count("$$") % 2 == 0 and body.count(chr(96)*3) % 2 == 0, "检查公式或代码块闭合")
    for key in meta.get("sources", []):
        ensure(re.fullmatch("[0-9a-f]{64}", key), "来源编号无效")
        entries = json.loads((WORK / "sources" / key / "coverage.json").read_text("utf-8"))
        ensure(all((u["target"] or u["skip_reason"]) and not u["review"] for u in entries), "原资料有未对应或待核实页")
    fields = ("uid","title","area","course","kind","chapter","topics","lang","published_on","revised_on")
    public = {k:meta[k] for k in fields if k in meta}
    for key in ("library_group","library_group_zh","library_section","library_section_zh"):
        if key in meta:
            value = meta[key]
            ensure(isinstance(value, str) and len(value.splitlines()) <= 1 and not any(c in value for c in "\r\n"),
                   f"{key} 应为单行文本")
            public[key] = value.strip()
    public["status"] = "published"
    staging = WORK / "export" / uid
    staging.mkdir(parents=True, exist_ok=True)
    files = []
    if meta["pdf"]:
        ensure(meta["pdf"] == "book.pdf", "审核版 PDF 必须命名为 book.pdf")
        pdf = folder / "book.pdf"
        ensure(not pdf.is_symlink() and pdf.stat().st_size < 95*1024**2, "检查 PDF 大小或链接")
        with pdf.open("rb") as stream:
            ensure(stream.read(5)==b"%PDF-", "附件不是 PDF")
        filename = meta.get("pdf_filename", f"{digest(pdf)[:16]}.pdf")
        ensure(isinstance(filename, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 ,_-]*\.pdf", filename), "PDF 文件名格式无效")
        name = f"media/{uid}/{filename}"
        (staging / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(pdf, staging / name)
        public["pdf"] = "/" + quote(name, safe="/")
        files.append(name)
    def image(match):
        from PIL import Image, ImageOps
        file = folder / "images" / match[2]
        ensure(file.suffix.lower() in IMAGES and not file.is_symlink(), "图片格式无效")
        name = f"media/{uid}/{digest(file)[:16]}.webp"
        (staging / name).parent.mkdir(parents=True, exist_ok=True)
        with Image.open(file) as source:
            im = ImageOps.exif_transpose(source).convert("RGBA")
            im.thumbnail((2600,2600))
            im.save(staging / name, quality=94, exif=b"")
        files.append(name)
        return f"![{match[1]}](/{name})"
    body = re.sub(r"!\[([^\]]*)\]\(images/([\w.-]+)\)",image,body)
    ensure(not re.search(r"!\[[^\]]*\]\((?!/media/)",body), "图片请放在 images 并使用简单文件名")
    header = "\n".join(k+": "+json.dumps(v,ensure_ascii=False) for k,v in public.items())
    article = f"_materials/{uid}.md"
    write(staging / article, f"---\n{header}\n---\n\n{body}\n")
    files.append(article)
    for name in set(files):
        target = ROOT / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(staging / name, target)
    dump(staging / "publish.json",sorted(set(files)))
    print("导出通过。待发布文件",sorted(set(files)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=["ingest","new","export"])
    parser.add_argument("uid",nargs="?")
    args = parser.parse_args()
    if args.task=="ingest":
        ingest()
    elif not args.uid:
        parser.error("需要稳定的材料编号")
    elif args.task=="new":
        create(args.uid)
    else:
        export(args.uid)
