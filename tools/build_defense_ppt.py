# -*- coding: utf-8 -*-
"""生成 v1.0.1 答辩 PPT（15 页，10–15 分钟）。"""
import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT = os.path.join(ROOT, 'docs', '答辩PPT-v1.0.1.pptx')

BG = RGBColor(0x07, 0x13, 0x1A)
CARD = RGBColor(0x0C, 0x1E, 0x26)
INK = RGBColor(0xF1, 0xE9, 0xD8)
MUTED = RGBColor(0x9A, 0xAF, 0xB0)
EMBER = RGBColor(0xFF, 0xB4, 0x5C)
TEAL = RGBColor(0x7B, 0xD4, 0xC5)
FONT = 'Microsoft YaHei'

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def slide_new():
    slide = prs.slides.add_slide(BLANK)
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = BG
    return slide


def text(slide, left, top, width, height, content, size=17, color=INK, bold=False,
         align=PP_ALIGN.LEFT, spacing=1.25, font=FONT):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    frame = box.text_frame
    frame.word_wrap = True
    frame.vertical_anchor = MSO_ANCHOR.TOP
    paragraph = frame.paragraphs[0]
    paragraph.alignment = align
    paragraph.line_spacing = spacing
    run = paragraph.add_run()
    run.text = content
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return box


def bullets(slide, left, top, width, height, items, size=15, color=INK, spacing=1.35):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    frame = box.text_frame
    frame.word_wrap = True
    for index, item in enumerate(items):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.line_spacing = spacing
        paragraph.space_after = Pt(6)
        run = paragraph.add_run()
        run.text = '· ' + item
        run.font.name = FONT
        run.font.size = Pt(size)
        run.font.color.rgb = color
    return box


def kicker(slide, text_value, top=0.45):
    text(slide, 0.85, top, 11.8, 0.35, text_value, size=11, color=EMBER)


def title(slide, value, size=30):
    text(slide, 0.85, 0.78, 11.8, 0.7, value, size=size, bold=True)
    line = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.85), Inches(1.52), Inches(1.5), Pt(2.4))
    line.fill.solid()
    line.fill.fore_color.rgb = EMBER
    line.line.fill.background()


def footer(slide, note, page):
    text(slide, 0.85, 7.02, 10.5, 0.28, note, size=9, color=RGBColor(0x5E, 0x73, 0x75))
    text(slide, 12.0, 7.02, 0.6, 0.28, f'{page:02d}', size=9, color=EMBER, align=PP_ALIGN.RIGHT)


def card(slide, left, top, width, height, accent=EMBER):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = CARD
    shape.line.color.rgb = RGBColor(0x25, 0x3B, 0x42)
    shape.line.width = Pt(0.75)
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(left), Inches(top), Pt(2.6), Inches(height))
    bar.fill.solid()
    bar.fill.fore_color.rgb = accent
    bar.line.fill.background()
    return shape


def set_table(table, rows, column_widths=None, header=True, size=11):
    for row_index, row in enumerate(rows):
        for column_index, value in enumerate(row):
            cell = table.cell(row_index, column_index)
            cell.text = str(value)
            cell.margin_left = Inches(0.06)
            cell.margin_right = Inches(0.06)
            cell.margin_top = Inches(0.03)
            cell.margin_bottom = Inches(0.03)
            paragraph = cell.text_frame.paragraphs[0]
            paragraph.alignment = PP_ALIGN.LEFT if column_index == 0 else PP_ALIGN.CENTER
            run = paragraph.runs[0]
            run.font.name = FONT
            run.font.size = Pt(size)
            run.font.bold = header and row_index == 0
            run.font.color.rgb = EMBER if header and row_index == 0 else INK
            cell.fill.solid()
            cell.fill.fore_color.rgb = RGBColor(0x0F, 0x25, 0x2D) if row_index % 2 == 0 else CARD
    if column_widths:
        for index, width in enumerate(column_widths):
            table.columns[index].width = Inches(width)


