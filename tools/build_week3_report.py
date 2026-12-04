# -*- coding: utf-8 -*-
"""生成第三周周报 docx（E5）：基于实验四周报模板，保持原有表格格式。"""
import os
import shutil
from docx import Document

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE = os.path.join(
    ROOT, '..', '实验四', '组长学号姓名-图形学综合作业周报模版-第3周.docx'
)
OUTPUT = os.path.join(
    os.path.expanduser('~'), 'Downloads',
    '102401227 林子涵-图形学综合作业周报模版-第3周.docx',
)

INFO = {
    0: '长明：雾海迷宫——3D 第一人称 WebGL2 / three.js 灯光解谜',
    1: '林子涵（102401227，组长）、王圣杰、黄勇杰、张洋、吴嘉晔',
    2: '2026 年 12 月 6 日',
    3: '100%（第三周 v1.0.1 答辩定稿：结局视觉/音频/拾取修复完成，提交包已发布）',
}

WORK = [
    (
        '1. 结局镜头 EndingSequence（林子涵）',
        '接入 5 控制点、12–15 秒镜头、Esc 跳过与完成屏',
        'createEnding + main.js 接线；开门后自动播放；test:ending 14 项通过；结局截图 4 张',
        '完成',
    ),
    (
        '2. 四区视觉收口与第三轮合批（王圣杰）',
        '四区补光/材质细化，draw call 再降',
        '四区补光、墙帽/地面实例色、标牌图集；稳定帧高 113 / 低 59 draw calls；四区截图重跑',
        '完成',
    ),
    (
        '3. 体积光与水面升级（黄勇杰）',
        '屏幕空间体积光 + 水面 SSR/泡沫 + 1080p 性能',
        'raymarch 8 步 + 低画质几何回退；SSR 20 步 + 深度泡沫；p99 frame time 记录，性能保持 98%',
        '完成',
    ),
    (
        '4. 结局表现层 / HUD 终版 / 演示脚本（张洋）',
        '字幕与名单、四档宽度适配、2 + 5 分钟脚本',
        'ending-screen 字幕/名单/本轮数据；HUD/小地图终版；test:game 29 项通过；演示脚本定稿',
        '完成',
    ),
    (
        '5. 技术债清理与音频闭环（吴嘉晔）',
        '删 textureGenerator、法线接入、雨/火盆/脚步、音量记忆、周报',
        '四套墙体接入法线贴图；雨声/火盆/脚步闭环；音量静音本地记忆；第三周周报（答辩 PPT 本期不做）',
        '完成',
    ),
    (
        '6. 集成、性能终测与 v1.0.1 发布（林子涵）',
        '整合第三周 PR、1920×1080 终测、tag / Release / 提交包',
        '整合 #11–#15 与试玩修复；真 GPU 高 52.6 / 52.9 FPS、低 165.1 FPS；v1.0.1 tag、Release 与离线 zip',
        '完成（高画质距 60 略低，见遗留）',
    ),
]

PROBLEMS = [
    '高画质 1920×1080 / DPR 2 实测 Chrome 52.6 / Edge 52.9 FPS，略低于 60 目标；答辩现场按 L 切低画质（165 FPS），或把 DPR 降到 1.5。',
    '稳定帧高画质 draw calls 113，未达 ≤100 目标（低画质 59 已达标）；瓶颈在渲染管线的体积光/Bloom/PBR，而非 B 场景合批。',
    '2 分钟演示录屏尚未录制；按定稿要求答辩 PPT 本期不做，演示脚本已就绪。',
]


def set_cell(cell, text):
    paragraph = cell.paragraphs[0]
    for run in list(paragraph.runs):
        run.text = ''
    if paragraph.runs:
        paragraph.runs[0].text = text
    else:
        paragraph.add_run(text)


def main():
    shutil.copyfile(TEMPLATE, OUTPUT)
    doc = Document(OUTPUT)
    tables = doc.tables
    info = tables[0]
    for row_index, value in INFO.items():
        set_cell(info.rows[row_index].cells[1], value)
    work = tables[1]
    for row_index, values in enumerate(WORK, start=1):
        for column_index, value in enumerate(values):
            set_cell(work.rows[row_index].cells[column_index], value)
    problems = tables[2]
    for row_index, value in enumerate(PROBLEMS, start=1):
        set_cell(problems.rows[row_index].cells[0], value)
    doc.save(OUTPUT)
    print('saved', OUTPUT)


if __name__ == '__main__':
    main()