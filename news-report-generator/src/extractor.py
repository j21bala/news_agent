import requests
from bs4 import BeautifulSoup

def extract_article(url: str) -> dict:
    r = requests.get(url, timeout=20, headers={"User-Agent": "Mozilla/5.0"})
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")

    title = ""
    if soup.title and soup.title.string:
        title = soup.title.string.strip()

    article = soup.find("article")
    if article:
        text = " ".join(article.get_text(" ", strip=True).split())
    else:
        paragraphs = soup.find_all("p")
        text = " ".join(p.get_text(" ", strip=True) for p in paragraphs)
        text = " ".join(text.split())

    return {"title": title, "text": text, "url": url}