def summarize_text(text: str, max_sentences: int = 3) -> str:
    if not text:
        return ""
    sentences = [s.strip() for s in text.replace("\n", " ").split(". ") if s.strip()]
    summary = ". ".join(sentences[:max_sentences]).strip()
    if summary and not summary.endswith("."):
        summary += "."
    return summary