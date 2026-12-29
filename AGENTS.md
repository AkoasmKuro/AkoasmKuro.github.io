# Akoasm 网站维护

和管理员用中文沟通，站点界面和导航使用英文。数学专业课程归入 math，跨专业选修归入 electives。原文可用中文或英文。网站专用目录以外的更改须先询问管理员。使用 GitHub 插件核实账号 AkoasmKuro，目标仅为 AkoasmKuro/AkoasmKuro.github.io。浏览器优先 Chrome。

## 收件与整理

管理员只需给出原始文件、课程信息和发布要求。按本次指令拷贝资料到 workspace/inbox/课程名，保留原件。整个 workspace 是私有工作区，禁止提交。使用 Python 3.11+ 和 _ops/requirements.txt 所列依赖。采用 Codex 自带 Python 时可从 node.exe 所在目录相对定位 ../../python/python.exe。建议用 -X utf8 -B 参数。

1. 运行 python _ops/library.py ingest。检查 workspace/inventory.json 和 pending。相同文件按 SHA-256 去重，别名保留，内容变化产生新版本。workspace/sources/摘要 内保存逐页或逐段文本、图片和 coverage.json。Word 按段落及表格编号，PPTX 按张、PDF 按页。旧式 .ppt 和 .doc、加密文件等需另行处理，向管理员说明。
2. 读取文字并结合原始视觉材料整理。逐张核实照片、复杂版式、公式和表格。手写页用视觉识别，低置信字句和有冲突的推导向管理员集中确认。保留讲号、完整条件、结论、推导、教师补充和文献页码。合并重复内容，缺讲保持缺号。禁止根据空标题编写课程内容。
3. 为新文章执行 python _ops/library.py new 稳定编号。一个编号对应一个页面，后续更新同一份草稿，保留原编号和首发日期，差异合并并写 revised_on。填写 workspace/drafts/编号/meta.json 和 body.md。sources 保存原始文件摘要数组。为每个来源单元填写 target（编号和小节）或 skip_reason，核对后才把 review 置为 false。私人路径、审核表和原稿只留本地。
4. 元数据填写 title、course、area、kind（note 或 textbook）、chapter（非负整数）、topics、lang（zh-CN 或 en）。正文从二级标题开始，三级为子节。推荐 Markdown 表格、脚注、分行的双美元公式及行内单美元。可以用带 markdown="1" 属性的 div.theorem、div.definition、div.example 和 details。图片使用 ![图注](images/文件名.png)。审核过可公开的附件命名 book.pdf，pdf 字段填写 book.pdf。教材未获公开许可时只发布已授权的摘要、引文或官方链接。站内搜索覆盖笔记正文与元数据，不自动索引 PDF 全文。
5. 依据管理员的发布要求核实本次内容后将 approved 设为 true，执行 python _ops/library.py export 编号。查看 workspace/export/编号/publish.json 的精确文件清单。重新修改草稿时先恢复待审状态。公开仓库中只放最终稿。重新生成时核对旧附件和受影响链接，不自动删除原件。

## 校验与发布

执行 python _ops/check.py、node --check app.js 和 node --check plates.js。用隔离工作目录做临时验证，样例永不进入公开树。正文 ID 对应 /#/read/编号。检查中文、宽表、公式、目录、移动端以及下载。网站由 GitHub Pages 自带 Jekyll 编译 catalog.json，自动生成课程分组、筛选、归档及上下篇。

通过 GitHub 插件拉取最新 main 树，比较待改文件并保留远程新改动。用 create_blob 上传二进制，create_tree 载入精确文件清单并继承当前树，create_commit 引用当前父提交，update_ref 非强制更新 main。大附件超过插件限制时先解决传输方式。检查 pages build and deployment 对应提交成功，并验证线上索引、文章及附件。构建失败时先定位日志修复，需回退时基于最新分支新增恢复提交。避免强推和全目录上传。

首次个人介绍由管理员提供后增加 About 页面，未提供资料前保留简洁的站点和 GitHub 入口。
