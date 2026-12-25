
import io
import os
from typing import Any

import cv2
import numpy as np
import pymupdf
import pytesseract
from PIL import Image


# Windows Tesseract executable
TESSERACT_PATH = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

if os.path.exists(TESSERACT_PATH):
    pytesseract.pytesseract.tesseract_cmd = TESSERACT_PATH


SUPPORTED_IMAGE_TYPES = {
    "image/jpeg",
    "image/png",
}


def preprocess_image(image: Image.Image) -> np.ndarray:
    """Prepare an image to improve OCR recognition."""

    rgb_image = np.array(image.convert("RGB"))
    gray_image = cv2.cvtColor(rgb_image, cv2.COLOR_RGB2GRAY)

    # Enlarge small document images.
    height, width = gray_image.shape
    if width < 1500:
        scale = 1500 / width
        gray_image = cv2.resize(
            gray_image,
            None,
            fx=scale,
            fy=scale,
            interpolation=cv2.INTER_CUBIC,
        )

    # Improve contrast.
    processed = cv2.threshold(
        gray_image,
        0,
        255,
        cv2.THRESH_BINARY + cv2.THRESH_OTSU,
    )[1]

    return processed


def extract_image_text(image_bytes: bytes) -> dict[str, Any]:
    """Extract text from a JPG or PNG image."""

    with Image.open(io.BytesIO(image_bytes)) as image:
        processed = preprocess_image(image)

        ocr_data = pytesseract.image_to_data(
            processed,
            lang="eng",
            config="--psm 3",
            output_type=pytesseract.Output.DICT,
        )

        text = pytesseract.image_to_string(
            processed,
            lang="eng",
            config="--psm 3",
        )

        confidences = [
            float(value)
            for value in ocr_data["conf"]
            if value != "-1"
        ]

        average_confidence = (
            round(sum(confidences) / len(confidences), 2)
            if confidences
            else 0
        )

        return {
            "text": text.strip(),
            "method": "tesseract_ocr",
            "confidence": average_confidence,
        }


def extract_pdf_text(pdf_bytes: bytes) -> dict[str, Any]:
    """Extract digital PDF text and OCR scanned pages."""

    results = []

    with pymupdf.open(
        stream=pdf_bytes,
        filetype="pdf",
    ) as document:

        if document.is_encrypted:
            raise ValueError("Password-protected PDFs are not supported.")

        if document.page_count > 100:
            raise ValueError("PDF cannot contain more than 100 pages.")

        for page_number, page in enumerate(document, start=1):

            text = page.get_text("text").strip()
            method = "pdf_text_extraction"
            confidence = None

            # If little or no text exists, use OCR.
            if len(text) < 30:
                pixmap = page.get_pixmap(
                    matrix=pymupdf.Matrix(2, 2),
                    alpha=False,
                )

                image = Image.open(
                    io.BytesIO(pixmap.tobytes("png"))
                )

                processed = preprocess_image(image)

                text = pytesseract.image_to_string(
                    processed,
                    lang="eng",
                    config="--psm 3",
                ).strip()

                method = "tesseract_ocr"

                ocr_data = pytesseract.image_to_data(
                    processed,
                    lang="eng",
                    config="--psm 3",
                    output_type=pytesseract.Output.DICT,
                )

                confidences = [
                    float(value)
                    for value in ocr_data["conf"]
                    if value != "-1"
                ]

                confidence = (
                    round(sum(confidences) / len(confidences), 2)
                    if confidences
                    else 0
                )

            results.append({
                "page": page_number,
                "text": text,
                "method": method,
                "confidence": confidence,
            })

    return {
        "total_pages": len(results),
        "pages": results,
        "full_text": "\n\n".join(
            result["text"] for result in results
        ),
    }


def process_document(
    file_bytes: bytes,
    content_type: str,
) -> dict[str, Any]:
    """Choose the correct extraction method."""

    if not file_bytes:
        raise ValueError("Uploaded document is empty.")

    if content_type == "application/pdf":
        return {
            "document_type": "PDF",
            **extract_pdf_text(file_bytes),
        }

    if content_type in SUPPORTED_IMAGE_TYPES:
        result = extract_image_text(file_bytes)

        return {
            "document_type": "IMAGE",
            "total_pages": 1,
            "pages": [{
                "page": 1,
                **result,
            }],
            "full_text": result["text"],
        }

    raise ValueError(
        "Only PDF, JPG and PNG documents are supported."
    )
