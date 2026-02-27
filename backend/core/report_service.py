import os
import csv
from datetime import datetime
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import Table
from reportlab.platypus import TableStyle
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.platypus import SimpleDocTemplate
from reportlab.platypus import Paragraph
from reportlab.lib.styles import getSampleStyleSheet

REPORT_DIR = "reports"
os.makedirs(REPORT_DIR, exist_ok=True)


def generate_reports(doc: dict):
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    base_name = f"report_{timestamp}"

    csv_path = os.path.join(REPORT_DIR, f"{base_name}.csv")
    pdf_path = os.path.join(REPORT_DIR, f"{base_name}.pdf")

    analysis = doc["analysis"]

    # ---------- CSV ----------
    with open(csv_path, mode="w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["Field", "Value"])
        for key, value in doc.items():
            if key != "analysis":
                writer.writerow([key, value])
        for key, value in analysis.items():
            writer.writerow([f"analysis.{key}", value])

    # ---------- PDF ----------
    pdf = SimpleDocTemplate(pdf_path)
    elements = []
    styles = getSampleStyleSheet()

    elements.append(Paragraph("Water Quality Analysis Report", styles["Title"]))
    elements.append(Spacer(1, 0.3 * inch))

    table_data = []
    for key, value in doc.items():
        if key != "analysis":
            table_data.append([key, str(value)])

    for key, value in analysis.items():
        table_data.append([f"analysis.{key}", str(value)])

    table = Table(table_data, colWidths=[200, 250])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
    ]))

    elements.append(table)
    pdf.build(elements)

    return csv_path, pdf_path