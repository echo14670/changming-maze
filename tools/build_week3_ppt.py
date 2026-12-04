# -*- coding: utf-8 -*-
"""生成第三周答辩 PPT 初稿（E5，10–12 页）。"""
import os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT = os.path.join(ROOT, 'docs', '第三周答辩PPT.pptx')

BG = RGBColor(0x07, 0x13, 0x1A)
INK = RGBColor(0xF1, 0xE9, 0xD8)
MUTED = RGBColor(0x9A, 0xAF, 0xB0)
EMBER = RGBColor(0xFF, 0xB4, 0x5C)
TEAL = RGBColor(0x7B, 0xD4, 0xC5)
FONT = 'Microsoft YaHei'

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def add_slide():
    slide = prs.slides.add_slide(BLANK)
    background = slide.background
    background.fill.solid()
    background.fill.fore_color.rgb = BG
    return slide


def text_box(slide, left, top, width, height, text, size=18, color=INK, bold=False, align=PP_ALIGN.LEFT, spacing=1.25):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    frame = box.text_frame
    frame.word_wrap = True
    frame.vertical_anchor = MSO_ANCHOR.TOP
    paragraph = frame.paragraphs[0]
    paragraph.alignment = align
    paragraph.line_spacing = spacing
    run = paragraph.add_run()
    run.text = text
    run.font.name = FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return box


def bullets(slide, left, top, width, height, items, size=17, color=INK):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    frame = box.text_frame
    frame.word_wrap = True
    for index, item in enumerate(items):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.line_spacing = 1.3
        paragraph.space_after = Pt(6)
        run = paragraph.add_run()
        run.text = f'· {item}'
        run.font.name = FONT
        run.font.size = Pt(size)
        run.font.color.rgb = color
    return box


def accent_line(slide, left=0.9, top=1.55, width=1.4):
    shape = slide.shapes.add_shape(1, Inches(left), Inches(top), Inches(width), Pt(2.2))
    shape.fill.solid()
    shape.fill.fore_color.rgb = EMBER
    shape.line.fill.background()


def header(slide, kicker, title):
    text_box(slide, 0.9, 0.55, 11.5, 0.4, kicker, size=12, color=EMBER)
    text_box(slide, 0.9, 0.9, 11.5, 0.7, title, size=30, bold=True)
    accent_line(slide)


def footer(slide, text):
    text_box(slide, 0.9, 6.95, 11.6, 0.3, text, size=10, color=MUTED)


# 1. 封面
slide = add_slide()
text_box(slide, 0.9, 1.4, 11.5, 0.5, '计算机图形学综合实验四 · 项目答辩', size=15, color=EMBER)
text_box(slide, 0.9, 1.95, 11.5, 1.4, '长明', size=72, bold=True)
text_box(slide, 0.9, 3.25, 11.5, 0.6, '雾 海 迷 宫 · THE LONG LIGHT', size=20, color=TEAL)
text_box(
    slide, 0.9, 4.35, 11.6, 0.9,
    'WebGL2 / three.js 第一人称 3D 迷宫 · 三光源 · 体积光 · 水面反射 · 结局镜头',
    size=16, color=INK,
)
text_box(slide, 0.9, 5.45, 11.6, 0.5, '林子涵 · 王圣杰 · 黄勇杰 · 张洋 · 吴嘉晔', size=14, color=MUTED)
text_box(slide, 0.9, 5.9, 11.6, 0.5, '2026.12 · v1.0.0', size=12, color=MUTED)
slide.notes_slide.notes_text_frame.text = '开场：风暴夜灯塔熄灭，玩家提灯入阵，找回三枚火种点亮长明。'

# 2. 项目概览
slide = add_slide()
header(slide, '01 / OVERVIEW', '玩法闭环：从冷启动到结局')
bullets(slide, 0.9, 1.9, 6.2, 4.2, [
    '标题界面「提灯入阵」→ 第一人称探索 15×15 环塔石阵',
    '四区域辨向：外庭 / 水院 / 烬厅 / 中庭，各有材质、灯光与地标',
    '拾取 3 枚火种 → 返回中央灯塔大门按 E 开门',
    '光束穿透雾海，13 秒结局镜头升至外海远景',
    '标题 / 制作名单 / 重新开始，全流程无阻塞',
], size=17)
text_box(slide, 7.5, 2.0, 4.9, 0.4, '玩家目标', size=13, color=EMBER)
text_box(slide, 7.5, 2.45, 4.9, 2.8, '3 枚火种\n1 座灯塔\n1 次长明', size=30, bold=True, color=INK)
text_box(slide, 7.5, 4.9, 4.9, 0.8, '一条 203 m 的实测相机路径贯穿四区，用于性能终测。', size=12, color=MUTED)
footer(slide, 'CHANGMING / V1.0.0')

