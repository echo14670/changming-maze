import sys
from docx import Document

paths = {
    'template3': r'C:\Users\lin20\Documents\ChatGPT\计算机图形学实践作业\实验四\组长学号姓名-图形学综合作业周报模版-第3周.docx',
    'week2': r'C:\Users\lin20\Downloads\102401227 林子涵-图形学综合作业周报模版-第2周.docx',
}
for name, path in paths.items():
    print('=' * 30, name, path)
    doc = Document(path)
    print('paragraphs')
    for index, paragraph in enumerate(doc.paragraphs):
        if paragraph.text.strip():
            print(index, repr(paragraph.text[:120]))
    print('tables', len(doc.tables))
    for ti, table in enumerate(doc.tables):
        print('table', ti, 'rows', len(table.rows), 'cols', len(table.columns))
        for ri, row in enumerate(table.rows):
            cells = []
            for cell in row.cells:
                text = ' / '.join(p.text for p in cell.paragraphs if p.text.strip())
                cells.append(text[:60])
            print(ri, cells)