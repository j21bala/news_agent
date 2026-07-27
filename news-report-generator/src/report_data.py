from datetime import date
from schema import FIELDS
from extractor import extract_article
from summarizer import summarize_text
from entities import extract_people
from classifier import classify_document

def build_record(url: str):
    article = extract_article(url)

    record = {field: "" for field in FIELDS}
    record["Fecha Ingreso"] = str(date.today())
    record["Originador"] = "Automático"
    record["Enlace"] = url
    record["Titular"] = article["title"]
    record["Personas involucradas"] = ", ".join(extract_people(article["text"]))
    record["Tipo de Documento"] = classify_document(article["text"], url)
    record["Estado"] = "Pendiente"
    record["Resumen"] = summarize_text(article["text"])

    return record