# 3. 技术架构
slide = add_slide()
header(slide, '02 / ARCHITECTURE', '模块边界与构建链路')
bullets(slide, 0.9, 1.9, 6.1, 4.5, [
    'three.js r187 + esbuild IIFE，file:// 双击可运行',
    'engine：渲染循环 / DPR / 输入抽象 / 事件总线 / 诊断',
    'maze：DFS 生成（15×15）、碰撞、封顶与入口',
    'world：四区、灯塔、海面、合批与程序化材质',
    'render：三光源、体积光、水面、雨、Bloom/ACES',
    'game/ui/audio：玩法、HUD/小地图、结局、程序化音频',
], size=16)
text_box(slide, 7.4, 1.9, 5.0, 1.2, '接口先行', size=13, color=EMBER)
text_box(
    slide, 7.4, 2.35, 5.0, 3.6,
    '模块间只走 docs/接口文档.md 的契约；\n每次接口变化先改文档再改代码，\nCI 只跑 build，PR 必须附测试结果。',
    size=15, color=INK,
)
footer(slide, 'ENGINE / MAZE / WORLD / RENDER / GAME / UI / AUDIO')

# 4. 图形学能力
slide = add_slide()
header(slide, '03 / GRAPHICS', '答辩要讲的七个图形学点')
items = [
    ('光照模型', 'PBR（MeshStandardMaterial）与 Blinn-Phong 可切'),
    ('阴影', '月光平行光 + 灯笼 SpotLight 动态 PCF Soft'),
    ('体积光', '屏幕空间光线步进，低画质几何光锥回退'),
    ('水面', 'Gerstner 波 + 屏幕空间反射 + 深度泡沫'),
    ('后期', 'HDR Bloom / ACES / 暗角，画质档组合开关'),
    ('材质', '纯程序化纹理 + makeNormalMap 四套墙体法线'),
    ('天气', '雨丝 + 水面雨环 + 灯笼散射组合'),
]
for index, (title, detail) in enumerate(items):
    column = index % 2
    row = index // 2
    left = 0.9 + column * 5.9
    top = 1.9 + row * 1.45
    text_box(slide, left, top, 0.5, 0.4, f'0{index + 1}', size=12, color=EMBER)
    text_box(slide, left + 0.55, top - 0.04, 4.9, 0.4, title, size=17, bold=True)
    text_box(slide, left + 0.55, top + 0.38, 4.9, 0.7, detail, size=12, color=MUTED)
footer(slide, '所有效果均可通过 URL 参数 / 画质档 / 诊断接口单独验证')

# 5. 体积光
slide = add_slide()
header(slide, '04 / VOLUMETRIC', 'C1 · 几何光锥 → 屏幕空间光线步进')
bullets(slide, 0.9, 1.9, 6.3, 4.4, [
    '低分辨率 depth-aware raymarch，8 步；高画质 0.15 分辨率比例',
    '用场景深度裁剪终点：墙体后的体积不再继续累加',
    'DepthTexture 挂在 RenderTarget，步进 pass 位于 Bloom 前',
    '低画质自动退回几何光锥 + 指数雾，开关可验证',
    '诊断：volumetricMode = screen-space-raymarch / geometric-fallback',
], size=15)
text_box(slide, 7.6, 2.0, 4.6, 0.4, '性能保持率', size=13, color=EMBER)
text_box(slide, 7.6, 2.5, 4.6, 1.2, '98.1% / 98.0%', size=34, bold=True)
text_box(slide, 7.6, 3.7, 4.6, 0.9, '几何回退 56.5 / 55.2 FPS\n屏幕空间 55.4 / 54.1 FPS', size=12, color=MUTED)
text_box(slide, 7.6, 4.9, 4.6, 1.0, '目标“不低于现状 85%”达成；瓶颈是整个场景，不是新增 pass。', size=11, color=MUTED)
footer(slide, 'C1 · src/render/volumetric.js + post-processing.js')

