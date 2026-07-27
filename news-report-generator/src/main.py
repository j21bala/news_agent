import os
from report_data import build_record
from pdf_builder import build_pdf

def main():
    url = input("Pega la URL de la noticia: ").strip()
    if not url:
        print("No se ingresó ninguna URL.")
        return

    os.makedirs("output", exist_ok=True)
    record = build_record(url)
    build_pdf(record, "output/reporte_noticia.pdf")
    print("PDF generado en output/reporte_noticia.pdf")

if __name__ == "__main__":
    main()