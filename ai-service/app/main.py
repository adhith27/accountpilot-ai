from fastapi import FastAPI

app = FastAPI(
    title="AccountPilot AI Service",
    version="0.1.0"
)

@app.get("/health")
def health():
    return {
        "success": True,
        "service": "accountpilot-ai",
        "status": "healthy"
    }