# 6. 水面
slide = add_slide()
header(slide, '05 / WATER', 'C2 · SSR、深度泡沫与雨夜组合')
bullets(slide, 0.9, 1.9, 6.4, 4.4, [
    '开启 water 时，每帧捕获不含水面的半分辨率颜色与深度',
    '水面 shader 沿反射方向做 20 步屏幕空间射线检测',
    '未命中回退解析夜空 / 月光反射，保证低画质可读',
    '岸边泡沫由不透明场景深度计算水深 + UV 边缘遮罩',
    'rain 开启时水面增加低强度雨环，避免整片过曝',
    'water 关闭时 B 模块外海恢复显示，零额外 pass',
], size=15)
text_box(slide, 7.6, 2.0, 4.6, 0.4, '水面验证', size=13, color=EMBER)
text_box(slide, 7.6, 2.5, 4.6, 1.5, '反射模式：\nscreen-space-raymarch', size=15)
text_box(slide, 7.6, 4.0, 4.6, 1.2, '对比图 5 组，平均像素差异 5.7%–9.1%\n（阈值 0.1%）', size=12, color=MUTED)
footer(slide, 'C2 / C3 · src/render/water-surface.js + rain.js')

# 7. 世界
slide = add_slide()
header(slide, '06 / WORLD', 'B · 四区辨识度与合批账本')
bullets(slide, 0.9, 1.9, 6.3, 4.4, [
    '四区各补一盏不投影区域灯，只影响着色，不新增批次',
    '墙帽 / 地面统一实例批次，用实例色保留四区差异',
    '四区标牌合并为共享 Canvas 图集；水道、月池、苔痕继续烘焙',
    '15×15 定稿不变，碰撞与玩法零改动',
    '第三周扩展方案结论：本周不做新区域，优先收口答辩',
], size=15)
text_box(slide, 7.6, 2.0, 4.6, 0.4, 'Draw calls（稳定帧）', size=13, color=EMBER)
text_box(slide, 7.6, 2.45, 4.6, 1.0, '高 113 · 低 59', size=28, bold=True)
text_box(slide, 7.6, 3.5, 4.6, 1.5, '入口首帧 172 → 132\n世界网格节点 53 → 37\n静态合批 219 → 20', size=13, color=MUTED)
text_box(slide, 7.6, 5.2, 4.6, 0.8, '低画质已达标；高画质差 13，主要来自渲染管线。', size=11, color=MUTED)
footer(slide, 'B · src/world/landmarks.js / maze-mesh.js / merge-static.js')

# 8. 玩法与 UI
slide = add_slide()
header(slide, '07 / GAME & UI', 'D · 玩家看到和摸到的一切')
bullets(slide, 0.9, 1.9, 6.2, 4.4, [
    '标题界面：目标说明、操作表、Enter/Space 开始',
    'HUD：火种计数、区域名、交互提示、拾取动画',
    '小地图：迷雾、区域名、入口/火种/大门图例',
    '四档宽度 1920 / 1440 / 700 / 390 无溢出、不遮挡',
    'L 切画质、M 静音、R 回检查点、Esc 跳过结局',
    '结局表现层：4 条字幕按镜头进度推进 + 名单',
], size=15)
text_box(slide, 7.6, 2.0, 4.6, 0.4, '自动检查', size=13, color=EMBER)
text_box(slide, 7.6, 2.45, 4.6, 1.0, '29 项全过', size=34, bold=True)
text_box(slide, 7.6, 3.55, 4.6, 1.4, 'test:game · 布局/迷雾/重生/音频/结局\n0 console error', size=12, color=MUTED)
footer(slide, 'D · src/ui/ending-screen.js / minimap.js / hud.css')

# 9. 结局镜头
slide = add_slide()
header(slide, '08 / ENDING', 'A1 · 5 控制点、13 秒、一次长明')
bullets(slide, 0.9, 1.9, 6.3, 4.4, [
    '触发条件：集齐 3 火种 + 大门真正开门（gate:unlock opened）',
    '镜头：大门前 2.1m → 光井 9.0m → 塔腰 13.3m → 石阵上空 23.3m → 外海 25.1m',
    'CatmullRom + smootherstep 缓动，光柱强度随进度上升',
    '期间锁定输入 / 相机、HUD 淡出；Esc 可跳过',
    '结束显示标题、5 人名单、本轮数据与重新开始',
    'test:ending 14 项：路径 / 时长 / 跳过 / 重开 / 0 error',
], size=15)
text_box(slide, 7.6, 2.0, 4.6, 0.4, '镜头时长', size=13, color=EMBER)
text_box(slide, 7.6, 2.45, 4.6, 1.0, '13 s', size=40, bold=True)
text_box(slide, 7.6, 3.6, 4.6, 1.5, '完成屏截图：\ndocs/game/screenshots/12-ending-credits.png', size=11, color=MUTED)
footer(slide, 'A1 + D1 · src/game/ending.js / src/ui/ending-screen.js')

