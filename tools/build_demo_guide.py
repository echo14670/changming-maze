# -*- coding: utf-8 -*-
"""生成《2 分钟演示录屏说明》DOCX（随后转 PDF）。"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT = os.path.join(os.path.expanduser('~'), 'Downloads', '长明-演示录屏说明.docx')
INK = RGBColor(0x1E, 0x2B, 0x2E)
MUTED = RGBColor(0x5A, 0x6B, 0x6D)
EMBER = RGBColor(0xB5, 0x5E, 0x18)
TEAL = RGBColor(0x1F, 0x6F, 0x6B)

doc = Document()
section = doc.sections[0]
section.page_width = Cm(21.0)
section.page_height = Cm(29.7)
section.top_margin = Cm(2.0)
section.bottom_margin = Cm(2.0)
section.left_margin = Cm(2.2)
section.right_margin = Cm(2.2)

normal = doc.styles['Normal']
normal.font.name = 'Microsoft YaHei'
normal.font.size = Pt(10.5)
normal.font.color.rgb = INK
normal._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
normal.paragraph_format.line_spacing = 1.3

for name, size, color in [('Heading 1', 16, EMBER), ('Heading 2', 12.5, TEAL)]:
    style = doc.styles[name]
    style.font.name = 'Microsoft YaHei'
    style.font.size = Pt(size)
    style.font.bold = True
    style.font.color.rgb = color
    style._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    style.paragraph_format.space_before = Pt(10)
    style.paragraph_format.space_after = Pt(5)


def para(text_value, size=10.5, color=INK, bold=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(5)
    run = p.add_run(text_value)
    run.font.name = 'Microsoft YaHei'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color


def bullet(text_value, size=10):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run(text_value)
    run.font.name = 'Microsoft YaHei'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    run.font.size = Pt(size)
    run.font.color.rgb = INK


def set_cell(cell, value, bold=False, color=INK, size=8.8):
    cell.text = ''
    p = cell.paragraphs[0]
    run = p.add_run(str(value))
    run.font.name = 'Microsoft YaHei'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color


def table(headers, rows, widths=None, size=8.8):
    table_obj = doc.add_table(rows=1, cols=len(headers))
    table_obj.style = 'Table Grid'
    table_obj.alignment = WD_TABLE_ALIGNMENT.CENTER
    for index, header in enumerate(headers):
        set_cell(table_obj.rows[0].cells[index], header, bold=True, color=EMBER, size=size)
    for row in rows:
        cells = table_obj.add_row().cells
        for index, value in enumerate(row):
            set_cell(cells[index], value, size=size)
    if widths:
        for row in table_obj.rows:
            for index, width in enumerate(widths):
                row.cells[index].width = Cm(width)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)


# 封面
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(90)
run = p.add_run('长明：雾海迷宫')
run.font.name = 'Microsoft YaHei'
run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
run.font.size = Pt(26)
run.font.bold = True
run.font.color.rgb = INK
para('2 分钟演示录屏说明', size=15, color=TEAL, align=WD_ALIGN_PARAGRAPH.LEFT)
para('v1.0.1 答辩定稿 · 2026.12', size=10, color=MUTED, align=WD_ALIGN_PARAGRAPH.LEFT)
para('')
para('这份说明只做一件事：用最少的重录次数，录出一段 2 分钟内、能完整展示玩法闭环与画面效果的演示视频。'
     '按下面的准备、脚本和时间轴执行即可。')

doc.add_page_break()
doc.add_heading('1. 录制规格', level=1)
table(['项', '建议值'], [
    ['分辨率 / 帧率', '1920×1080 / 60fps（或 2560×1440 / 60fps）'],
    ['编码', 'H.264（NVENC 或 x264），10–16 Mbps'],
    ['时长', '2:00–2:20（答辩演示版可另录 5 分钟完整版）'],
    ['画面', '只录 Chrome 游戏窗口，不录桌面与通知'],
    ['声音', '麦克风口播为主；游戏环境音保留但压低'],
    ['文件命名', '102401227-林子涵-长明演示-v1.0.1.mp4'],
], [4.2, 12.3])

doc.add_heading('2. 录制前 10 分钟准备', level=1)
bullet('更新代码并构建：git pull → npm ci → npm run build。')
bullet('启动本地服务：npx serve . 或项目自带静态服务器；用 http://127.0.0.1:8188/ 打开，避免 file:// 的浏览器差异。')
bullet('用独显启动 Chrome：--force_high_performance_gpu；关闭无关标签、Edge、下载、微信等占显存的程序。')
bullet('浏览器全屏（F11），隐藏书签栏；系统开启“勿扰模式”，关闭通知与弹窗。')
bullet('声音：先点一次开始让 AudioContext 解锁；耳机试听环境音与脚步声，确认不是静音。')
bullet('画质：默认高画质；若录屏掉帧，按 L 切到中/低画质，录屏优先保证流畅。')
bullet('OBS：新建“窗口采集”选 Chrome，基准/输出 1920×1080、60fps；麦克风 -12dB 左右，桌面音 -25dB 左右。')
bullet('先录 10 秒测试，回放确认：画面不糊、声音不爆、没有黑边。')

doc.add_heading('3. 两分钟脚本（按时间轴执行）', level=1)
table(['时间', '画面 / 操作', '口播要点'], [
    ['0:00–0:12', '标题界面，鼠标停在「提灯入阵」', '“长明：雾海迷宫，第一人称 3D 迷宫，收集三枚火种点亮灯塔。”'],
    ['0:12–0:30', '点击开始，WASD 前进，环视外庭', '“四个区域，靠材质、灯光和地标辨向；左下角小地图记录走过的路。”'],
    ['0:30–0:50', '去水院/烬厅，展示青苔浅池与赤砖巨灯', '“这张水面是 Gerstner 波 + 屏幕空间反射；墙面是程序化法线贴图。”'],
    ['0:50–1:10', '靠近火种，E 拾取，展示 HUD 计数与提示', '“距离+视线双判定；拾取有动画与音效，计数 1/3。”'],
    ['1:10–1:35', '依次拾取剩下两枚（可用小地图找路）', '“三枚集齐后，HUD 提示回中央灯塔大门。”'],
    ['1:35–1:50', '回到大门，E 开门；火种升空、光柱亮起', '“火种送入主灯，光束穿透雾海。”'],
    ['1:50–2:12', '结局镜头（不要按 Esc），字幕出现', '“13 秒镜头绕塔上升、拉远到外海；字幕与画面同步。”'],
    ['2:12–2:20', '完成屏：名单 / 本轮数据 / 重新开始', '“最后是制作名单，可重新开始。演示结束。”'],
], [2.3, 7.2, 6.8], size=8.3)
para('提示：如果现场时间更紧，可把 0:30–0:50 的四区展示压到 10 秒，保证 1:35 前集齐火种。'
     '结局镜头不要按 Esc；Esc 只作为现场卡顿时的兜底。', size=9, color=MUTED)

doc.add_heading('4. 录制操作步骤', level=1)
bullet('在 OBS 点“开始录制”，先静置 2 秒再操作，方便后期剪掉开头。')
bullet('严格按第 3 节时间轴走；说错一句不要停，继续走完，后期剪掉重录那一段即可。')
bullet('结尾停在完成屏 3 秒再停止录制，避免画面突然切黑。')
bullet('回放检查：标题、三枚拾取、开门、结局、名单是否都在；声音是否全程有；有没有通知弹窗。')
bullet('剪辑：剪掉开头/结尾多余帧，必要时加 1 秒淡入；导出 H.264 MP4，文件名按第 1 节。')

doc.add_heading('5. 常见问题', level=1)
table(['问题', '处理'], [
    ['录出来掉帧/卡顿', '按 L 切低画质；关闭其它占显卡程序；OBS 用 NVENC；录制 1080p 而非 4K'],
    ['没有游戏声音', '先点击一次页面解锁音频；检查 OBS 桌面音频与系统音量；按 M 确认未静音'],
    ['麦克风爆音', 'OBS 麦克风增益降到 -12dB 左右，离麦 15–20cm'],
    ['录到了桌面/通知', 'OBS 用“窗口采集”只抓 Chrome；开启系统勿扰模式'],
    ['结局没播或想单独重录', '刷新后访问 ?preview=ending&quality=high 直接预览结局'],
    ['想补拍某一段', '单独录该段（如拾取、结局），后期拼接；保证同一画质档与窗口大小'],
], [5.0, 11.5])

para('录完后把 mp4 与答辩 PPT、源码包一起按课程中心要求提交；若压缩包过大，可用邮件或网盘链接。', size=9.5, color=MUTED)

doc.save(OUTPUT)
print('saved', OUTPUT)