def notes(slide, value):
    slide.notes_slide.notes_text_frame.text = value


# 1 封面
slide = slide_new()
text(slide, 0.9, 1.35, 11.6, 0.4, '计算机图形学综合实验四 · 课程答辩', size=14, color=EMBER)
text(slide, 0.9, 1.75, 11.6, 1.15, '长明', size=68, bold=True)
text(slide, 0.9, 3.38, 11.6, 0.55, '雾海迷宫 · THE LONG LIGHT', size=21, color=TEAL)
text(slide, 0.9, 4.18, 11.6, 1.0,
     'WebGL2 / three.js 第一人称 3D 迷宫\n三光源 · 屏幕空间体积光 · 水面反射 · 结局镜头',
     size=17)
text(slide, 0.9, 5.55, 11.6, 0.5, '林子涵（组长） · 王圣杰 · 黄勇杰 · 张洋 · 吴嘉晔', size=14, color=MUTED)
text(slide, 0.9, 6.05, 11.6, 0.4, 'v1.0.1 答辩定稿 · 2026.12.05', size=12, color=MUTED)
text(slide, 0.9, 6.65, 11.6, 0.35, '演示：http://127.0.0.1:8188/   ·   代码：github.com/echo14670/changming-maze', size=10, color=RGBColor(0x5E, 0x73, 0x75))
notes(slide, '开场 30 秒：风暴夜灯塔熄灭，玩家提灯进入环塔石阵，找回三枚火种、点亮长明。'
             '这是一个把课上的图形学知识串成完整可玩作品的课程项目。')

# 2 背景与目标
slide = slide_new()
kicker(slide, '01 / BACKGROUND')
title(slide, '选题背景：把图形学知识做成一个完整作品')
card(slide, 0.85, 1.85, 5.9, 4.55)
text(slide, 1.25, 2.1, 5.1, 0.4, '为什么选「游戏」', size=16, bold=True, color=EMBER)
bullets(slide, 1.25, 2.6, 5.2, 3.5, [
    '课程知识点多但分散：光照、阴影、纹理、水面、后期、性能',
    '一个第一人称场景能把它们全部串起来，且效果可被直接看见',
    '玩法克制，重点放在“画面为什么好看、性能为什么守得住”',
    '三周迭代：从能跑到可完整演示，再到可答辩交付',
], size=14)
card(slide, 7.05, 1.85, 5.4, 4.55, accent=TEAL)
text(slide, 7.45, 2.1, 4.6, 0.4, '项目目标', size=16, bold=True, color=TEAL)
bullets(slide, 7.45, 2.6, 4.7, 3.5, [
    '第一人称探索 15×15 环塔石阵，四区域可辨向',
    '收集 3 枚火种 → 灯塔大门 → 13 秒结局镜头',
    '7 项特性可单独开关，高/中/低三档画质',
    '真 GPU 1920×1080 可演示，离线双击可运行',
], size=14)
footer(slide, 'CHANGMING / V1.0.1', 2)
notes(slide, '本页说明选题动机：不是为了做复杂玩法，而是找一个能把图形学能力全部展示出来的载体。')

