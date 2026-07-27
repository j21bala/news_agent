def classify_document(text: str, url: str = "") -> str:
    t = f"{text} {url}".lower()

    if any(x in t for x in ["captura", "capturado", "detenido", "arrestado"]):
        return "Noticia Judicial"
    if any(x in t for x in ["alcaldía", "gobierno", "ministerio", "presidente", "congreso"]):
        return "Noticia Política"
    if any(x in t for x in ["banco", "fiduciaria", "crédito", "financiero", "economía"]):
        return "Noticia Financiera"
    if any(x in t for x in ["deporte", "fútbol", "partido", "torneo"]):
        return "Noticia Deportiva"
    return "Noticia General"