# 10. 性能
slide = add_slide()
header(slide, '09 / PERFORMANCE', '1920×1080 · DPR 2 · 真实 GPU')
rows = [
    ('浏览器', '画质', 'FPS', 'p99 frame', 'draw calls'),
    ('Chrome', 'high', '55.4', '36.9 ms', '132'),
    ('Chrome', 'low', '300.1', '3.5 ms', '81'),
    ('Edge', 'high', '54.1', '39.3 ms', '132'),
    ('Edge', 'low', '300.1', '3.5 ms', '81'),
]
table_shape = slide.shapes.add_table(len(rows), 5, Inches(0.9), Inches(2.0), Inches(7.0), Inches(2.6))
table = table_shape.table
for row_index, row in enumerate(rows):
    for column_index, value in enumerate(row):
        cell = table.cell(row_index, column_index)
        cell.text = value
        paragraph = cell.text_frame.paragraphs[0]
        paragraph.alignment = PP_ALIGN.CENTER
        run = paragraph.runs[0]
        run.font.name = FONT
        run.font.size = Pt(12 if row_index else 11)
        run.font.bold = row_index == 0
        run.font.color.rgb = EMBER if row_index == 0 else INK
text_box(slide, 8.4, 2.0, 4.0, 0.4, '结论与口径', size=13, color=EMBER)
bullets(slide, 8.4, 2.5, 4.0, 3.4, [
    '实测环境：RTX 4060 Laptop / ANGLE D3D11，3840×2160 渲染',
    '低画质约 300 FPS，答辩现场可随时按 L 降档',
    '高画质 55 FPS 略低于 60 目标，接受为“答辩可演示”档',
    '如现场设备更弱：DPR 1.5 / 关 Bloom / 低画质三档兜底',
], size=11, color=MUTED)
footer(slide, 'C4 · docs/render/screenshots/main-render-results.json')

# 11. 测试与工程化
slide = add_slide()
header(slide, '10 / ENGINEERING', 'CI、回归与可复现')
bullets(slide, 0.9, 1.9, 6.1, 4.4, [
    'GitHub Actions：PR 必过 build；trunk-based + squash 合并',
    'npm test：Chrome + Edge 双浏览器冒烟，0 console error',
    'test:config 5 / test:maze 4 / test:game 29 / test:ending 14',
    'capture:main-render 五组特性对比 + 1080p 性能 JSON',
    'measure:perf：203 m 真实路线 + 结局镜头帧时间',
    'package:release：一键生成 file:// 可运行 zip',
], size=15)
text_box(slide, 7.5, 2.0, 4.7, 0.4, '门禁', size=13, color=EMBER)
text_box(slide, 7.5, 2.45, 4.7, 2.2, 'build ✓\ntest:config ✓\ntest:maze ✓\ntest:game ✓\ntest:ending ✓\nnpm test ✓', size=13)
footer(slide, 'PR #11–#15 · main@19e45d4 · v1.0.0')

# 12. 答辩流程
slide = add_slide()
header(slide, '11 / DEMO', '10 分钟怎么讲、怎么演')
bullets(slide, 0.9, 1.9, 6.2, 4.4, [
    '0:00–1:30 项目背景与玩法闭环（标题 → 三火种 → 开门）',
    '1:30–4:00 图形学点：光照/阴影/体积光/水面/后期/法线',
    '4:00–6:30 现场演示：按 L 切画质、M 静音、Esc 跳过结局',
    '6:30–8:30 性能与工程化：真 GPU 数据、CI、测试',
    '8:30–10:00 分工与总结，留 Q&A',
], size=15)
text_box(slide, 7.6, 2.0, 4.6, 0.4, '分工', size=13, color=EMBER)
bullets(slide, 7.6, 2.5, 4.6, 3.2, [
    '林子涵：集成 / 结局 / 性能与发布',
    '王圣杰：迷宫 / 世界与合批',
    '黄勇杰：渲染 / 体积光 / 水面',
    '张洋：玩法 / UI / 演示脚本',
    '吴嘉晔：材质 / 音频 / 测试 / 文档',
], size=12, color=MUTED)
text_box(slide, 0.9, 6.2, 11.6, 0.5, '长明 · 雾海归航', size=20, bold=True, color=EMBER)
footer(slide, '谢谢 · Q & A')

prs.save(OUTPUT)
print('saved', OUTPUT, 'slides', len(prs.slides))