# 3 分工
slide = slide_new()
kicker(slide, '02 / TEAM')
title(slide, '团队分工：一人一模块，接口先行')
members = [
    ('林子涵', '技术负责人 / 集成', '架构与构建链、渲染循环、输入、\n结局镜头、性能终测、v1.0.1 发布', True),
    ('王圣杰', '迷宫 / 世界', 'DFS 迷宫、碰撞、灯塔与海岛、\n四区材质地标、静态合批', False),
    ('黄勇杰', '渲染 / 特效', '三光源、阴影、体积光、水面、\n雨、Bloom/ACES、画质档', False),
    ('张洋', '玩法 / UI', '交互与火种、小地图、HUD、\n标题/结局表现层、演示脚本', False),
    ('吴嘉晔', '材质 / 音频 / 文档', '程序化纹理与法线、WebAudio、\n测试、周报与文档', False),
]
for index, (name, role, detail, star) in enumerate(members):
    column = index % 2
    row = index // 2
    left = 0.85 + column * 6.1
    top = 1.82 + row * 1.58
    card(slide, left, top, 5.7, 1.38, accent=EMBER if star else TEAL)
    text(slide, left + 0.28, top + 0.14, 1.6, 0.4, name, size=16, bold=True, color=EMBER if star else INK)
    text(slide, left + 1.75, top + 0.14, 3.7, 0.4, role, size=11.5, color=TEAL)
    text(slide, left + 0.28, top + 0.56, 5.1, 0.72, detail, size=10, color=MUTED, spacing=1.1)
    if star:
        text(slide, left + 4.9, top - 0.1, 0.7, 0.3, '★', size=13, color=EMBER, align=PP_ALIGN.RIGHT)
text(slide, 0.85, 6.62, 11.7, 0.35, '★ 为本人在本项目中的主要交付：架构 / 集成 / 结局 / 性能 / 发布', size=10, color=MUTED)
footer(slide, '5 MEMBERS · 3 WEEKS', 3)
notes(slide, '介绍 5 人分工。重点强调我负责的“合得进来、跑得起来、演得出去”：'
             '结局镜头、跨模块集成、性能终测和 v1.0.1 发布。')

# 4 玩法脚本
slide = slide_new()
kicker(slide, '03 / DESIGN')
title(slide, '设计方案：一条可复现的 10 分钟演示脚本')
steps = [
    ('冷启动', '标题界面\n提灯入阵'),
    ('探索', '四区域辨向\n小地图记录'),
    ('收集', '3 枚火种\nE 拾取'),
    ('开门', '返回灯塔\nE 送入主灯'),
    ('结局', '13 秒镜头\n字幕 + 名单'),
]
for index, (name, detail) in enumerate(steps):
    left = 0.85 + index * 2.45
    card(slide, left, 1.95, 2.2, 1.65, accent=EMBER if index == 4 else TEAL)
    text(slide, left + 0.2, 2.1, 1.8, 0.35, name, size=15, bold=True, color=EMBER if index == 4 else INK)
    text(slide, left + 0.2, 2.55, 1.8, 0.9, detail, size=10.5, color=MUTED, spacing=1.1)
    if index < 4:
        text(slide, left + 2.2, 2.55, 0.3, 0.3, '→', size=18, color=EMBER)
bullets(slide, 0.85, 3.95, 6.0, 2.6, [
    '状态机：title → playing → ending → ended，只有 playing 接受移动/交互',
    '操作：WASD / 鼠标 / Shift / E / R / L / M / Esc',
    '所有模块只改自己的状态，跨模块走事件总线与接口文档',
], size=13.5)
card(slide, 7.15, 3.9, 5.3, 2.65, accent=TEAL)
text(slide, 7.45, 4.1, 4.8, 0.4, '答辩现场演示顺序', size=14, bold=True, color=TEAL)
bullets(slide, 7.45, 4.55, 4.7, 1.9, [
    '标题 → 水院/烬厅 → 拾取 3 枚火种',
    '回灯塔开门 → 结局镜头（Esc 可跳过）',
    '结束后展示名单页与重新开始',
    '按 L 现场切画质，按 M 静音',
], size=12)
footer(slide, 'DEMO FIRST, THEN CODE', 4)
notes(slide, '先用 1 分钟讲清流程，答辩演示按这条脚本走，避免现场迷路。')

