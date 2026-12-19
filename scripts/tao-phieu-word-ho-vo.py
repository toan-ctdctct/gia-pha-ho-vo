from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

out_path = Path("/home/antigravity/gia-pha-ho-vo/docs/Phieu-Khai-Gia-Pha-Ho-Gia-Dinh-Ho-Vo.docx")

doc = Document()

# Khổ giấy A4, lề rộng rãi dễ viết tay
for sec in doc.sections:
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(1.4)
    sec.bottom_margin = Cm(1.4)
    sec.left_margin = Cm(1.7)
    sec.right_margin = Cm(1.7)

normal = doc.styles["Normal"]
normal.font.name = "Times New Roman"
normal.font.size = Pt(11.5)
normal.font.color.rgb = RGBColor(0x1C, 0x19, 0x17)

RED_DARK = RGBColor(0x8B, 0x1A, 0x1A)
MUTED = RGBColor(0x57, 0x53, 0x4E)


def set_cell_shading(cell, fill_hex: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, color="A8A29E", sz="6"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f"</w:tblBorders>"
    )
    tblPr.append(borders)


def set_row_height(row, height_cm: float):
    trPr = row._tr.get_or_add_trPr()
    trHeight = OxmlElement("w:trHeight")
    trHeight.set(qn("w:val"), str(int(height_cm * 567)))
    trHeight.set(qn("w:hRule"), "atLeast")
    trPr.append(trHeight)


def add_section_heading(title: str):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(7)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.keep_with_next = True
    run = p.add_run(title)
    run.bold = True
    run.font.size = Pt(12)
    run.font.color.rgb = RED_DARK
    return p


# Tiêu đề chính
p_top = doc.add_paragraph()
p_top.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_top.paragraph_format.space_after = Pt(2)
r0 = p_top.add_run("GIA PHẢ DÒNG TỘC HỌ VÕ")
r0.bold = True
r0.font.size = Pt(13)
r0.font.color.rgb = RED_DARK

p_title = doc.add_paragraph()
p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_title.paragraph_format.space_after = Pt(3)
r1 = p_title.add_run("PHIẾU KHAI THÔNG TIN HỘ GIA ĐÌNH")
r1.bold = True
r1.font.size = Pt(16)
r1.font.color.rgb = RED_DARK

p_sub = doc.add_paragraph()
p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
p_sub.paragraph_format.space_after = Pt(6)
r2 = p_sub.add_run(
    "(Mỗi hộ gia đình điền 01 phiếu rõ ràng — Điền xong chụp ảnh phiếu + gửi kèm ảnh chân dung "
    "sang Zalo cho Võ Song Toàn — con ông Võ Văn Hoàn, số Zalo: 0983570785)"
)
r2.italic = True
r2.font.size = Pt(10.5)
r2.font.color.rgb = MUTED

