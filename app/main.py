from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field

from app.config import get_settings
from app.llm_client import LLMError, ask_llm


BASE_DIR = Path(__file__).resolve().parent.parent

app = FastAPI(title="Team Brief AI Dashboard")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


class AskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1500)


@app.get("/")
async def index(request: Request):
    return templates.TemplateResponse(request, "index.html")


@app.post("/api/ask")
async def ask(request: AskRequest):
    settings = get_settings()
    try:
        answer = await ask_llm(request.question.strip(), settings)
    except LLMError as exc:
        return JSONResponse(
            status_code=400,
            content={"ok": False, "error": str(exc)},
        )
    except Exception:
        return JSONResponse(
            status_code=500,
            content={
                "ok": False,
                "error": "Unexpected server error. Please try again in a moment.",
            },
        )

    return {"ok": True, "answer": answer}
