# -*- coding: utf-8 -*-
"""生成《长明：雾海迷宫》项目详细介绍 DOCX（随后转 PDF）。"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT = os.path.join(os.path.expanduser('~'), 'Downloads', '长明-雾海迷宫-项目详细介绍.docx')
INK = RGBColor(0x1E, 0x2B, 0x2E)
MUTED = RGBColor(0x5A, 0x6B, 0x6D)
EMBER = RGBColor(0xB5, 0x5E, 0x18)
TEAL = RGBColor(0x1F, 0x6F, 0x6B)

doc = Document()
section = doc.sections[0]
section.page_width = Cm(21.0)
section.page_height = Cm(29.7)
section.top_margin = Cm(2.2)
section.bottom_margin = Cm(2.2)
section.left_margin = Cm(2.3)
section.right_margin = Cm(2.3)

styles = doc.styles
normal = styles['Normal']
normal.font.name = 'Microsoft YaHei'
normal.font.size = Pt(10.5)
normal.font.color.rgb = INK
normal._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
normal.paragraph_format.line_spacing = 1.35
normal.paragraph_format.space_after = Pt(6)

for name, size, color in [('Heading 1', 17, EMBER), ('Heading 2', 13, TEAL), ('Title', 26, INK)]:
    style = styles[name]
    style.font.name = 'Microsoft YaHei'
    style.font.size = Pt(size)
    style.font.bold = True
    style.font.color.rgb = color
    style._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    style.paragraph_format.space_before = Pt(12)
    style.paragraph_format.space_after = Pt(6)


def para(text_value, size=10.5, color=INK, bold=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
         space_after=6, indent=None):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    if indent:
        p.paragraph_format.first_line_indent = Cm(indent)
    run = p.add_run(text_value)
    run.font.name = 'Microsoft YaHei'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return p


def bullet(text_value, size=10.5):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.3
    run = p.add_run(text_value)
    run.font.name = 'Microsoft YaHei'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    run.font.size = Pt(size)
    run.font.color.rgb = INK


def code(text_value, size=8.6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.left_indent = Cm(0.4)
    shading = OxmlElement('w:shd')
    shading.set(qn('w:val'), 'clear')
    shading.set(qn('w:fill'), 'F2F4F4')
    p._p.get_or_add_pPr().append(shading)
    for line in text_value.split('\n'):
        run = p.add_run(line + '\n')
        run.font.name = 'Consolas'
        run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
        run.font.size = Pt(size)
        run.font.color.rgb = RGBColor(0x22, 0x33, 0x36)


def set_cell(cell, value, bold=False, color=INK, size=9):
    cell.text = ''
    p = cell.paragraphs[0]
    run = p.add_run(str(value))
    run.font.name = 'Microsoft YaHei'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color


def add_table(headers, rows, widths=None, header_size=9, body_size=9):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for index, header in enumerate(headers):
        set_cell(table.rows[0].cells[index], header, bold=True, color=EMBER, size=header_size)
    for row in rows:
        cells = table.add_row().cells
        for index, value in enumerate(row):
            set_cell(cells[index], value, size=body_size)
    if widths:
        for row in table.rows:
            for index, width in enumerate(widths):
                row.cells[index].width = Cm(width)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return table


def caption(text_value):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(8)
    run = p.add_run(text_value)
    run.font.name = 'Microsoft YaHei'
    run.font.size = Pt(9)
    run.font.color.rgb = MUTED


def image(relative_path, width=15.5, note=''):
    path = os.path.join(ROOT, relative_path)
    if not os.path.exists(path):
        para(f'（图片缺失：{relative_path}）', color=MUTED, size=9)
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(path, width=Cm(width))
    if note:
        caption(note)


# 封面
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(70)
run = p.add_run('长明：雾海迷宫')
run.font.name = 'Microsoft YaHei'
run._element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft YaHei')
run.font.size = Pt(30)
run.font.bold = True
run.font.color.rgb = INK
para('项目详细介绍 · 面向零基础读者', size=14, color=TEAL, align=WD_ALIGN_PARAGRAPH.LEFT)
para('计算机图形学综合实验四 · v1.0.1 答辩定稿 · 2026.12', size=10, color=MUTED, align=WD_ALIGN_PARAGRAPH.LEFT)
para('')
para('一句话：这是一个用 WebGL2 / three.js 写的第一人称 3D 迷宫游戏。玩家提着灯，'
     '在环塔石阵里找回三枚火种，点亮中央灯塔。它同时是一次完整的图形学实践：'
     '光照、阴影、体积光、水面、程序化材质、后期处理与性能优化都在同一个可玩场景里。', size=11)
para('本文不需要读者事先了解 WebGL、着色器或 three.js。每一节先解释“它是什么、为什么这样做”，'
     '再给出“代码在哪里、关键参数是多少、遇到问题怎么修”。', size=11, color=MUTED)

doc.add_page_break()

# 目录式导读
doc.add_heading('阅读指南', level=1)
para('全文按“先玩、再架构、再逐项实现、最后性能与发布”的顺序组织。第一次读建议从第 1、2 节开始，'
     '建立整体印象；需要看代码时跳到第 4 节之后的对应小节。')
add_table(['章节', '你会看到什么'], [
    ['1–2', '玩家体验、运行方法、操作与调试入口'],
    ['3–4', '技术栈、目录结构、启动顺序与模块边界'],
    ['5–6', '迷宫如何生成、世界如何搭建、draw call 如何压下来'],
    ['7–10', '光照/阴影/后期、体积光、水面、材质与法线'],
    ['11–13', '玩法交互、UI 与小地图、音频、结局镜头'],
    ['14–16', '性能数据、测试与发布、常见问题与术语表'],
], [3.0, 12.5])

# 1 项目是什么
doc.add_heading('1. 玩家看到的是什么', level=1)
para('打开页面，先看到标题界面「长明」。点「提灯入阵」后进入第一人称视角：WASD 移动、鼠标环视，'
     'Shift 快走，E 拾取或开门，R 回到检查点，L 切画质，M 静音。')
para('场景是一座环塔石阵，分成四个区域：外庭（灰石与入口）、水院（青苔、浅池、芦苇）、'
     '烬厅（赤砖、巨灯、暖橙光）、中庭（大理石、金线、灯塔大门）。玩家要找三枚发光的火种；'
     '每捡到一枚，右上角计数与 HUD 都会更新。')
para('集齐三枚后回到中央灯塔大门按 E：双门打开、火种升入塔顶主灯、光束穿透雾海，'
     '镜头自动脱离第一人称，用 13 秒沿灯塔外侧上升并拉远，展示灯塔、石阵、礁岛与外海，'
     '最后停在标题与制作名单页。按 Esc 可以跳过镜头（答辩兜底）。')
image('docs/game/screenshots/01-title-screen.png', note='标题界面：目标、操作说明与开始按钮')
image('docs/game/screenshots/02-hud-minimap.png', note='HUD 与小地图：火种 0/3、区域名、图例')

# 2 如何运行
doc.add_heading('2. 如何把项目跑起来', level=1)
para('项目是一个静态网页，不需要后端。安装依赖、构建一次，然后用浏览器打开 index.html 即可。')
code('npm ci\nnpm run build\n# 直接双击 index.html（file://），或\nnpx serve .   # 任意静态服务器')
para('构建产物是 dist/bundle.js（three.js 与全部源码打包成一个 IIFE 文件）。index.html 只引用这个文件'
     '和 src/ui/hud.css，所以离线也能运行。')
add_table(['URL 参数', '作用'], [
    ['?quality=high|medium|low', '强制画质档（默认 high）'],
    ['?water=1', '打开 Gerstner 水面 + 屏幕空间反射'],
    ['?rain=1', '打开雨丝与水面雨环'],
    ['?ending=0', '关闭“开门后自动播结局”，方便反复测玩法'],
    ['?preview=ending', '跳过收集与开门，直接播放结局镜头（可配合 quality）'],
], [6.0, 9.5])
para('调试入口：浏览器控制台输入 window.changming.getDiagnostics() 可查看 FPS、draw calls、'
     '画质档、特性开关、当前阶段与镜头进度；window.__changming 下还有渲染器、世界、音频等对象。')

doc.add_page_break()

# 3 技术栈
doc.add_heading('3. 技术栈与目录结构', level=1)
para('WebGL2 是浏览器里的 3D 绘图接口；three.js 是建立在 WebGL 之上的场景图与材质/灯光库；'
     'esbuild 把多个 JavaScript 模块打包成一个浏览器可以直接执行的文件。项目没有使用 React/Vue 等框架，'
     'UI 都是原生 DOM + Canvas 2D。')
add_table(['目录', '职责', '关键文件'], [
    ['src/engine/', '渲染器外壳、主循环、输入、相机、状态、事件、诊断', 'renderer.js / input.js / camera-rig.js'],
    ['src/maze/', '15×15 迷宫生成、墙体模型、碰撞、区域配置', 'dfs-maze.js / collision.js / config.js'],
    ['src/world/', '四区、灯塔、海岛、外海、程序化材质、静态合批', 'world-builder.js / materials.js / merge-static.js'],
    ['src/render/', '光照、阴影、体积光、水面、雨、Bloom/ACES、画质档', 'pipeline.js / volumetric.js / water-surface.js'],
    ['src/game/', '交互、火种、检查点/重生、结局镜头', 'interaction.js / fire-seeds.js / ending.js'],
    ['src/ui/', 'HUD、小地图、标题、结局字幕屏、CSS', 'hud.js / minimap.js / ending-screen.js'],
    ['src/audio/', 'WebAudio 程序化环境音与交互音', 'AudioManager.js'],
    ['tests/ tools/', 'Node 契约测试、Playwright 冒烟、截图/性能/打包脚本', 'smoke.cjs / measure-perf.cjs'],
], [3.0, 8.5, 6.0])

# 4 启动与架构
doc.add_heading('4. 一次启动发生了什么', level=1)
para('入口是 src/main.js。它按固定顺序创建各个模块，任何一步失败都会在页面占位区显示错误。'
     '顺序不能乱，因为后一个模块依赖前一个：')
code('Renderer → Maze/World → Player(CameraRig) → Interaction → Ending → UI/Audio')
para('核心对象：')
bullet('renderer：创建 WebGLRenderer、Scene、PerspectiveCamera，管理 resize、DPR、主循环与性能统计。')
bullet('state：一个普通对象，保存 phase（title/playing/ending/ended）、collected、seedIds、checkpoint、quality 等。'
       '只允许交互、结局部、UI 修改，其他模块只读。')
bullet('events：事件总线（on/emit）。例如拾取火种发 seed:collect，开门发 gate:unlock，结局部听这两个事件。')
bullet('world：由 B 模块构建的迷宫、灯塔、海岛、外海、材质与碰撞。')
bullet('pipeline：C 模块的渲染管线，负责光照、阴影、体积光、水面、后期与画质切换。')
para('这样做的好处是：五个人可以并行改自己的目录，只要接口文档不变，就不会互相破坏。'
     '跨模块只通过事件或明确的函数参数通信，而不是直接抓对方的内部变量。')

doc.add_page_break()

# 5 迷宫
doc.add_heading('5. 迷宫是怎么生成的', level=1)
para('迷宫是一个 15×15 的方格。每个格子记录四面墙是否存在（n/e/s/w 四个布尔值），初始四壁都有墙。'
     '随后用深度优先搜索（DFS）把墙一块块打通，形成一棵“没有环”的连通迷宫；再随机补少量墙洞，让路线更活。')
para('DFS 的直观理解：从起点出发，随机选一个没访问过的邻居，打通两格之间的墙并走过去；'
     '如果四周都访问过了，就退回上一个格子，继续找。这样保证任意两格之间至少有一条路。')
bullet('space：15×15，每格 4m，墙高 4.5m，墙厚 0.62m。')
bullet('中庭：把中心 3×3 格挖空，并保留四条仪式通道与一条正对入口的视觉轴线。')
bullet('loopRate 0.12：在 DFS 树之外，按比例随机打通额外的墙，减少“死胡同”带来的挫败感。')
bullet('碰撞：墙体用轴对齐包围盒（AABB），灯塔/火盆用圆形碰撞体；玩家近似成半径 0.35m 的圆，'
       '移动时做圆与盒的最近点检测，再沿墙滑动。')
para('墙体不是一块块 Mesh 直接画，而是按材质分组、合并成少量大网格；墙帽与地面进一步实例化。'
     '第二周到第三周，世界网格节点 53→37、迷宫绘制对象 22→13、稳定帧 draw calls 高画质 125→113、'
     '低画质 72→59。合批的代码在 src/world/merge-static.js 与 maze-mesh.js。')

# 6 世界
doc.add_heading('6. 世界、材质与程序化贴图', level=1)
para('世界由代码搭出来，没有外部模型或贴图：')
bullet('灯塔：圆柱塔身、石环、扶壁、双开木门、灯室、屋顶、主灯与旋转光锥。')
bullet('海岛：一圈由噪声扰动的径向网格，形成不规则岸线。')
bullet('外海：大平面 + Gerstner 波着色器；远景有船与雾。')
bullet('四区地标：入口门、断潮拱门、巨灯、罗盘铺装等，帮助玩家认路。')
para('材质用 Canvas 2D 实时生成 256×256 纹理：石材、苔石、赤砖、大理石、木纹。'
     '法线贴图 makeNormalMap() 把纹理亮度当高度，取左右/上下像素差得到斜率，'
     '再归一化成 RGB 法线，四套墙体材质分别使用 0.65–1.05 的法线强度。'
     '这样灯笼扫过墙面时，砖缝和石纹会有真实的明暗细节，而不是一张平画。')
image('docs/world/screenshots/04-atrium.png', note='中庭：大理石、金线、罗盘铺装与灯塔大门')

doc.add_page_break()

# 7 渲染管线
doc.add_heading('7. 渲染管线：光、阴影、后期', level=1)
para('场景里有三类光：月光（平行光，负责整体方向与阴影）、玩家灯笼（聚光灯，跟随相机、投射动态阴影）、'
     '火盆点光（局部暖光）。材质默认用 PBR（MeshStandardMaterial），可以一键切换到较省的 Blinn-Phong。')
para('每帧的渲染顺序是一个“后处理管线”：')
code('RenderPass（场景+阴影）\n  → 体积光（屏幕空间步进）\n  → Bloom（泛光）\n  → Vignette（暗角）\n  → ACES 色调映射输出')
para('Bloom 让火光和灯晕有柔和的溢出；ACES 把高动态范围压回屏幕可显示范围；暗角把视线收拢到画面中心。'
     '高画质全开，中画质关闭体积光，低画质再关闭 Bloom 并切 Blinn，同时降低阴影贴图与 DPR 上限。')
add_table(['画质', 'DPR 上限', '阴影贴图', '体积光', 'Bloom', '材质'], [
    ['high', '2.0', '2048', '10 步 ray march', '开', 'PBR'],
    ['medium', '1.5', '1536', '关（可强制开）', '开', 'PBR'],
    ['low', '1.0', '1024', '4 步 ray march', '关', 'Blinn-Phong'],
], [2.2, 2.2, 2.2, 4.4, 2.0, 2.6])

# 8 体积光
doc.add_heading('8. 关键技术一：屏幕空间体积光', level=1)
para('体积光就是“看得见的光束”。真实物理里是光被空气中的雾、尘埃散射；在实时渲染里不可能真的模拟所有粒子，'
     '所以用“沿视线取样”的近似：对屏幕上的每个像素，从相机发一条射线，在射线上取若干点，'
     '判断这些点是否落在灯笼的光锥里，落在里面就累加一点颜色。')
para('实现步骤：')
bullet('从深度纹理还原每个像素的世界坐标，得到相机到场景的射线终点。')
bullet('把射线分成 N 段（高画质 10 步、低画质 4 步），每段取一个样本点。')
bullet('用“样本到灯的位置”与“灯的方向”做点积，判断是否在约 20° 的锥体内；'
       '再乘距离衰减、雾噪声和天空衰减。')
bullet('把所有样本累加，得到一张低分辨率体积纹理；合成前做水平+垂直模糊，去掉抖动噪点。')
bullet('低画质也走 4 步 ray march；几何光锥只保留为强制回退，因为第一人称灯笼就在相机上，'
       '空心锥沿轴看会投成“甜甜圈”光圈。')
para('关键参数在 src/render/config.js：高画质 volumetricSteps=10、分辨率比例 0.22、强度 0.011；'
     '低画质 4 步、0.2、0.008。体积光的实现位于 src/render/volumetric.js。')

doc.add_page_break()

# 9 水面
doc.add_heading('9. 关键技术二：水面与反射', level=1)
para('水面由四组 Gerstner 波叠加。Gerstner 波和普通正弦波的区别是：它不仅上下动，还会把水面上的点'
     '沿波传播方向“挤”一下，所以波峰更尖、波谷更平，看起来更像海。每组波有自己的方向、波长与陡度，'
     '四条波叠在一起就不会像规则的水池。')
para('反射不是真的再渲染一遍场景，而是“屏幕空间反射”（SSR）：把当前画面（不含水面）的颜色和深度保存下来，'
     '从水面像素沿反射方向在屏幕空间走 20 步，找到它应该反射到的那个像素，就把那里的颜色拿过来。'
     '找不到就退回夜空/月光的解析颜色，保证低画质也不穿帮。')
para('岸边泡沫用“水深”判断：读取不透明场景的深度，与水面深度相减，水越浅泡沫越明显；'
     '再叠加 UV 边缘与径向遮罩，避免泡沫像一圈硬边。rain 打开时，水面 shader 还会加低强度雨环。')
para('water 默认关闭：关闭时整条水面 pass 不执行，B 模块自带的外海显示出来，零额外开销；'
     '需要对比或拍雨夜图时再用 ?water=1 打开。')

# 10 材质法线
doc.add_heading('10. 材质、法线贴图与资产合规', level=1)
para('所有纹理和音频都由代码生成，项目里没有一张外部贴图、没有一个音频文件。这样做有三个好处：'
     '体积小、许可干净（100% 原创/程序化）、参数可复现（同一个 seed 得到同一套纹理）。')
para('法线贴图的作用是“骗光照”：它不改变几何形状，但告诉每个像素“这里的表面朝哪个方向”，'
     '于是平坦的墙面在灯光下也能看出砖缝的凹凸。做法是把纹理亮度当高度图，'
     '计算左右、上下相邻像素的高度差，组合成 (dx, dy, 1) 再归一化，映射到 RGB。'
     '四套墙体材质都接入了 normalMap，地面保留更省的 bumpMap。')
para('资产登记在 assets/LICENSES.md：three.js 为 MIT，其余纹理/音频/模型均为项目内程序化生成。')

doc.add_page_break()

# 11 玩法
doc.add_heading('11. 玩法、交互与重生', level=1)
para('拾取火种不是“碰到就算”，而是“距离 + 视线”双判定：2m 内只要靠近就能聚焦；2–4.5m 内需要把火种'
     '放进较宽的视线锥体（点积阈值 0.18），并且从相机到火种之间不能被墙挡住。'
     '这样既不用像素级瞄准，也不会隔墙拾取。')
para('交互每帧更新：遍历所有未收集火种，算距离、夹角与遮挡，选分数最高的目标；'
     '如果目标是火种，HUD 显示「拾取XX火种 / 距离X.Xm」；如果是大门，显示还差几枚火种。')
para('检查点与重生：每 1.2 秒采样一次可行走位置作为安全点，同步 state.checkpoint；按 R 立即回到安全点；'
     '如果位置被夹在墙里或掉出场景超过 0.45 秒，自动重生。这里的 0.45 秒用 performance.now() 墙钟计时，'
     '不用渲染 dt，否则低帧率机器上会被拖成十几秒。')

# 12 UI
doc.add_heading('12. UI、小地图与字幕', level=1)
para('HUD 是一层覆盖在 canvas 上的 DOM：左上角品牌、顶部区域名、右上角火种 0/3、中间准星与交互提示、'
     '底部操作行、右下角音量控件。所有尺寸用 CSS 变量与媒体查询适配 1920 / 1440 / 700 / 390 宽度。')
para('小地图用 Canvas 2D 画，不增加 three.js 的 draw call：记录玩家走过的格子，当前格与相邻 8 格揭开迷雾；'
     '按区域上色，入口、火种、灯塔门有图例。绘制节流到约 8fps，避免每帧重画。')
para('结局字幕不按墙钟走，而是按 ending.getProgress()（0–1）映射到 13 秒时间轴：'
     '0.9–4.2s、4.5–7.3s、7.6–10.4s、10.7–12.8s 各一条。这样 Esc 跳过、回归脚本手动步进都能对齐。')

doc.add_page_break()

# 13 音频
doc.add_heading('13. 程序化音频', level=1)
para('声音全部用 WebAudio 合成，没有加载 mp3/wav。基本积木是：噪声源、振荡器、滤波器、增益包络。')
bullet('海浪/风：白噪声经低通滤波，再用 0.1Hz 的 LFO 让音量缓慢起伏，模拟潮汐。')
bullet('雨声：带通噪声循环，跟随 rain 特性平滑淡入淡出。')
bullet('火盆：低频带通噪声 + 2.3Hz 微颤，按到最近火盆的距离平方衰减（9m 内可闻）。')
bullet('脚步：95→48Hz 的闷响 + 520Hz 带通噪声，按相机实际位移触发（走 0.72m / 跑 1.05m 一步）。')
bullet('拾取/开门：振荡器瞬态包络；音量/静音写入 localStorage，刷新后保持，M 键切换。')

# 14 结局镜头
doc.add_heading('14. 结局镜头：13 秒怎么走', level=1)
para('结局镜头是一条 Catmull-Rom 曲线，穿过 5 个控制点。Catmull-Rom 的好处是曲线一定经过这些点，'
     '且切线连续，不会出现折角。时间上用 smootherstep 缓动，起步和收尾慢、中段快，看起来更像电影镜头。')
add_table(['控制点', '位置 (x, y, z)', '作用'], [
    ['P1', '(0, 2.1, 8.25)', '大门前，先看灯塔'],
    ['P2', '(7, 9, 7)', '贴塔外侧盘旋，替代原来的“塔内光井”'],
    ['P3', '(9, 13.3, 9)', '塔腰外侧，光锥与灯室同框'],
    ['P4', '(12, 23.3, 30)', '石阵上空俯看'],
    ['P5', '(0, 25.1, 84)', '外海远景回望灯塔'],
], [2.0, 5.2, 8.0])
para('镜头期间锁定输入与相机、HUD 淡出；按 Esc 可跳到完成屏。完成屏显示标题、5 人名单、'
     '本轮数据（火种/用时/画质）与「重新开始」。')
para('试玩时发现两个问题，后来都从根因修掉：')
bullet('光锥与灯塔“脱节”：旧代码让光锥绕自身几何中心旋转，锥尖被甩离灯塔；'
       '现在光锥挂到灯室位置的 pivot 下，锥尖永远在灯芯，整段光锥绕灯塔旋转。')
bullet('画面中心闪黑块：原“光井”控制点在塔内部，相机会穿进塔身，从内部看塔壁背面被剔除只剩黑腔；'
       '把该段改为塔外侧盘旋后，逐帧录屏检查高/中/低、DPR1/2 均无暗帧。')

doc.add_page_break()

# 15 性能
doc.add_heading('15. 性能：数据、瓶颈与降级', level=1)
para('性能终测使用 1920×1080 视口、设备像素比 2（实际渲染 3840×2160）、真实 NVIDIA GPU，'
     '在固定主场景机位连续采样 5 秒，记录平均 FPS、p99 帧时间与 draw calls。')
add_table(['项目', 'Chrome', 'Edge'], [
    ['高画质 FPS', '52.6', '52.9'],
    ['高画质 p99 frame time', '42.4 ms', '42.3 ms'],
    ['低画质 FPS', '165.1', '165.1'],
    ['draw calls（高/低）', '134 / 84', '134 / 84'],
], [6.5, 4.5, 4.5])
para('高画质没有达到 60 FPS，原因主要是 4K 填充率与后处理成本，而不是玩法逻辑。'
     '同机位把 DPR 降到 1（1920×1080 实际渲染）时高画质明显高于 60；低画质则稳定在 165。'
     '答辩现场的兜底顺序：按 L 切低画质 → 把 DPR 上限降到 1.5 → 高画质关闭 Bloom。')
para('这也解释了为什么“低画质”不是简单把分辨率调低：它同时关掉 Bloom、切更省的 Blinn 材质、'
     '降低阴影贴图与体积光步数，是一整套组合降级。')

# 16 测试与发布
doc.add_heading('16. 测试、工程化与发布', level=1)
para('项目用 GitHub 做协作：main 是唯一长期分支，每个 PR 必须过一个 build 检查；'
     '合并策略是 squash，合并后删分支。测试分三层：')
add_table(['测试', '覆盖内容', '规模'], [
    ['test:config', '渲染特性/画质预设的契约（Node 侧）', '5 项'],
    ['test:maze', '15×15 规格、同 seed 一致性、100 个 seed 可达性', '4 项'],
    ['test:game', '布局、迷雾、重生、音频、结局流程', '29 项'],
    ['test:ending', '镜头 5 控制点、13 秒、Esc 跳过、完成屏、重开', '14 项'],
    ['npm test', 'Chrome + Edge 双浏览器冒烟', '2 个浏览器'],
], [3.2, 9.5, 3.2])
para('截图与对比图由 Playwright 脚本自动生成：capture:regions 拍四区，capture:main-render 拍五组特性对比'
     '和 1920×1080 性能数据，capture:game-ui 拍 HUD/结局。发布用 annotated tag + GitHub Release，'
     'package:release 可一键生成离线 zip。')

doc.add_page_break()

# 17 常见问题
doc.add_heading('17. 常见问题与术语表', level=1)
add_table(['现象', '原因 / 处理'], [
    ['双击 index.html 白屏', '先 npm run build 生成 dist/bundle.js；或浏览器不支持 WebGL2'],
    ['帧率很低', '按 L 切低画质；确认使用独显；DPR 2 的 4K 渲染对显存要求高'],
    ['没有声音', '首次点击页面后才允许 AudioContext；按 M 检查是否静音'],
    ['结局镜头不想等', '按 Esc 跳过；或 URL 加 ?preview=ending 直接看'],
    ['想复现同一条迷宫', 'URL 加 ?seed=20261205（默认值）'],
], [5.0, 11.0])
para('术语表：')
bullet('WebGL2：浏览器里的 3D 绘图 API；three.js 是它的高层封装。')
bullet('着色器（Shader）：跑在 GPU 上的小段程序，决定每个像素/顶点怎么画。')
bullet('PBR：基于物理的材质模型，粗糙度/金属度决定反光。')
bullet('Raymarch：沿射线一步步取样，用来近似体积雾/光。')
bullet('SSR：屏幕空间反射，用当前画面近似镜面反射。')
bullet('DFS：深度优先搜索，这里用来生成迷宫。')
bullet('AABB：轴对齐包围盒，一种简单的碰撞形状。')
bullet('draw call：CPU 通知 GPU 画一次；越少通常越快。')

doc.add_heading('附：文件索引', level=2)
add_table(['想找什么', '去哪里'], [
    ['入口与模块接线', 'src/main.js'],
    ['迷宫/碰撞/区域', 'src/maze/'],
    ['世界/灯塔/材质/合批', 'src/world/'],
    ['渲染管线/体积光/水面/雨', 'src/render/'],
    ['交互/火种/结局', 'src/game/'],
    ['HUD/小地图/结局屏', 'src/ui/'],
    ['音频', 'src/audio/AudioManager.js'],
    ['接口与设计文档', 'docs/接口文档.md、docs/游戏方向方案与排期.md'],
    ['性能与修复记录', 'docs/render/第三周性能终测.md、docs/render/第三周测试修复记录.md'],
    ['发布说明', 'docs/发布说明-v1.0.1.md'],
], [6.0, 12.0])

doc.save(OUTPUT)
print('saved', OUTPUT)