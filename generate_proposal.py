# -*- coding: utf-8 -*-
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml.ns import qn

def set_run_font(run, font_name='仿宋_GB231', font_size=Pt(18), bold=False, color=None):
    run.font.name = font_name
    run._element.rPr.rFonts.set(qn('w:eastAsia'), font_name)
    run.font.size = font_size
    run.font.bold = bold
    if color:
        run.font.color.rgb = color

def add_para(doc, text, font_name='仿宋_GB231', font_size=Pt(18), bold=False,
             align=WD_ALIGN_PARAGRAPH.JUSTIFY, indent=True, space_after=Pt(6)):
    p = doc.add_paragraph()
    run = p.add_run(text)
    set_run_font(run, font_name, font_size, bold)
    p.alignment = align
    pf = p.paragraph_format
    pf.line_spacing_rule = WD_LINE_SPACING.EXACTLY
    pf.line_spacing = Pt(31)
    pf.space_after = space_after
    if indent:
        pf.first_line_indent = Cm(0.74)
    return p

def add_heading(doc, text, level=1):
    if level == 1:
        p = doc.add_paragraph()
        run = p.add_run(text)
        set_run_font(run, '黑体', Pt(18), True)
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        pf = p.paragraph_format
        pf.line_spacing_rule = WD_LINE_SPACING.EXACTLY
        pf.line_spacing = Pt(31)
        pf.space_before = Pt(12)
        pf.space_after = Pt(6)
        pf.first_line_indent = Cm(0)
    else:
        p = doc.add_paragraph()
        run = p.add_run(text)
        set_run_font(run, '仿宋_GB231', Pt(18), True)
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        pf = p.paragraph_format
        pf.line_spacing_rule = WD_LINE_SPACING.EXACTLY
        pf.line_spacing = Pt(31)
        pf.space_before = Pt(6)
        pf.space_after = Pt(6)
        pf.first_line_indent = Cm(0.74)
    return p

def add_bullet(doc, text, bold_prefix=None):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.line_spacing_rule = WD_LINE_SPACING.EXACTLY
    pf.line_spacing = Pt(31)
    pf.space_after = Pt(4)
    pf.first_line_indent = Cm(0.74)
    if bold_prefix:
        r1 = p.add_run(bold_prefix)
        set_run_font(r1, '仿宋_GB231', Pt(18), True)
        r2 = p.add_run(text)
        set_run_font(r2, '仿宋_GB231', Pt(18), False)
    else:
        r = p.add_run(text)
        set_run_font(r, '仿宋_GB231', Pt(18), False)
    return p

# 创建文档
doc = Document()

# 设置默认字体
doc.styles['Normal'].font.name = '仿宋_GB231'
doc.styles['Normal']._element.rPr.rFonts.set(qn('w:eastAsia'), '仿宋_GB231')
doc.styles['Normal'].font.size = Pt(18)

# ==================== 标题 ====================
p = doc.add_paragraph()
run = p.add_run('智债中枢（BondMind）')
set_run_font(run, '黑体', Pt(22), True)
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_after = Pt(6)

p = doc.add_paragraph()
run = p.add_run('债券发行全生命周期智能辅助平台项目方案')
set_run_font(run, '黑体', Pt(18), True)
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_after = Pt(12)

# ==================== 一、总体情况 ====================
add_heading(doc, '一、总体情况', level=1)

add_heading(doc, '（一）背景与痛点', level=2)
add_para(doc, '债券发行是政府、金融机构及企业等发行主体依照法定程序筹措资金的关键融资行为。我国债券市场规模已跃居全球第二，政府债、政策性金融债等利率债券发行频率高、参与主体多、社会影响大，对发行效率、合规风控与信息披露提出了极高要求。')
add_para(doc, '当前债券发行全流程仍面临四大核心痛点：一是跨系统数据割裂，发行前信息披露、招标书、募集说明书、估值数据、投标数据分散于不同业务系统，难以实现统一关联与实时穿透；二是人工审核效率低，发行材料格式繁杂、监管规则更新快，传统人工核验易受主观因素影响，存在漏审错审风险；三是风险预警滞后，发行过程中收益偏差、投标异常等关键风险信号依赖事后统计，难以在事件发生时即时预警，历史上曾出现因期限信息误读导致的"乌龙指"事件；四是系统响应僵化，发行人、承销商的个性化统计与报告需求往往需要经历较长的需求排期与系统迭代，难以满足市场高频变化下的敏捷服务要求。')