# 1. Kết nối dòng họ (Bố đẻ & Mẹ đẻ kèm ngày tháng năm sinh/mất)
add_section_heading("I. KẾT NỐI VỚI DÒNG HỌ (ĐỂ GHÉP ĐÚNG NHÁNH PHẢ ĐỒ)")
t1 = doc.add_table(rows=4, cols=4)
t1.alignment = WD_TABLE_ALIGNMENT.CENTER
set_table_borders(t1)
widths1 = [Cm(3.8), Cm(5.0), Cm(3.8), Cm(5.0)]
labels1 = [
    ("Họ tên Bố đẻ chủ hộ:", "", "Ngày tháng năm sinh (Bố):", ""),
    ("Ngày tháng năm mất (Bố):", "", "Ảnh Bố đẻ (gửi kèm Zalo):", "☐ Có gửi kèm   ☐ Chưa có"),
    ("Họ tên Mẹ đẻ chủ hộ:", "", "Ngày tháng năm sinh (Mẹ):", ""),
    ("Ngày tháng năm mất (Mẹ):", "", "Đời thứ / Chi (nếu nhớ):", ""),
]
for r_idx, vals in enumerate(labels1):
    row = t1.rows[r_idx]
    set_row_height(row, 0.8)
    for c_idx, val in enumerate(vals):
        cell = row.cells[c_idx]
        cell.width = widths1[c_idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_margins(cell)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(val)
        if c_idx % 2 == 0:
            run.bold = True
            run.font.size = Pt(10.5)
            set_cell_shading(cell, "FDF3DC")
        else:
            run.font.size = Pt(10.5)

# 2. Thông tin Chủ hộ (bỏ Biệt danh)
add_section_heading("II. THÔNG TIN CHỦ HỘ (NGƯỜI HỌ VÕ)")
t2 = doc.add_table(rows=5, cols=4)
t2.alignment = WD_TABLE_ALIGNMENT.CENTER
set_table_borders(t2)
labels2 = [
    ("Họ và tên (*):", "", "Ngày tháng năm sinh:", ""),
    ("Giới tính:", "☐ Nam     ☐ Nữ", "Tình trạng:", "☐ Còn sống   ☐ Đã mất"),
    ("Ngày tháng năm mất:", "", "Ngày giỗ Âm lịch:", "Ngày ..... / tháng ..... ÂL"),
    ("Nghề nghiệp / Học vị:", "", "SĐT / Zalo liên hệ:", ""),
    ("Địa chỉ / Nơi an táng:", "", "Ảnh Chủ hộ (gửi kèm):", "☐ Có gửi kèm   ☐ Chưa có"),
]
for r_idx, vals in enumerate(labels2):
    row = t2.rows[r_idx]
    set_row_height(row, 0.8)
    for c_idx, val in enumerate(vals):
        cell = row.cells[c_idx]
        cell.width = widths1[c_idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_margins(cell)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(val)
        if c_idx % 2 == 0:
            run.bold = True
            run.font.size = Pt(10.5)
            set_cell_shading(cell, "FDF3DC")
        else:
            run.font.size = Pt(10.5)

# 3. Thông tin Vợ / Chồng
add_section_heading("III. THÔNG TIN VỢ / CHỒNG (Nếu có nhiều vợ, ghi lần lượt vợ cả, vợ hai...)")
t3 = doc.add_table(rows=3, cols=5)
t3.alignment = WD_TABLE_ALIGNMENT.CENTER
set_table_borders(t3)
widths3 = [Cm(1.2), Cm(5.4), Cm(2.7), Cm(3.7), Cm(4.6)]
headers3 = [
    "Thứ",
    "Họ và tên Vợ / Chồng",
    "Ngày tháng\nnăm sinh",
    "Còn sống / Đã mất\n& Ngày giỗ Âm",
    "Quê quán / Nơi an táng\n& Ảnh gửi kèm",
]
set_row_height(t3.rows[0], 0.85)
for i, h in enumerate(headers3):
    cell = t3.rows[0].cells[i]
    cell.width = widths3[i]
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    set_cell_shading(cell, "F5E6C8")
    set_cell_margins(cell, 65, 65, 75, 75)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(h)
    r.bold = True
    r.font.size = Pt(10)

for r_idx in range(1, 3):
    row = t3.rows[r_idx]
    set_row_height(row, 0.92)
    for c_idx in range(5):
        cell = row.cells[c_idx]
        cell.width = widths3[c_idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_margins(cell, 65, 65, 75, 75)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        if c_idx == 0:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.add_run(str(r_idx))

# 4. Danh sách các con & Con dâu / Con rể
add_section_heading("IV. DANH SÁCH CÁC CON & CON DÂU / CON RỂ (Ghi từ con lớn đến con bé)")
t4 = doc.add_table(rows=7, cols=6)
t4.alignment = WD_TABLE_ALIGNMENT.CENTER
set_table_borders(t4)
widths4 = [Cm(1.1), Cm(4.6), Cm(1.4), Cm(2.3), Cm(3.2), Cm(5.0)]
headers4 = [
    "Con\nthứ",
    "Họ và tên con",
    "Nam /\nNữ",
    "Ngày tháng\nnăm sinh",
    "Còn sống / Đã mất\n(Ngày giỗ Âm)",
    "Con dâu / Con rể (Họ tên, năm sinh,\nquê quán, giỗ Âm nếu mất) & Ghi chú",
]
set_row_height(t4.rows[0], 0.9)
for i, h in enumerate(headers4):
    cell = t4.rows[0].cells[i]
    cell.width = widths4[i]
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    set_cell_shading(cell, "F5E6C8")
    set_cell_margins(cell, 65, 65, 65, 65)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(h)
    r.bold = True
    r.font.size = Pt(10)

for r_idx in range(1, 7):
    row = t4.rows[r_idx]
    set_row_height(row, 0.85)
    for c_idx in range(6):
        cell = row.cells[c_idx]
        cell.width = widths4[c_idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_margins(cell, 65, 65, 65, 65)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        if c_idx == 0:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.add_run(str(r_idx))

# 5. Ghi chú & Người cung cấp
add_section_heading("V. GHI CHÚ THÊM (Mộ phần, con nối theo mẹ, thông tin các cháu...)")
p_note = doc.add_paragraph()
p_note.paragraph_format.space_after = Pt(3)
p_note.add_run("..........................................................................................................................................................................\n")
p_note.add_run("..........................................................................................................................................................................")

p_sign = doc.add_paragraph()
p_sign.alignment = WD_ALIGN_PARAGRAPH.RIGHT
p_sign.paragraph_format.space_before = Pt(4)
p_sign.paragraph_format.space_after = Pt(0)
rs1 = p_sign.add_run("Ngày ....... tháng ....... năm 202....\n")
rs1.italic = True
rs1.font.size = Pt(10.5)
rs2 = p_sign.add_run("Người cung cấp thông tin\n")
rs2.bold = True
rs2.font.size = Pt(11)
rs3 = p_sign.add_run("(Ký, ghi rõ họ tên & SĐT — gửi lại cho Võ Song Toàn, Zalo: 0983570785)")
rs3.italic = True
rs3.font.size = Pt(10)
rs3.font.color.rgb = MUTED

out_path.parent.mkdir(parents=True, exist_ok=True)
doc.save(out_path)
print(f"Đã tạo thành công: {out_path}")
