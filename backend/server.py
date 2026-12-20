from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Form, Header, Depends, Response, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import io
import uuid
import tempfile
import logging
import requests
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone, date
from dateutil.relativedelta import relativedelta
from pypdf import PdfReader

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# ---- env ----
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
FAMILY_PASSWORD = os.environ.get("FAMILY_PASSWORD", "family123")
APP_NAME = os.environ.get("APP_NAME", "famsure")
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"

async def get_family_password() -> str:
    s = await db.settings.find_one({"key": "family_password"})
    return (s or {}).get("value") or FAMILY_PASSWORD

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ---- storage ----
storage_key: Optional[str] = None

def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key

def put_object(path: str, data: bytes, content_type: str):
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str):
    key = init_storage()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

# ---- auth ----
def require_auth(authorization: Optional[str] = Header(None), auth: Optional[str] = Query(None)):
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    elif auth:
        token = auth
    # Sync version inside FastAPI dep needs async db call; use raw env fallback,
    # then verify against DB-managed password in the route layer if needed.
    if not token:
        raise HTTPException(status_code=401, detail="Invalid password")
    return token

async def verify_token(token: str = Depends(require_auth)) -> bool:
    current = await get_family_password()
    if token != current:
        raise HTTPException(status_code=401, detail="Invalid password")
    return True

# ---- models ----
class LoginRequest(BaseModel):
    password: str

class PolicyBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    category: str  # LIC, Life, Medical, Vehicle, Term, ULIP, MutualFund, FixedDeposit
    name: str
    policy_holder: str
    policy_number: Optional[str] = ""
    insurer: Optional[str] = ""
    premium_amount: Optional[float] = 0.0
    premium_frequency: Optional[str] = "Yearly"  # Monthly, Quarterly, Half-Yearly, Yearly, One-Time
    sum_assured: Optional[float] = 0.0
    start_date: Optional[str] = None  # ISO date string
    next_payment_date: Optional[str] = None
    maturity_date: Optional[str] = None
    renewal_date: Optional[str] = None  # for medical / vehicle (yearly renewals)
    coverage_details: Optional[str] = ""  # what is included
    nominee: Optional[str] = ""
    notes: Optional[str] = ""
    # Medical / Health-specific
    covered_persons: Optional[List[str]] = None  # family members covered (floater / individual)
    room_rent_limit: Optional[str] = ""
    copay: Optional[str] = ""
    waiting_period: Optional[str] = ""
    # Vehicle-specific
    vehicle_number: Optional[str] = ""
    # Mutual fund / FD
    folio_number: Optional[str] = ""

class PolicyCreate(PolicyBase):
    pass

