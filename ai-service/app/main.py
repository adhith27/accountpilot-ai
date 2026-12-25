
from fastapi import FastAPI, File, HTTPException, UploadFile

from app.services.ocr_service import process_document
from app.services.classification_service import classify_document


app = FastAPI(
    title="AccountPilot AI Service",
    version="0.3.0",
    description="AI-powered financial document processing and classification service",
)


MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
}


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "accountpilot-ai",
        "status": "healthy",
    }


@app.post("/ocr/extract")
async def extract_document(
    file: UploadFile = File(...),
):
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG and PNG files are supported.",
        )

    file_bytes = await file.read(MAX_FILE_SIZE + 1)

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size cannot exceed 10 MB.",
        )

    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty.",
        )

    try:
        # Step 1: Extract text using existing OCR service.
        extraction = process_document(
            file_bytes=file_bytes,
            content_type=file.content_type,
        )

        # Step 2: Classify the extracted financial document.
        classification = classify_document(
            extraction.get("full_text", "")
        )

        # Step 3: Return OCR and classification results.
        return {
            "success": True,
            "message": "Document extracted and classified successfully.",
            "file_name": file.filename,
            "extraction": extraction,
            "classification": classification,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception:
        raise HTTPException(
            status_code=422,
            detail="Unable to process this document. Check that the file is valid and readable.",
        )