# 5 架构
slide = slide_new()
kicker(slide, '04 / ARCHITECTURE')
title(slide, '技术架构：模块边界与启动顺序')
modules = [
    ('engine', '渲染器 / 主循环\n输入 / 相机 / 诊断\n状态与事件总线'),
    ('maze', '15×15 DFS 生成\n墙体几何与碰撞'),
    ('world', '四区 / 灯塔 / 海岛\n外海 / 材质 / 合批'),
    ('render', '光照 / 阴影 / 体积光\n水面 / 雨 / 后期'),
    ('game', '交互 / 火种 / 大门\n重生 / 结局镜头'),
    ('ui / audio', 'HUD / 小地图 / 标题\n结局屏 / 程序化音频'),
]
for index, (name, detail) in enumerate(modules):
    column = index % 3
    row = index // 3
    left = 0.85 + column * 3.95
    top = 1.9 + row * 1.75
    card(slide, left, top, 3.6, 1.5, accent=TEAL if row == 0 else EMBER)
    text(slide, left + 0.22, top + 0.16, 3.2, 0.35, name, size=14, bold=True)
    text(slide, left + 0.22, top + 0.58, 3.2, 0.8, detail, size=9.5, color=MUTED, spacing=1.1)
text(slide, 0.85, 5.45, 6.0, 1.2,
     '启动顺序：Renderer → Maze → World → Player/Camera → Interaction → Ending → UI\n'
     '构建：three.js r187 + esbuild IIFE → dist/bundle.js',
     size=12, color=INK, spacing=1.3)
card(slide, 7.1, 5.4, 5.35, 1.35, accent=TEAL)
text(slide, 7.4, 5.55, 4.8, 0.35, '跨模块契约', size=12, color=TEAL, bold=True)
text(slide, 7.4, 5.95, 4.8, 0.65, 'docs/接口文档.md：先改文档再改代码；PR 必须附测试结果', size=10.5, color=MUTED)
footer(slide, 'ENGINE / MAZE / WORLD / RENDER / GAME / UI / AUDIO', 5)
notes(slide, '重点讲我负责的集成层：启动顺序固定、事件总线解耦、接口文档先行，保证 5 个人并行不冲突。')

# 6 世界生成
slide = slide_new()
kicker(slide, '05 / WORLD GENERATION')
title(slide, '迷宫与世界：15×15 DFS、四区域、静态合批')
bullets(slide, 0.85, 1.85, 6.0, 3.9, [
    'DFS 回溯生成 15×15 网格，随机打乱四方向，保证全连通',
    '中庭 3×3 挖空 + 四条仪式通道，形成灯塔前的视觉轴线',
    'loopRate 0.12 额外打通少量墙，减少“死胡同感”',
    '碰撞：墙体 AABB + 灯塔/火盆圆形碰撞体，圆形玩家半径 0.35m',
    '四区域：外庭 / 水院 / 烬厅 / 中庭，靠材质、灯光、地标辨向',
], size=13.5)
card(slide, 7.1, 1.85, 5.3, 2.35, accent=TEAL)
text(slide, 7.42, 2.02, 4.7, 0.35, '合批账本（第二周 → 第三周）', size=12, color=TEAL, bold=True)
rows = [
    ('指标', '第二周', '第三周'),
    ('世界网格节点', '53', '37'),
    ('迷宫绘制对象', '22', '13'),
    ('稳定帧 draw calls（高/低）', '125 / 72', '113 / 59'),
]
table = slide.shapes.add_table(4, 3, Inches(7.3), Inches(2.42), Inches(4.9), Inches(1.35)).table
set_table(table, rows, [2.4, 1.1, 1.1], size=10)
text(slide, 7.3, 4.35, 4.9, 1.1, '灯塔、火盆、墙帽、地面、标牌尽量实例化 / 合并材质批次；\n区域补光只影响着色，不新增 draw call 批次。', size=10.5, color=MUTED)
footer(slide, 'B · src/world/, src/maze/', 6)
notes(slide, '这页讲世界如何生成、如何碰撞、如何把 draw call 压下来；数字来自 measure:world 与交付文档。')