class Policy(PolicyBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class Document(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    policy_id: str
    kind: str  # "policy_copy" or "receipt"
    original_filename: str
    storage_path: str
    content_type: str
    size: int
    ai_summary: Optional[str] = ""
    extracted_fields: Optional[dict] = None
    is_deleted: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class PaymentCreate(BaseModel):
    amount: Optional[float] = None  # if None, uses policy.premium_amount
    paid_on: Optional[str] = None   # ISO date; defaults to today
    paid_by: Optional[str] = ""
    method: Optional[str] = ""      # UPI, Bank Transfer, Cash, Cheque, Auto-Debit, Card…
    reference: Optional[str] = ""
    notes: Optional[str] = ""
    advance_next_due: bool = True

class Payment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    policy_id: str
    policy_name: str = ""
    policy_holder: str = ""
    category: str = ""
    amount: float = 0.0
    paid_on: str = ""
    paid_by: str = ""
    method: str = ""
    reference: str = ""
    notes: str = ""
    previous_due: Optional[str] = None
    new_due: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# ---- helpers ----
FREQ_DELTA = {
    "Monthly": relativedelta(months=1),
    "Quarterly": relativedelta(months=3),
    "Half-Yearly": relativedelta(months=6),
    "Yearly": relativedelta(years=1),
}

def advance_date(iso_date: Optional[str], frequency: Optional[str]) -> Optional[str]:
    delta = FREQ_DELTA.get(frequency or "")
    if not iso_date or not delta:
        return iso_date
    try:
        d = datetime.fromisoformat(iso_date).date()
        return (d + delta).isoformat()
    except Exception:
        return iso_date

def clean(doc: dict) -> dict:
    if doc is None:
        return None
    doc.pop("_id", None)
    return doc

def extract_pdf_text(data: bytes, max_chars: int = 12000) -> str:
    try:
        reader = PdfReader(io.BytesIO(data))
        chunks = []
        for page in reader.pages:
            try:
                chunks.append(page.extract_text() or "")
            except Exception:
                continue
        text = "\n".join(chunks).strip()
        return text[:max_chars]
    except Exception as e:
        logger.warning(f"PDF extract failed: {e}")
        return ""

async def summarize_with_claude(text: str, kind: str) -> str:
    if not text.strip():
        return ""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        system = (
            "You are an insurance & finance assistant for an Indian family. "
            "Summarize the uploaded document in clear, simple bullet points the whole family can understand. "
            "Be concise. Use INR (₹) where amounts appear."
        )
        chat = LlmChat(
            api_key=EMERGENT_KEY,
            session_id=f"doc-{uuid.uuid4()}",
            system_message=system,
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        resp = await chat.send_message(UserMessage(text=_build_prompt(kind, text)))
        return str(resp).strip()
    except Exception as e:
        logger.exception("Claude summary failed")
        return f"AI summary unavailable: {e}"


def _build_prompt(kind: str, text_block: str = "") -> str:
    if kind == "receipt":
        base = (
            "This is a PAYMENT RECEIPT. Extract and present:\n"
            "- Amount paid (₹)\n- Payment date\n- Policy / Reference number\n- Mode of payment\n- Next due date (if mentioned)\n- Any other key info."
        )
    else:
        base = (
            "This is an INSURANCE / INVESTMENT POLICY DOCUMENT. Extract and present:\n"
            "- Policy / Plan name and number\n- Policyholder & nominee\n- Sum assured / Coverage amount (₹)\n"
            "- Premium amount & frequency\n- Start date & maturity date\n- What is INCLUDED (key benefits & covers)\n"
            "- What is EXCLUDED (if mentioned)\n- Key conditions / waiting periods."
        )
    if text_block:
        return base + "\n\nDocument text:\n" + text_block
    return base


async def summarize_with_gemini_ocr(pdf_bytes: bytes, kind: str) -> str:
    """OCR fallback for scanned PDFs — Gemini natively reads image-based PDFs."""
    tmp_path = None
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, FileContentWithMimeType
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tf:
            tf.write(pdf_bytes)
            tmp_path = tf.name
        system = (
            "You are an insurance & finance assistant for an Indian family. "
            "The attached PDF may be a SCANNED IMAGE — read it carefully (OCR). "
            "Summarize in clear, simple bullet points the whole family can understand. "
            "Be concise. Use INR (₹) where amounts appear."
        )
        prompt = _build_prompt(kind) + "\n\n(The document is attached as a scanned PDF — read it visually.)"
        chat = LlmChat(
            api_key=EMERGENT_KEY,
            session_id=f"doc-ocr-{uuid.uuid4()}",
            system_message=system,
        ).with_model("gemini", "gemini-3-flash-preview")
        pdf_attachment = FileContentWithMimeType(file_path=tmp_path, mime_type="application/pdf")
        resp = await chat.send_message(UserMessage(text=prompt, file_contents=[pdf_attachment]))
        summary = str(resp).strip()
        if summary:
            return "📷 OCR (scanned PDF):\n\n" + summary
        return ""
    except Exception as e:
        logger.exception("Gemini OCR summary failed")
        return f"AI summary unavailable (OCR error): {e}"
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass


async def summarize_pdf(pdf_bytes: bytes, kind: str) -> str:
    """Try text-based summary (Claude). If PDF has too little extractable text, fall back to Gemini OCR."""
    text = extract_pdf_text(pdf_bytes)
    # Heuristic: under ~80 chars of extractable text usually means a scanned / image-only PDF.
    if len(text.strip()) < 80:
        logger.info("Low-text PDF detected (chars=%d) — using Gemini OCR fallback", len(text.strip()))
        return await summarize_with_gemini_ocr(pdf_bytes, kind)
    return await summarize_with_claude(text, kind)


async def extract_policy_fields(summary_text: str, kind: str) -> dict:
    """Use Claude to convert a free-form AI summary into structured JSON fields."""
    if not summary_text.strip() or "AI summary unavailable" in summary_text:
        return {}
    if kind == "receipt":
        return {}  # receipts don't pre-fill policy fields
    try:
        import json
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        system = (
            "You convert insurance/investment policy summaries into STRICT JSON. "
            "Only output valid JSON. No prose, no markdown fences."
        )
        prompt = (
            "From the policy/investment document summary below, extract these fields. "
            "Return STRICT JSON with EXACTLY these keys (use null if a field is not present):\n"
            "{\n"
            '  "category": one of ["LIC","Life","Medical","Vehicle","Term","ULIP","MutualFund","FixedDeposit"] (best guess; "Medical" for mediclaim/health/hospitalisation),\n'
            '  "name": str (plan name),\n'
            '  "policy_number": str,\n'
            '  "insurer": str,\n'
            '  "policy_holder": str (primary proposer / first insured),\n'
            '  "nominee": str,\n'
            '  "premium_amount": number (INR, just the number),\n'
            '  "premium_frequency": one of ["Monthly","Quarterly","Half-Yearly","Yearly","One-Time"],\n'
            '  "sum_assured": number (INR; for medical use sum insured / family floater amount),\n'
            '  "start_date": str (YYYY-MM-DD),\n'
            '  "maturity_date": str (YYYY-MM-DD; only for LIC/Life/Term/ULIP/FixedDeposit; null for Medical/Vehicle/MutualFund),\n'
            '  "renewal_date": str (YYYY-MM-DD; only for Medical/Vehicle yearly renewals; null otherwise),\n'
            '  "covered_persons": array of strings (only for Medical — names of all insured family members),\n'
            '  "room_rent_limit": str (Medical — e.g., "1% of SI" or "₹5000/day"),\n'
            '  "copay": str (Medical — e.g., "10% on age >60"),\n'
            '  "waiting_period": str (Medical — e.g., "30 days initial / 2 yrs PED"),\n'
            '  "vehicle_number": str (Vehicle only),\n'
            '  "folio_number": str (MutualFund only),\n'
            '  "coverage_details": str (concise bullet list of what is included)\n'
            "}\n\n"
            f"Summary:\n{summary_text}"
        )
        chat = LlmChat(
            api_key=EMERGENT_KEY,
            session_id=f"extract-{uuid.uuid4()}",
            system_message=system,
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        resp = await chat.send_message(UserMessage(text=prompt))
        raw = str(resp).strip()
        # Strip code fences if present
        if raw.startswith("```"):
            raw = raw.strip("`")
            if raw.lower().startswith("json"):
                raw = raw[4:]
        start, end = raw.find("{"), raw.rfind("}")
        if start == -1 or end == -1:
            return {}
        data = json.loads(raw[start:end + 1])
        # Clean nulls / blanks
        return {k: v for k, v in data.items() if v not in (None, "", "null")}
    except Exception as e:
        logger.warning(f"extract_policy_fields failed: {e}")
        return {}

# ---- routes ----
@api_router.get("/")
async def root():
    return {"message": "FamSure API", "ok": True}

@api_router.post("/auth/login")
async def login(req: LoginRequest):
    current = await get_family_password()
    if req.password != current:
        raise HTTPException(status_code=401, detail="Invalid family password")
    return {"token": req.password, "ok": True}

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@api_router.post("/auth/change-password")
async def change_password(req: ChangePasswordRequest, _=Depends(verify_token)):
    current = await get_family_password()
    if req.current_password != current:
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    if len(req.new_password) < 4:
        raise HTTPException(status_code=400, detail="New password must be at least 4 characters")
    await db.settings.update_one(
        {"key": "family_password"},
        {"$set": {"key": "family_password", "value": req.new_password}},
        upsert=True,
    )
    return {"ok": True, "token": req.new_password}

@api_router.get("/auth/check")
async def check(_=Depends(verify_token)):
    return {"ok": True}

# ----- policies -----
@api_router.get("/policies", response_model=List[Policy])
async def list_policies(category: Optional[str] = None, _=Depends(verify_token)):
    q = {}
    if category:
        q["category"] = category
    cursor = db.policies.find(q).sort("created_at", -1)
    items = [clean(d) async for d in cursor]
    return items

@api_router.post("/policies", response_model=Policy)
async def create_policy(payload: PolicyCreate, _=Depends(verify_token)):
    p = Policy(**payload.model_dump())
    await db.policies.insert_one(p.model_dump())
    return p

@api_router.get("/policies/{policy_id}", response_model=Policy)
async def get_policy(policy_id: str, _=Depends(verify_token)):
    doc = await db.policies.find_one({"id": policy_id})
    if not doc:
        raise HTTPException(404, "Policy not found")
    return clean(doc)

@api_router.put("/policies/{policy_id}", response_model=Policy)
async def update_policy(policy_id: str, payload: PolicyCreate, _=Depends(verify_token)):
    existing = await db.policies.find_one({"id": policy_id})
    if not existing:
        raise HTTPException(404, "Policy not found")
    update = payload.model_dump()
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.policies.update_one({"id": policy_id}, {"$set": update})
    doc = await db.policies.find_one({"id": policy_id})
    return clean(doc)

@api_router.delete("/policies/{policy_id}")
async def delete_policy(policy_id: str, _=Depends(verify_token)):
    await db.policies.delete_one({"id": policy_id})
    await db.documents.update_many({"policy_id": policy_id}, {"$set": {"is_deleted": True}})
    return {"ok": True}

# ----- documents -----
@api_router.get("/policies/{policy_id}/documents", response_model=List[Document])
async def list_documents(policy_id: str, _=Depends(verify_token)):
    cursor = db.documents.find({"policy_id": policy_id, "is_deleted": False}).sort("created_at", -1)
    items = [clean(d) async for d in cursor if policy_id]
    return items

@api_router.post("/policies/{policy_id}/documents", response_model=Document)
async def upload_document(
    policy_id: str,
    kind: str = Form("policy_copy"),
    file: UploadFile = File(...),
    _=Depends(verify_token),
):
    policy = await db.policies.find_one({"id": policy_id})
    if not policy:
        raise HTTPException(404, "Policy not found")

    ext = (file.filename.rsplit(".", 1)[-1] or "pdf").lower()
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/policies/{policy_id}/{file_id}.{ext}"
    data = await file.read()
    content_type = file.content_type or "application/pdf"

    try:
        result = put_object(path, data, content_type)
    except Exception as e:
        logger.exception("storage upload failed")
        raise HTTPException(500, f"Storage upload failed: {e}")

    # AI summary (PDFs only) — auto-OCR fallback for scanned PDFs via Gemini
    summary = ""
    extracted = {}
    if ext == "pdf":
        summary = await summarize_pdf(data, kind)
        extracted = await extract_policy_fields(summary, kind)

    document = Document(
        id=file_id,
        policy_id=policy_id,
        kind=kind,
        original_filename=file.filename,
        storage_path=result["path"],
        content_type=content_type,
        size=result.get("size", len(data)),
        ai_summary=summary,
        extracted_fields=extracted or None,
    )
    await db.documents.insert_one(document.model_dump())
    return document

@api_router.get("/documents/{document_id}/file")
async def download_document(document_id: str, _=Depends(verify_token)):
    doc = await db.documents.find_one({"id": document_id, "is_deleted": False})
    if not doc:
        raise HTTPException(404, "Document not found")
    try:
        data, ct = get_object(doc["storage_path"])
    except Exception as e:
        raise HTTPException(500, f"Storage fetch failed: {e}")
    return Response(content=data, media_type=doc.get("content_type") or ct,
                    headers={"Content-Disposition": f'inline; filename="{doc["original_filename"]}"'})

@api_router.delete("/documents/{document_id}")
async def delete_document(document_id: str, _=Depends(verify_token)):
    await db.documents.update_one({"id": document_id}, {"$set": {"is_deleted": True}})
    return {"ok": True}

class ApplyFieldsRequest(BaseModel):
    fields: dict

@api_router.post("/policies/{policy_id}/apply-extracted", response_model=Policy)
async def apply_extracted(policy_id: str, payload: ApplyFieldsRequest, _=Depends(verify_token)):
    existing = await db.policies.find_one({"id": policy_id})
    if not existing:
        raise HTTPException(404, "Policy not found")
    allowed = {"category", "name", "policy_number", "insurer", "policy_holder", "nominee",
               "premium_amount", "premium_frequency", "sum_assured",
               "start_date", "maturity_date", "renewal_date", "coverage_details",
               "covered_persons", "room_rent_limit", "copay", "waiting_period",
               "vehicle_number", "folio_number"}
    update = {k: v for k, v in (payload.fields or {}).items() if k in allowed and v not in (None, "")}
    if not update:
        raise HTTPException(400, "No applicable fields")
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.policies.update_one({"id": policy_id}, {"$set": update})
    doc = await db.policies.find_one({"id": policy_id})
    return clean(doc)

# ----- exports -----
import csv
from io import StringIO

def _csv_response(rows: list, headers: list, filename: str):
    buf = StringIO()
    w = csv.writer(buf)
    w.writerow(headers)
    for r in rows:
        w.writerow([r.get(h, "") for h in headers])
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

@api_router.get("/export/policies.csv")
async def export_policies_csv(_=Depends(verify_token)):
    policies = [clean(d) async for d in db.policies.find({})]
    headers = ["category", "name", "policy_holder", "policy_number", "insurer",
               "premium_amount", "premium_frequency", "sum_assured",
               "start_date", "next_payment_date", "maturity_date", "nominee", "coverage_details", "notes"]
    return _csv_response(policies, headers, "famsure_policies.csv")

@api_router.get("/export/ledger.csv")
async def export_ledger_csv(_=Depends(verify_token)):
    payments = [clean(d) async for d in db.payments.find({}).sort("paid_on", -1)]
    headers = ["paid_on", "policy_name", "policy_holder", "category", "amount",
               "method", "paid_by", "reference", "previous_due", "new_due", "notes"]
    return _csv_response(payments, headers, "famsure_ledger.csv")

@api_router.get("/export/all.xlsx")
async def export_all_xlsx(_=Depends(verify_token)):
    from openpyxl import Workbook
    from io import BytesIO
    wb = Workbook()
    # Policies sheet
    ws = wb.active
    ws.title = "Policies"
    p_headers = ["category", "name", "policy_holder", "policy_number", "insurer",
                 "premium_amount", "premium_frequency", "sum_assured",
                 "start_date", "next_payment_date", "maturity_date", "renewal_date",
                 "nominee", "covered_persons", "room_rent_limit", "copay", "waiting_period",
                 "vehicle_number", "folio_number", "coverage_details", "notes"]
    ws.append(p_headers)
    async for p in db.policies.find({}):
        p = clean(p)
        row = []
        for h in p_headers:
            v = p.get(h, "")
            if isinstance(v, list):
                v = ", ".join(v)
            row.append(v)
        ws.append(row)
    # Payments sheet
    ws2 = wb.create_sheet("Payments")
    pay_headers = ["paid_on", "policy_name", "policy_holder", "category", "amount",
                   "method", "paid_by", "reference", "previous_due", "new_due", "notes"]
    ws2.append(pay_headers)
    async for pay in db.payments.find({}).sort("paid_on", -1):
        pay = clean(pay)
        ws2.append([pay.get(h, "") for h in pay_headers])
    buf = BytesIO()
    wb.save(buf)
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="famsure_all.xlsx"'},
    )

# ----- payments / ledger -----
@api_router.post("/extract-pdf")
async def extract_pdf_for_new_policy(
    file: UploadFile = File(...),
    _=Depends(verify_token),
):
    """Upload a PDF before creating a policy. Stores the document with no policy_id,
    runs AI summary + extraction, and returns fields so the form can pre-fill itself."""
    ext = (file.filename.rsplit(".", 1)[-1] or "pdf").lower()
    if ext != "pdf":
        raise HTTPException(400, "Only PDFs supported for auto-fill")
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/pending/{file_id}.pdf"
    data = await file.read()
    content_type = file.content_type or "application/pdf"
    try:
        result = put_object(path, data, content_type)
    except Exception as e:
        raise HTTPException(500, f"Storage upload failed: {e}")

    summary = await summarize_pdf(data, "policy_copy")
    extracted = await extract_policy_fields(summary, "policy_copy")

    document = Document(
        id=file_id,
        policy_id="",  # pending — to be attached on save
        kind="policy_copy",
        original_filename=file.filename,
        storage_path=result["path"],
        content_type=content_type,
        size=result.get("size", len(data)),
        ai_summary=summary,
        extracted_fields=extracted or None,
    )
    await db.documents.insert_one(document.model_dump())
    return {
        "document_id": document.id,
        "ai_summary": summary,
        "extracted_fields": extracted or {},
    }

@api_router.post("/documents/{document_id}/attach/{policy_id}")
async def attach_document(document_id: str, policy_id: str, _=Depends(verify_token)):
    policy = await db.policies.find_one({"id": policy_id})
    if not policy:
        raise HTTPException(404, "Policy not found")
    res = await db.documents.update_one({"id": document_id}, {"$set": {"policy_id": policy_id}})
    if res.matched_count == 0:
        raise HTTPException(404, "Document not found")
    return {"ok": True}

@api_router.get("/policies/{policy_id}/payments", response_model=List[Payment])
async def list_policy_payments(policy_id: str, _=Depends(verify_token)):
    cursor = db.payments.find({"policy_id": policy_id}).sort("paid_on", -1)
    return [clean(d) async for d in cursor]

@api_router.post("/policies/{policy_id}/payments", response_model=Payment)
async def add_payment(policy_id: str, payload: PaymentCreate, _=Depends(verify_token)):
    policy = await db.policies.find_one({"id": policy_id})
    if not policy:
        raise HTTPException(404, "Policy not found")

    amount = payload.amount if payload.amount is not None else (policy.get("premium_amount") or 0.0)
    paid_on = payload.paid_on or date.today().isoformat()
    previous_due = policy.get("next_payment_date")
    new_due = previous_due
    if payload.advance_next_due:
        # Advance from the existing due date if set, else from paid_on.
        base = previous_due or paid_on
        new_due = advance_date(base, policy.get("premium_frequency"))
        if new_due != previous_due:
            await db.policies.update_one(
                {"id": policy_id},
                {"$set": {"next_payment_date": new_due, "updated_at": datetime.now(timezone.utc).isoformat()}},
            )

    payment = Payment(
        policy_id=policy_id,
        policy_name=policy.get("name", ""),
        policy_holder=policy.get("policy_holder", ""),
        category=policy.get("category", ""),
        amount=float(amount or 0),
        paid_on=paid_on,
        paid_by=payload.paid_by or "",
        method=payload.method or "",
        reference=payload.reference or "",
        notes=payload.notes or "",
        previous_due=previous_due,
        new_due=new_due,
    )
    await db.payments.insert_one(payment.model_dump())
    return payment

@api_router.delete("/payments/{payment_id}")
async def delete_payment(payment_id: str, _=Depends(verify_token)):
    res = await db.payments.delete_one({"id": payment_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Payment not found")
    return {"ok": True}

@api_router.get("/ledger", response_model=List[Payment])
async def ledger(member: Optional[str] = None, category: Optional[str] = None,
                 limit: int = 200, _=Depends(verify_token)):
    q = {}
    if member:
        q["policy_holder"] = member
    if category:
        q["category"] = category
    cursor = db.payments.find(q).sort("paid_on", -1).limit(limit)
    return [clean(d) async for d in cursor]

# ----- dashboard / reminders -----
def days_until(iso_date: Optional[str]) -> Optional[int]:
    if not iso_date:
        return None
    try:
        d = datetime.fromisoformat(iso_date).date()
        return (d - date.today()).days
    except Exception:
        return None

@api_router.get("/dashboard")
async def dashboard(_=Depends(verify_token)):
    policies = [clean(d) async for d in db.policies.find({})]
    total_sum_assured = sum((p.get("sum_assured") or 0) for p in policies)
    total_annual_premium = 0.0
    freq_map = {"Monthly": 12, "Quarterly": 4, "Half-Yearly": 2, "Yearly": 1, "One-Time": 0}
    for p in policies:
        prem = p.get("premium_amount") or 0
        freq = freq_map.get(p.get("premium_frequency") or "Yearly", 1)
        total_annual_premium += prem * freq

    upcoming_payments = []
    upcoming_maturities = []
    upcoming_renewals = []
    medical_cover = []
    for p in policies:
        d_pay = days_until(p.get("next_payment_date"))
        if d_pay is not None and d_pay <= 60:
            upcoming_payments.append({
                "policy_id": p["id"], "name": p["name"], "policy_holder": p["policy_holder"],
                "category": p["category"], "amount": p.get("premium_amount"),
                "date": p.get("next_payment_date"), "days": d_pay,
            })
        d_mat = days_until(p.get("maturity_date"))
        if d_mat is not None and d_mat <= 365:
            upcoming_maturities.append({
                "policy_id": p["id"], "name": p["name"], "policy_holder": p["policy_holder"],
                "category": p["category"], "sum_assured": p.get("sum_assured"),
                "date": p.get("maturity_date"), "days": d_mat,
            })
        d_ren = days_until(p.get("renewal_date"))
        if d_ren is not None and d_ren <= 90:
            upcoming_renewals.append({
                "policy_id": p["id"], "name": p["name"], "policy_holder": p["policy_holder"],
                "category": p["category"], "amount": p.get("premium_amount"),
                "date": p.get("renewal_date"), "days": d_ren,
            })
        if p.get("category") == "Medical":
            medical_cover.append({
                "policy_id": p["id"], "name": p["name"],
                "sum_insured": p.get("sum_assured"),
                "covered_persons": p.get("covered_persons") or [p.get("policy_holder")],
                "renewal_date": p.get("renewal_date"),
                "insurer": p.get("insurer"),
            })
    upcoming_payments.sort(key=lambda x: x["days"])
    upcoming_maturities.sort(key=lambda x: x["days"])
    upcoming_renewals.sort(key=lambda x: x["days"])

    # by category breakdown
    by_category = {}
    for p in policies:
        c = p["category"]
        by_category[c] = by_category.get(c, 0) + 1
    # by family member
    by_member = {}
    for p in policies:
        m = p["policy_holder"] or "—"
        by_member[m] = by_member.get(m, 0) + 1

    # YTD paid total from payments ledger
    year_prefix = str(date.today().year)
    ytd_cursor = db.payments.find({"paid_on": {"$gte": f"{year_prefix}-01-01", "$lte": f"{year_prefix}-12-31"}})
    total_paid_ytd = 0.0
    async for pay in ytd_cursor:
        total_paid_ytd += float(pay.get("amount") or 0)

    return {
        "total_policies": len(policies),
        "total_sum_assured": total_sum_assured,
        "total_annual_premium": total_annual_premium,
        "total_paid_ytd": total_paid_ytd,
        "upcoming_payments": upcoming_payments[:10],
        "upcoming_maturities": upcoming_maturities[:10],
        "upcoming_renewals": upcoming_renewals[:10],
        "medical_cover": medical_cover,
        "by_category": [{"category": k, "count": v} for k, v in by_category.items()],
        "by_member": [{"member": k, "count": v} for k, v in by_member.items()],
    }

# ----- reminders / Google Calendar -----
REMINDER_KINDS = {
    "payment": ("next_payment_date", "Premium due"),
    "maturity": ("maturity_date", "Maturity"),
    "renewal": ("renewal_date", "Renewal due"),
}

def build_reminders(policies: list, days_ahead: Optional[int] = None, include_overdue: bool = True) -> list:
    items = []
    for p in policies:
        for kind, (field, label) in REMINDER_KINDS.items():
            iso = p.get(field)
            d = days_until(iso)
            if d is None:
                continue
            if days_ahead is not None and d > days_ahead:
                continue
            if d < 0 and not include_overdue:
                continue
            amount = p.get("sum_assured") if kind == "maturity" else p.get("premium_amount")
            items.append({
                "id": f"{p['id']}-{kind}",
                "policy_id": p["id"], "kind": kind,
                "title": f"{label}: {p['name']}",
                "name": p["name"], "policy_holder": p.get("policy_holder") or "",
                "category": p.get("category") or "", "insurer": p.get("insurer") or "",
                "policy_number": p.get("policy_number") or "",
                "amount": amount, "date": iso[:10], "days": d,
            })
    items.sort(key=lambda x: (x["days"], x["kind"]))
    return items

async def get_calendar_token(create: bool = True) -> Optional[str]:
    s = await db.settings.find_one({"key": "calendar_token"})
    tok = (s or {}).get("value")
    if not tok and create:
        tok = uuid.uuid4().hex
        await db.settings.update_one({"key": "calendar_token"},
                                     {"$set": {"key": "calendar_token", "value": tok}}, upsert=True)
    return tok

def ics_escape(text: str) -> str:
    return (str(text or "").replace("\\", "\\\\").replace(";", "\\;")
            .replace(",", "\\,").replace("\r\n", "\\n").replace("\n", "\\n"))

def ics_fold(line: str) -> str:
    # RFC 5545: lines longer than 75 octets are folded
    out, cur = [], ""
    for ch in line:
        if len((cur + ch).encode("utf-8")) > 74:
            out.append(cur)
            cur = " " + ch
        else:
            cur += ch
    out.append(cur)
    return "\r\n".join(out)

def build_ics(reminders: list) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//House of PSP//FamSure Reminders//EN",
        "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
        "X-WR-CALNAME:FamSure – Family Reminders",
        "X-WR-CALDESC:Premium payments\\, maturities and renewals from FamSure",
        "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H",
    ]
    for r in reminders:
        try:
            start = date.fromisoformat(r["date"])
        except Exception:
            continue
        end = start + relativedelta(days=1)
        amt = r.get("amount")
        amt_txt = f"₹{amt:,.0f}" if isinstance(amt, (int, float)) and amt else "—"
        desc = (f"{r['title']}\nHolder: {r['policy_holder']}\nCategory: {r['category']}\n"
                f"Insurer: {r['insurer'] or '—'}\nPolicy #: {r['policy_number'] or '—'}\n"
                f"{'Sum assured' if r['kind'] == 'maturity' else 'Amount'}: {amt_txt}")
        lines += [
            "BEGIN:VEVENT",
            f"UID:{r['id']}-{r['date']}@famsure",
            f"DTSTAMP:{stamp}",
            f"DTSTART;VALUE=DATE:{start.strftime('%Y%m%d')}",
            f"DTEND;VALUE=DATE:{end.strftime('%Y%m%d')}",
            f"SUMMARY:{ics_escape(r['title'] + ' (' + r['policy_holder'] + ')')}",
            f"DESCRIPTION:{ics_escape(desc)}",
            f"CATEGORIES:{ics_escape(r['kind'].upper())}",
            "TRANSP:TRANSPARENT",
        ]
        for trigger, label in (("-P7D", "in 7 days"), ("-P1D", "tomorrow")):
            lines += ["BEGIN:VALARM", "ACTION:DISPLAY", f"TRIGGER:{trigger}",
                      f"DESCRIPTION:{ics_escape(r['title'] + ' ' + label)}", "END:VALARM"]
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    return "\r\n".join(ics_fold(l) for l in lines) + "\r\n"

@api_router.get("/reminders")
async def list_reminders(days: int = 365, _=Depends(verify_token)):
    policies = [clean(d) async for d in db.policies.find({})]
    return build_reminders(policies, days_ahead=days)

@api_router.get("/calendar/settings")
async def calendar_settings(_=Depends(verify_token)):
    return {"token": await get_calendar_token(), "feed_path": "/api/calendar/feed.ics"}

@api_router.post("/calendar/rotate")
async def calendar_rotate(_=Depends(verify_token)):
    tok = uuid.uuid4().hex
    await db.settings.update_one({"key": "calendar_token"},
                                 {"$set": {"key": "calendar_token", "value": tok}}, upsert=True)
    return {"token": tok, "feed_path": "/api/calendar/feed.ics"}

@api_router.get("/calendar/feed.ics")
async def calendar_feed(key: str = Query(...)):
    # Public (token-protected) so Google Calendar can subscribe "From URL" without the family password.
    tok = await get_calendar_token(create=False)
    if not tok or key != tok:
        raise HTTPException(status_code=401, detail="Invalid calendar key")
    policies = [clean(d) async for d in db.policies.find({})]
    # include the last 30 days so recently-passed dates stay visible
    reminders = [r for r in build_reminders(policies) if r["days"] >= -30]
    return Response(content=build_ics(reminders), media_type="text/calendar; charset=utf-8",
                    headers={"Content-Disposition": 'inline; filename="famsure-reminders.ics"',
                             "Cache-Control": "no-cache"})

@api_router.get("/family")
async def family_members(_=Depends(verify_token)):
    holders = await db.policies.distinct("policy_holder")
    members = set([n for n in holders if n])
    async for p in db.policies.find({"category": "Medical"}):
        for n in (p.get("covered_persons") or []):
            if n: members.add(n)
    return {"members": sorted(members)}

# include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    try:
        init_storage()
        logger.info("Storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
