import spacy

_nlp = None

def get_nlp():
    global _nlp
    if _nlp is None:
        _nlp = spacy.load("es_core_news_sm")
    return _nlp

def extract_people(text: str):
    nlp = get_nlp()
    doc = nlp(text)
    people = []
    for ent in doc.ents:
        if ent.label_ == "PER" and ent.text not in people:
            people.append(ent.text)
    return people