# 7 渲染管线
slide = slide_new()
kicker(slide, '06 / RENDER PIPELINE')
title(slide, '渲染管线：三光源 + 后处理 + 三档画质')
bullets(slide, 0.85, 1.85, 6.0, 4.2, [
    '月光 DirectionalLight（阴影）+ 玩家灯笼 SpotLight（动态阴影）+ 火盆点光',
    'PCF Soft 阴影贴图：高 2048 / 中 1536 / 低 1024',
    'PBR（MeshStandardMaterial）↔ Blinn-Phong 可切换',
    'EffectComposer：Render → 体积光 → Bloom → 暗角 → ACES 输出',
    '低画质关闭 Bloom、切 Blinn、体积光降为 4 步',
], size=13.5)
flow = [('RenderPass', '场景'), ('Volumetric', '体积光'), ('Bloom', '泛光'), ('Vignette', '暗角'), ('Output', 'ACES')]
for index, (name, detail) in enumerate(flow):
    top = 2.0 + index * 0.72
    card(slide, 7.2, top, 1.9, 0.55, accent=EMBER)
    text(slide, 7.32, top + 0.1, 1.7, 0.3, name, size=10.5, bold=True)
    text(slide, 9.25, top + 0.1, 1.3, 0.3, detail, size=10, color=MUTED)
    if index < len(flow) - 1:
        text(slide, 9.05, top + 0.12, 0.3, 0.3, '↓', size=11, color=EMBER)
footer(slide, 'C · src/render/pipeline.js + post-processing.js', 7)
notes(slide, '强调管线是“可开关、可降级”的：每一项特性都能单独验证，现场可以按 L 切档。')

# 8 体积光
slide = slide_new()
kicker(slide, '07 / VOLUMETRIC')
title(slide, '关键技术①：屏幕空间体积光（Raymarch）')
bullets(slide, 0.85, 1.85, 6.0, 4.4, [
    '用深度纹理重建每个像素的世界坐标，得到从相机到场景的射线',
    '沿射线取样 10 步（高）/ 4 步（低），每步判断是否落在灯笼锥体内',
    '锥体半角约 20°，远处按距离与雾噪声衰减，天空方向额外衰减',
    '用场景深度裁剪射线终点：墙后的体积不会继续累加',
    '体积纹理合成前做水平+垂直模糊，消除低分辨率抖动噪点',
    '低画质仍走低步数 raymarch；几何光锥仅保留为强制回退',
], size=13)
text(slide, 7.2, 1.95, 4.9, 0.35, '为什么不用几何光锥？', size=12, color=EMBER, bold=True)
text(slide, 7.2, 2.4, 4.9, 1.1, '第一人称灯笼就在相机上，空心锥沿轴看会投成“甜甜圈”光圈；\n屏幕空间步进才能得到真正有遮挡的体积感。', size=10.5, color=MUTED)
card(slide, 7.2, 3.6, 5.0, 1.6, accent=TEAL)
text(slide, 7.45, 3.75, 4.5, 0.35, '性能保持率 98%', size=13, color=TEAL, bold=True)
text(slide, 7.45, 4.15, 4.5, 0.9, '几何回退 56.5 / 55.2 FPS → 屏幕空间 55.4 / 54.1 FPS\n（RTX 4060，1440×900）', size=9.5, color=MUTED)
footer(slide, 'C1 · src/render/volumetric.js', 8)
notes(slide, '用简单语言解释 raymarch：从相机往屏幕每个像素发射线，在线上一段段取样，'
             '只有落在灯笼锥体里的样本才加光，所以墙会挡住光。')