add_heading(doc, '（二）目标与创新', level=2)
add_para(doc, '本项目旨在构建"智债中枢"——面向债券发行全生命周期的大模型智能辅助平台，通过金融垂域大模型、RAG 增强知识库、多智能体协同、知识图谱与智能文档解析等技术的深度融合，实现发行材料智能审核、风险实时监测与传导推演、投标数据实时洞察与报告自动生成，推动债券发行从"经验驱动"向"数据智能驱动"跃迁。')
add_para(doc, '核心创新点包括：')
add_bullet(doc, '以国产大模型为核心引擎，融合 RAG 知识库与多智能体协同，覆盖发行前准备、发行中执行、发行后管理三大阶段，形成全生命周期智能服务闭环。', '1. 全生命周期智能辅助：')
add_bullet(doc, '集成实时风险监测与 ABM 多智能体沙盘推演，对收益偏差、投标集中度、异常报价、流动性紧张等关键指标进行分级预警，前移风险防控关口。', '2. 实时风险监测与沙盘推演：')
add_bullet(doc, '构建"发行人—承销商—投资者—债券—底层资产"多维关系图谱，实现发行要素跨文档自动核验与风险传导路径识别。', '3. 知识图谱穿透关联：')
add_bullet(doc, '支持 PDF/Word/Excel/图片等多格式文档的智能解析与 OCR 识别，结合向量化分段与混合检索，实现制度文件与历史案例的精准溯源。', '4. 智能文档解析与知识库溯源：')
add_bullet(doc, '采用 RBAC 权限模型与 JWT 认证，全量操作与 AI 输出留痕审计，支持信创环境与私有化部署，满足金融基础设施合规要求。', '5. 安全可控与信创适配：')

# ==================== 二、总体设计 ====================
add_heading(doc, '二、总体设计', level=1)

add_para(doc, '平台采用分层微服务架构，自下而上分为数据层、服务层、应用层与展示层，形成"数据—智能—应用—展示"的完整技术链路。')

# 架构图（表格模拟）
add_para(doc, '总体架构如下图所示：', indent=True)
table = doc.add_table(rows=4, cols=2)
table.style = 'Table Grid'
table.autofit = True

arch_data = [
    ('展示层', '智能对话门户 · 风险监测大屏 · 沙盘推演看板 · 知识库管理界面 · 发行智能助手工作台'),
    ('应用层', '发行材料智能审核 · 实时风险监测与分级预警 · 沙盘推演引擎 · 知识库检索与溯源 · 多智能体协同 · 智能报告生成'),
    ('服务层', '大模型服务（DeepSeek/Qwen） · RAG 检索增强 · Embedding 向量化 · 多智能体调度 · 文档解析服务 · 规则引擎'),
    ('数据层', '债券发行公开数据 · 监管规则库 · 历史发行案例 · 招标书/募集说明书 · 估值与投标数据 · PostgreSQL + pgvector 向量存储')
]

for i, (layer, content) in enumerate(arch_data):
    row = table.rows[i]
    row.cells[0].text = layer
    row.cells[1].text = content
    for cell in row.cells:
        for p in cell.paragraphs:
            p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.EXACTLY
            p.paragraph_format.line_spacing = Pt(24)
            for r in p.runs:
                set_run_font(r, '仿宋_GB231', Pt(14), False)

add_para(doc, '', space_after=Pt(6))

add_para(doc, '技术选型方面，平台以国产大模型（DeepSeek/Qwen）为智能中枢，采用 RAG 增强检索生成技术融合向量数据库与关键词检索，通过多智能体协同引擎完成复杂发行任务分解与执行；数据层基于 PostgreSQL + pgvector 构建统一向量存储，支持亿级文本分段的高效检索；前端采用 ECharts 实现风险指标与推演结果的可视化呈现。')
add_para(doc, '数据来源涵盖债券市场公开披露数据、发行文件（招标书、募集说明书、信披公告）、监管规则文件、历史发行案例库，以及发行过程中的估值数据与投标行为数据，形成覆盖发行前中后的全链路数据底座。')

