from pathlib import Path

target = Path('/home/ubuntu/teacher-assistant-web-v2/client/index.html')
html = target.read_text()
replacements = {
    "min-height:700px;padding:30px": "min-height:0;padding:18px",
    "padding:22px 26px": "padding:15px 20px",
    "font-size:30px": "font-size:24px",
    "margin:18px 0": "margin:12px 0",
    "gap:13px": "gap:9px",
    "min-height:118px": "min-height:82px",
    "padding:9px 13px": "padding:7px 11px",
    "padding:12px;display:flex": "padding:8px;display:flex",
    "gap:8px;text-align:center": "gap:5px;text-align:center",
    "padding:7px 8px;font-size:15px": "padding:5px 7px;font-size:13px",
    "margin-top:22px;padding:14px 4px 0": "margin-top:12px;padding:10px 4px 0",
}
for old, new in replacements.items():
    if old not in html:
        raise SystemExit(f'Missing style token: {old}')
    html = html.replace(old, new, 1)
target.write_text(html)
print('{"status":"SEATING_PDF_LAYOUT_TIGHTENED"}')