# 9 水面
slide = slide_new()
kicker(slide, '08 / WATER')
title(slide, '关键技术②：Gerstner 水面 + 屏幕空间反射 + 泡沫')
bullets(slide, 0.85, 1.85, 6.1, 4.3, [
    '4 组 Gerstner 波叠加（方向、波长、陡度不同），得到真实波峰与法线',
    '每帧捕获不含水面的半分辨率场景颜色与深度',
    '沿反射方向做 20 步屏幕空间射线检测，命中则读取场景颜色',
    '未命中回退夜空/月光解析反射，保证低画质可读',
    '岸边泡沫用不透明场景深度算水深，叠加 UV 边缘与径向遮罩',
    'rain 开启时水面增加低强度雨环，避免整片过曝',
], size=13)
card(slide, 7.2, 1.9, 5.0, 2.2, accent=TEAL)
text(slide, 7.45, 2.05, 4.5, 0.35, 'Gerstner 波参数（节选）', size=12, color=TEAL, bold=True)
text(slide, 7.45, 2.45, 4.5, 1.5,
     '方向 / 波长 / 陡度\n(1, 0.3) / 10.4m / 0.48\n(-0.36, 1) / 6.8m / 0.33\n(0.74, -0.67) / 4.1m / 0.20',
     size=9.5, color=MUTED, spacing=1.2)
text(slide, 7.2, 4.2, 5.1, 1.6,
     '现场演示：按 V 开水面、N 开雨（或 URL ?water=1&rain=1）。\n'
     '站到入口/岸边面向海面：白色岸边条带是泡沫、圆形涟漪是雨环、\n'
     '岩石与天空在水面的倒影是 SSR；关水面时恢复 B 模块外海。',
     size=9.5, color=MUTED, spacing=1.2)
footer(slide, 'C2 / C3 · src/render/water-surface.js + rain.js', 9)
notes(slide, '水面是“近似但不假”的组合：几何波决定形状，SSR 决定反射内容，深度决定岸边泡沫。'
             '现场务必演示：按 V 开水面、N 开雨，站在入口朝海面看泡沫、雨环与反射。')

# 10 材质与法线
slide = slide_new()
kicker(slide, '09 / MATERIALS')
title(slide, '材质与法线：100% 程序化，无外部贴图')
bullets(slide, 0.85, 1.85, 6.0, 3.9, [
    'Canvas 2D 生成石材 / 苔石 / 赤砖 / 大理石纹理，可复现、可调参',
    'makeNormalMap()：从亮度图求相邻像素梯度，生成切线空间法线',
    '四套墙体材质接入法线贴图，normalScale 0.65–1.05',
    '地面保留 bumpMap，墙体用 normalMap，兼顾效果与采样成本',
    '资产登记：所有纹理、音频均为代码实时生成',
], size=13)
card(slide, 7.2, 1.9, 5.0, 2.5, accent=TEAL)
text(slide, 7.45, 2.05, 4.5, 0.35, '法线贴图怎么做', size=12, color=TEAL, bold=True)
text(slide, 7.45, 2.45, 4.5, 1.8,
     '1. 读取纹理亮度作为高度\n2. 取左右/上下像素差 → dx, dy\n3. 归一化 (dx, dy, 1) → RGB\n4. 作为 normalMap 参与逐像素光照',
     size=10, color=MUTED, spacing=1.25)
footer(slide, 'E1 · src/world/materials.js', 10)
notes(slide, '解释法线贴图不是“画上去的”，而是从高度差算出来的；这样墙面在灯笼下才有细节。')

# 11 玩法与 UI
slide = slide_new()
kicker(slide, '10 / GAMEPLAY & UI')
title(slide, '玩法与 UI：让玩家知道“下一步做什么”')
bullets(slide, 0.85, 1.85, 6.0, 4.2, [
    '拾取判定：2m 内易聚焦，2–4.5m 需在较宽视线锥内，并做视线遮挡检测',
    'HUD：火种计数 / 区域名 / 交互提示 / 拾取动画；L 切画质、M 静音',
    '小地图：Canvas 2D 迷雾，记录走过格，入口/火种/大门图例',
    '检查点与重生：R 回安全点，卡墙/落水 0.45s 自动重生（墙钟计时）',
    '结局表现层：4 条字幕按镜头进度推进，结束显示名单与本轮数据',
], size=13)
card(slide, 7.2, 1.9, 5.0, 2.1, accent=TEAL)
text(slide, 7.45, 2.05, 4.5, 0.35, '为什么用“镜头进度”驱动字幕', size=11.5, color=TEAL, bold=True)
text(slide, 7.45, 2.45, 4.5, 1.4, '不读墙钟，按 ending.getProgress() 显示；\nEsc 跳过、回归脚本手动步进都能对齐。', size=10, color=MUTED)
text(slide, 7.2, 4.25, 5.0, 1.2, '自动检查：test:game 29 项，覆盖布局 1920/1440/700/390、\n迷雾、重生、音频、结局流程。', size=10, color=MUTED)
footer(slide, 'D · src/game/interaction.js, src/ui/', 11)
notes(slide, '这页讲体验细节：交互判定宽松、提示分档、小地图记路，保证第一次玩的人不会卡住。')

