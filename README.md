# ApplyTrack

AI Internship and Job Application Assistant

ApplyTrack 是一个课程 Web 应用项目，帮助大学生和应届毕业生集中管理实习及工作申请，并准备面试。

## 当前状态

- 已选定项目主题，并完成 Module 1 的英文初步项目想法。
- 初步想法正文为 130 个英文单词。
- Word 文件中的团队成员姓名仍需补充；课程要求每组 2–3 名学生，推荐 3 人。
- 当前只有项目文档，应用程序尚未开始实现，技术栈尚未确定。
- 后续以本目录作为项目主目录。

## 项目文件

```text
applytrack/
  README.md       项目说明与当前进度
  AGENTS.md       后续协作约定
  .gitignore      本地临时文件与敏感配置的忽略规则
  outputs/        作业文档和其他可交付文件
  work/           文档生成脚本和预览等临时材料
```

现有文档：`outputs/ApplyTrack_Initial_Project_Idea.docx`。

## 初步范围

用户可以记录公司与岗位、保存职位描述、更新申请状态，并查看面试日期。AI 可以分析已保存的职位描述，提取关键技能并生成面试练习题。

简单的工具调用场景：用户要求准备某场面试时，AI 调用后端功能读取相应申请记录，生成准备清单，并将用户选择的任务保存到待办事项中。

这仍是初步方向。具体功能和技术选择随后续课程要求细化。

## 下一步

- [ ] 补齐团队成员完整姓名，并确认 Canvas 项目分组。
- [ ] 根据 Module 2 作业要求完善项目提案与范围。
- [ ] 确认课程要求的技术栈与最小可演示流程。
- [ ] 实现申请记录的新增、查看、编辑与删除。
- [ ] 增加面试日期和准备任务管理。
- [ ] 接入 AI 分析与一个完整的工具调用流程。
- [ ] 验证核心流程并准备课程演示。

## 已完成的初步项目想法

We are considering ApplyTrack, a web application that helps college students and recent graduates organize internship and job applications. Users could record companies and positions, save job descriptions, track application status, and view upcoming interviews in one place. The application would address the difficulty of keeping track of multiple opportunities and remembering what to prepare for each interview. An AI assistant could analyze a saved job description to identify key skills and generate relevant practice questions. It could also use simple tools to retrieve an application record and add interview preparation tasks to the user's checklist. For example, a user could ask the assistant to create a preparation checklist for an upcoming interview. Our initial focus would be application tracking and interview preparation, with features refined as the course progresses.

## 本地资料来源

现有资料从 `C:\Users\tiany\Documents\Codex\2026-10-11\overview-by-the-end-of-module` 整理而来，复制后已核对文件校验值。原聊天目录中的文件保留，便于访问此前的附件链接；后续修改以本项目目录为准。