# ==================== 三、功能与展示 ====================
add_heading(doc, '三、功能与展示', level=1)

add_para(doc, '平台核心功能按发行全生命周期组织，具体如下：')

add_bullet(doc, '支持招标公告、募集说明书、信披文件等多格式文档的自动解析与关键要素核验，通过 OCR 识别扫描件，自动比对发行要素与监管规则，输出合规风险提示。', '1. 发行材料智能审核：')
add_bullet(doc, '构建收益偏差、投标集中度、异常报价、流动性紧张四大核心指标的实时监测体系，按红/橙/黄三级生成分级预警，支持预警确认与忽略操作。', '2. 实时风险监测大屏：')
add_bullet(doc, '支持利率冲击、信用事件、市场情绪波动等情景的参数化配置与模拟推演，输出基准与推演收益率曲线对比、风险传导路径图、发行结果影响摘要及 AI 生成推演报告。', '3. 沙盘推演引擎：')
add_bullet(doc, '提供文档全量管理、名称模糊搜索、时间范围筛选、分页浏览与溯源查看功能，支持大文件分片上传（>30MB 自动分片）与向量索引加速检索。', '4. 知识库管理与溯源：')
add_bullet(doc, '部署发行筹备、合规审查、市场分析、投标回溯、多券种决策等智能体，通过任务分解与协同推理自动完成复杂发行服务流程。', '5. 多智能体协同工作流：')
add_bullet(doc, '基于自然语言交互提供债券发行专业问答，支持定期报告、发行分析报告、投标策略复盘报告的自动生成与导出。', '6. 智能问答与报告生成：')

add_para(doc, '（演示截图：风险监测大屏、沙盘推演结果对比、知识库管理界面、智能审核结果页，建议各配 1 张）', indent=True)

# ==================== 四、应用价值与落地场景 ====================
add_heading(doc, '四、应用价值与落地场景', level=1)

add_para(doc, '平台适用于政府债、政策性金融债等利率债券的发行全流程，使用对象覆盖发行人、承销商、监管机构及金融基础设施机构。')
add_para(doc, '对发行人而言，平台可显著提升发行材料准备效率与合规水平，降低因人工核验疏漏导致的发行风险；对承销商而言，实时投标数据分析与收益偏差预警可优化投标策略、防范操作风险；对监管机构而言，全链路风险监测与沙盘推演能力可强化对发行市场异常行为与系统性风险的实时感知与前瞻研判。')
add_para(doc, '实现价值体现在四个维度：一是效率提升，发行材料审核与报告生成时间从小时级压缩至分钟级；二是风险前移，由"事后追溯"转向"事前预警、事中干预、事后复盘"；三是决策支持，通过沙盘推演辅助发行窗口选择与定价决策；四是可复制推广，平台采用模块化微服务架构，通过标准化 API 与参数化配置可快速适配银行、证券、保险等多元化金融场景，并支持信创环境与私有化部署。')

# ==================== 五、后续迭代计划 ====================
add_heading(doc, '五、后续迭代计划', level=1)

add_para(doc, '平台后续将按三个阶段持续迭代：')
add_bullet(doc, '接入真实行情数据源（中债估值、交易所行情），完善多券种（企业债、公司债、可转债）适配，优化大模型在专业领域的推理精度。', '近期（1-3 个月）：')
add_bullet(doc, '扩展至信用债发行全流程服务，上线移动端与监管报送接口，引入更多市场参与主体行为数据以提升沙盘推演仿真度。', '中期（3-6 个月）：')
add_bullet(doc, '构建行业级债券发行智能生态，推动平台在银行间市场与交易所市场的规模化应用，形成可复制的金融基础设施智能化升级范式。', '远期（6-12 个月）：')

# 保存
doc.save('智债中枢_债券发行全生命周期智能辅助平台项目方案.docx')
print('方案书已生成: 智债中枢_债券发行全生命周期智能辅助平台项目方案.docx')