# 12 音频
slide = slide_new()
kicker(slide, '11 / AUDIO')
title(slide, '程序化音频：不用任何音频文件')
bullets(slide, 0.85, 1.85, 6.0, 4.0, [
    '海浪/风：白噪声 + 低通 + 0.1Hz LFO 起伏，常驻环境声',
    '雨声：带通噪声，绑定 rain 特性，平滑淡入淡出',
    '火盆：低频带通噪声 + 2.3Hz 微颤，按到最近火盆距离平方衰减',
    '脚步：95→48Hz 闷响 + 520Hz 带通噪声，按位移触发',
    '拾取 / 开门：振荡器瞬态包络；音量与静音写入 localStorage',
], size=13)
card(slide, 7.2, 1.9, 5.0, 2.4, accent=TEAL)
text(slide, 7.45, 2.05, 4.5, 0.35, 'WebAudio 节点链', size=11.5, color=TEAL, bold=True)
text(slide, 7.45, 2.45, 4.5, 1.7, '噪声/振荡器 → 滤波器 → 增益包络 → 总音量 → 扬声器\n静音/音量统一走 applyMix()，异常时静默降级。', size=10, color=MUTED)
footer(slide, 'E2 / E3 · src/audio/AudioManager.js + src/ui/hud.js', 12)
notes(slide, '强调“0 外部素材”：所有声音都是代码合成；同时做了音量记忆和 M 快捷键。')

# 13 结局镜头
slide = slide_new()
kicker(slide, '12 / ENDING')
title(slide, '关键技术③：13 秒结局镜头与光锥修复')
rows = [
    ('控制点', '位置 / 作用'),
    ('P1', '大门前 (0, 2.1, 8.25)'),
    ('P2', '塔外盘旋 (7, 9, 7)'),
    ('P3', '塔腰外侧 (9, 13.3, 9)'),
    ('P4', '石阵上空 (12, 23.3, 30)'),
    ('P5', '外海远景 (0, 25.1, 84)'),
]
table = slide.shapes.add_table(6, 2, Inches(0.85), Inches(1.9), Inches(4.6), Inches(2.7)).table
set_table(table, rows, [1.2, 3.4], size=10)
bullets(slide, 5.8, 1.9, 6.8, 3.4, [
    'CatmullRom 曲线 + smootherstep 缓动，13 秒匀速感上升',
    '锥尖挂在灯室 pivot 上，绕灯塔旋转；单一 110m 光锥远端渐隐',
    '原“光井”段从塔内穿过会切进塔壁 → 改为贴塔外侧盘旋，消除闪黑',
    '结局期间锁定输入/相机、HUD 淡出；Esc 可跳过；完成屏可重开',
    '字幕：0.9–4.2s / 4.5–7.3s / 7.6–10.4s / 10.7–12.8s',
], size=12.5)
text(slide, 5.8, 5.35, 6.7, 1.0, '验收入口：?preview=ending&quality=high|medium|low\n或控制台 changming.previewEnding({ quality: "low" })', size=10.5, color=MUTED)
footer(slide, 'A1 / D1 · src/game/ending.js, src/ui/ending-screen.js', 13)
notes(slide, '这是我个人最重点的一页：镜头路径、光锥锚定、字幕时间轴、验收入口。'
             '特别说明黑块问题是“穿塔内腔”，不是后处理 bug，所以从路径上根治。')

