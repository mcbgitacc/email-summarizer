import base64
import io
from groq import Groq
import fitz  # PyMuPDF
import pandas as pd
import docx
from ..config import settings

_groq = Groq(api_key=settings.GROQ_API_KEY)

_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp"}
_EXCEL_EXTS = {".xlsx", ".xls"}


def _extract_pdf(data: bytes) -> str:
    doc = fitz.open(stream=data, filetype="pdf")
    text = "".join(page.get_text() for page in doc)
    return text.strip()[:8000]


def _extract_image(data: bytes, content_type: str) -> str:
    b64 = base64.b64encode(data).decode()
    resp = _groq.chat.completions.create(
        model="llama-3.2-11b-vision-preview",
        messages=[{
            "role": "user",
            "content": [
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:{content_type};base64,{b64}"},
                },
                {
                    "type": "text",
                    "text": (
                        "Extract and describe all text, tables, charts, and key information "
                        "visible in this image. Be thorough and structured."
                    ),
                },
            ],
        }],
        max_tokens=1024,
    )
    return resp.choices[0].message.content


def _extract_csv(data: bytes) -> str:
    df = pd.read_csv(io.BytesIO(data))
    out = f"CSV — {len(df)} rows × {len(df.columns)} columns\n"
    out += f"Columns: {', '.join(str(c) for c in df.columns)}\n"
    out += f"Sample (first 5 rows):\n{df.head(5).to_string()}"
    return out[:5000]


def _extract_docx(data: bytes) -> str:
    doc = docx.Document(io.BytesIO(data))
    text = "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    for table in doc.tables:
        for row in table.rows:
            text += "\n" + " | ".join(cell.text.strip() for cell in row.cells)
    return text.strip()[:8000]


def _extract_excel(data: bytes) -> str:
    xl = pd.ExcelFile(io.BytesIO(data))
    out = f"Excel — {len(xl.sheet_names)} sheet(s): {', '.join(xl.sheet_names)}\n\n"
    for sheet in xl.sheet_names[:3]:
        df = xl.parse(sheet)
        out += f"Sheet '{sheet}': {len(df)} rows × {len(df.columns)} columns\n"
        out += f"Columns: {', '.join(str(c) for c in df.columns)}\n"
        out += f"Sample:\n{df.head(3).to_string()}\n\n"
    return out[:5000]


def process_attachment(filename: str, content_type: str, content_b64: str) -> str:
    data = base64.b64decode(content_b64)
    ext = ("." + filename.rsplit(".", 1)[-1]).lower() if "." in filename else ""

    if ext == ".pdf" or "pdf" in content_type:
        return _extract_pdf(data)
    if ext in _IMAGE_EXTS or content_type.startswith("image/"):
        return _extract_image(data, content_type)
    if ext == ".csv" or "csv" in content_type:
        return _extract_csv(data)
    if ext in _EXCEL_EXTS or "excel" in content_type or "spreadsheet" in content_type:
        return _extract_excel(data)
    if ext == ".docx" or "wordprocessingml" in content_type:
        return _extract_docx(data)
    if ext == ".txt" or "text/plain" in content_type:
        return data.decode("utf-8", errors="ignore")[:5000]

    return f"['{filename}' ({content_type}) — extraction not supported]"
