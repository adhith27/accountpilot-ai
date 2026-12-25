
import re
from typing import Any


# Keywords and their relative importance for each financial document type.
CLASSIFICATION_RULES = {
    "INVOICE": {
        "tax invoice": 5,
        "invoice number": 5,
        "invoice no": 4,
        "bill to": 3,
        "ship to": 3,
        "taxable value": 4,
        "hsn": 3,
        "sac": 3,
        "cgst": 2,
        "sgst": 2,
        "igst": 2,
        "total invoice value": 5,
        "invoice date": 4,
        "place of supply": 3,
    },

    "BANK_STATEMENT": {
        "bank statement": 6,
        "account statement": 6,
        "opening balance": 5,
        "closing balance": 5,
        "available balance": 4,
        "transaction date": 3,
        "withdrawal": 3,
        "deposit": 3,
        "debit": 2,
        "credit": 2,
        "ifsc": 3,
        "utr": 3,
        "account number": 3,
        "narration": 3,
        "cheque number": 3,
    },

    "LEDGER": {
        "ledger account": 6,
        "general ledger": 6,
        "account ledger": 6,
        "journal entry": 4,
        "voucher number": 4,
        "debit balance": 4,
        "credit balance": 4,
        "balance b/f": 4,
        "balance c/f": 4,
        "particulars": 2,
        "ledger folio": 4,
        "opening balance": 2,
        "closing balance": 2,
    },

    "GST_RETURN": {
        "gstr-1": 8,
        "gstr 1": 8,
        "gstr-3b": 8,
        "gstr 3b": 8,
        "gstr-9": 8,
        "gstr 9": 8,
        "gst return": 7,
        "return period": 5,
        "outward supplies": 5,
        "inward supplies": 5,
        "input tax credit": 5,
        "itc": 3,
        "tax payable": 3,
        "gstin": 2,
        "electronic liability register": 5,
    },
}


def normalize_text(text: str) -> str:
    """Normalize extracted OCR text for classification."""

    text = text.lower()
    text = text.replace("\n", " ")
    text = re.sub(r"\s+", " ", text)

    return text.strip()


def classify_document(text: str) -> dict[str, Any]:
    """
    Classify financial documents using OCR text.

    This is a rule-based classifier, not a trained ML model.
    Confidence is a heuristic score, not a calibrated probability.
    """

    normalized_text = normalize_text(text)

    if not normalized_text:
        return {
            "predicted_type": "OTHER",
            "confidence": 0,
            "scores": {},
            "evidence": [],
            "needs_review": True,
            "classification_method": "rule_based",
        }

    scores = {}
    matched_evidence = {}

    for document_type, rules in CLASSIFICATION_RULES.items():

        score = 0
        evidence = []

        for keyword, weight in rules.items():

            if keyword in normalized_text:
                score += weight
                evidence.append({
                    "keyword": keyword,
                    "weight": weight,
                })

        scores[document_type] = score
        matched_evidence[document_type] = evidence

    ranked_types = sorted(
        scores.items(),
        key=lambda item: item[1],
        reverse=True,
    )

    best_type, best_score = ranked_types[0]
    second_score = ranked_types[1][1]

    # Require sufficient evidence before assigning a category.
    if best_score < 5:
        return {
            "predicted_type": "OTHER",
            "confidence": 0,
            "scores": scores,
            "evidence": [],
            "needs_review": True,
            "classification_method": "rule_based",
        }

    score_margin = best_score - second_score

    confidence = min(
        98,
        50 + (best_score * 3) + (score_margin * 3),
    )

    confidence = max(0, int(confidence))

    evidence = matched_evidence[best_type]

    return {
        "predicted_type": best_type,
        "confidence": confidence,
        "scores": scores,
        "evidence": evidence,
        "needs_review": confidence < 75,
        "classification_method": "rule_based",
    }