# 14 性能与工程化
slide = slide_new()
kicker(slide, '13 / PERFORMANCE & ENGINEERING')
title(slide, '性能终测与工程化：数据说话')
rows = [
    ('项目', 'Chrome', 'Edge'),
    ('1920×1080 DPR2 高画质', '52.6 FPS / p99 42.4ms', '52.9 FPS / p99 42.3ms'),
    ('1920×1080 DPR2 低画质', '165.1 FPS', '165.1 FPS'),
    ('draw calls（高 / 低）', '134 / 84', '134 / 84'),
    ('结局逐帧检查', '无黑帧', '无黑帧'),
]
table = slide.shapes.add_table(5, 3, Inches(0.85), Inches(1.9), Inches(7.1), Inches(2.5)).table
set_table(table, rows, [2.7, 2.2, 2.2], size=10.5)
bullets(slide, 0.85, 4.65, 6.9, 1.7, [
    '高画质瓶颈在 4K 填充率与后处理；DPR1 同机位明显高于 60',
    '现场可 L 切低画质（165 FPS）或把 DPR 上限降到 1.5',
    '高画质低于 60 已确认接受为“答辩可演示档”',
], size=11.5)
card(slide, 8.25, 1.9, 4.2, 3.3, accent=TEAL)
text(slide, 8.5, 2.05, 3.7, 0.35, '工程化', size=12, color=TEAL, bold=True)
bullets(slide, 8.5, 2.45, 3.7, 2.55, [
    'GitHub Actions：PR 必过 build',
    'test:config 5 / test:maze 4',
    'test:game 29 / test:ending 14',
    'npm test：Chrome + Edge 0 error',
    'tag v1.0.1 + Release；package:release',
], size=10)
footer(slide, 'A3 / A4 · docs/render/第三周性能终测.md', 14)
notes(slide, '性能数字要诚实：高画质 52–53，低画质 165。我们的取舍是保证答辩现场能演，'
             '并且把低画质与 DPR 降级路径准备好。')

# 15 亮点与收尾
slide = slide_new()
kicker(slide, '14 / HIGHLIGHTS')
title(slide, '项目亮点与答辩安排')
bullets(slide, 0.85, 1.85, 6.0, 4.2, [
    '完整闭环：标题 → 探索 → 收集 → 开门 → 13 秒结局 → 名单',
    '七个图形学点均可单独开关、可现场降级',
    '屏幕空间体积光 + 水面 SSR，不依赖外部素材',
    '五模块并行开发，接口文档 + CI + 29/14 项自动检查',
    '真机性能数据、release、离线包均可复现',
], size=13)
card(slide, 7.2, 1.9, 5.0, 2.0, accent=TEAL)
text(slide, 7.45, 2.05, 4.5, 0.35, '10 分钟答辩节奏', size=12, color=TEAL, bold=True)
text(slide, 7.45, 2.45, 4.5, 1.3, '1.5 min 背景/分工\n3 min 架构与关键技术\n3 min 现场演示\n2.5 min 性能/工程化/总结', size=10.5, color=MUTED)
text(slide, 7.2, 4.2, 5.0, 1.2, '长明 · 雾海归航', size=26, bold=True, color=EMBER)
text(slide, 7.2, 5.4, 5.0, 0.5, '谢谢 · Q & A', size=14, color=MUTED)
footer(slide, 'CHANGMING / V1.0.1 / 2026.12.05', 15)
notes(slide, '收尾：一句话总结“把课上的图形学做成一个能演、能跑、能复现的作品”。'
             '留 1-2 分钟给提问。')

prs.save(OUTPUT)
print('saved', OUTPUT, 'slides', len(prs.slides))