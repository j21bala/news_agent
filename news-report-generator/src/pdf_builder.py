from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.units import cm

PAGE_WIDTH, PAGE_HEIGHT = A4

def _header_footer(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(colors.HexColor("#1F4E78"))
    canvas.rect(0, PAGE_HEIGHT - 1.8 * cm, PAGE_WIDTH, 1.8 * cm, fill=1, stroke=0)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 11)
    canvas.drawString(2 * cm, PAGE_HEIGHT - 1.1 * cm, "Informe Corporativo de Noticias")
    canvas.setFont("Helvetica", 8)
    canvas.drawRightString(PAGE_WIDTH - 2 * cm, PAGE_HEIGHT - 1.1 * cm, f"Página {doc.page}")
    canvas.setStrokeColor(colors.HexColor("#1F4E78"))
    canvas.line(2 * cm, PAGE_HEIGHT - 1.95 * cm, PAGE_WIDTH - 2 * cm, PAGE_HEIGHT - 1.95 * cm)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#666666"))
    canvas.drawString(2 * cm, 1.2 * cm, "Generado automáticamente")
    canvas.restoreState()

def build_pdf(record: dict, output_path: str):
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=1.7 * cm,
        rightMargin=1.7 * cm,
        topMargin=2.4 * cm,
        bottomMargin=1.8 * cm,
    )

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="TitleCorp",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#1F4E78"),
        spaceAfter=10,
    ))
    styles.add(ParagraphStyle(
        name="SectionCorp",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=13,
        textColor=colors.HexColor("#1F4E78"),
        spaceBefore=8,
        spaceAfter=6,
    ))
    styles.add(ParagraphStyle(
        name="BodyCorp",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#222222"),
        spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="CellCorp",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=10,
        textColor=colors.HexColor("#222222"),
    ))
    styles.add(ParagraphStyle(
        name="CellHead",
        parent=styles["BodyText"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=10,
        textColor=colors.white,
    ))

    story = []

    story.append(Spacer(1, 0.2 * cm))
    story.append(Paragraph("Reporte Ejecutivo", styles["TitleCorp"]))
    story.append(Paragraph(record.get("Titular", ""), styles["BodyCorp"]))
    story.append(Spacer(1, 0.2 * cm))

    story.append(Paragraph("Resumen", styles["SectionCorp"]))
    story.append(Paragraph(record.get("Resumen", "") or " ", styles["BodyCorp"]))

    story.append(Spacer(1, 0.2 * cm))
    story.append(Paragraph("Ficha de extracción", styles["SectionCorp"]))

    rows = []
    for k, v in record.items():
        if k == "Resumen":
            continue
        rows.append([
            Paragraph(f"<b>{k}</b>", styles["CellCorp"]),
            Paragraph(str(v) if v not in [None, ""] else "&nbsp;", styles["CellCorp"])
        ])

    table_data = [[Paragraph("Campo", styles["CellHead"]), Paragraph("Valor", styles["CellHead"])]]
    table_data.extend(rows)

    table = Table(table_data, colWidths=[5.0 * cm, 11.3 * cm], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1F4E78")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#B9C7D6")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F5F8FB")]),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))

    story.append(table)
    doc.build(story, onFirstPage=_header_footer, onLaterPages=_header_footer)