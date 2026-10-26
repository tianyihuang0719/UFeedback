# GitHub 初始化与访问

目标仓库：**https://github.com/tianyihuang0719/UFeedback**，私有，默认分支 main。

## 仓库内容已经准备

- 两个模块独立锁定依赖，统一 Node.js 版本和根目录命令。
- `.env.example`、本地数据库忽略规则、种子地点和私有账号创建命令。
- API 契约、角色目录边界、共享枚举和 AI 初步评估样例。
- CI、PR 模板、feature/bug 模板、starter task 数据。
- CODEOWNERS 目前只有注释示例，没有可用队友账号时不伪造自动审核人。

## 仓库规则

目标设置：仅 Squash 合并、合并后删除功能分支、启用 Issues。目标 main 保护：至少另一人一次批准、四项 CI 通过、分支与 main 同步、讨论已解决、禁止强推和删除。

**初始化实际结果：私有仓库与合并设置已生效；首次四项 CI 全部通过；main 强制保护未启用。** GitHub 保护接口返回 HTTP 403，要求升级 GitHub Pro 或改为公开仓库。仓库继续保持私有，这套审核/检查规则先按团队约定执行。是否采用适合的 Education/Pro 计划由仓库所有者后续决定。

首次 CI：[40278296862](https://github.com/tianyihuang0719/UFeedback/actions/runs/40278296862)。Contract checks、Backend tests、Frontend build、Container build 均为 success。这是构建验证，不代表已经公开部署。

可复查：

```text
gh api repos/tianyihuang0719/UFeedback/branches/main/protection
gh run list --repo tianyihuang0719/UFeedback
```

初始化的实际验证结果及剩余事项记录在 [Setup issue](https://github.com/tianyihuang0719/UFeedback/issues/9)。不要把“配置文件已写好”当作“GitHub 已强制启用”。

## 队友加入

1. 两位队友各自创建 GitHub 账号并提供用户名。
2. 仓库所有者在 Settings → Collaborators 添加，队友接受邀请。
3. 给每人分配 A/B/C 和任务，按 TEAM.md 填写 CODEOWNERS 的实际账号。用户名必须有仓库写权限。
4. 各自在自己电脑 clone、setup、创建本地账号和运行 check。

在邀请被接受前，其他人无法 clone 私有仓库。当前没有队友用户名，因此没有发送邀请或分配具体 assignee。

## 后续协作入口

- Tasks: https://github.com/tianyihuang0719/UFeedback/issues
- Review: https://github.com/tianyihuang0719/UFeedback/pulls
- Checks: https://github.com/tianyihuang0719/UFeedback/actions

日常操作见根目录 CONTRIBUTING.md。推送功能分支只是备份/共享工作；通过 PR 合并后才进入 main，其他人才会在下次 pull main 时拿到。

## 当前开发版本（2026-10-26）

完整应用、零费用部署和三校建筑目录已合入 `main`。之后的 [PR #16](https://github.com/tianyihuang0719/UFeedback/pull/16) 修复了 G10 员工指派筛选，[PR #17](https://github.com/tianyihuang0719/UFeedback/pull/17) 保存了验收结果与证据。旧 PR #11 已被后续实现取代并归档。正式站点为 [UFeedback](https://ufeedback-tianyi.vercel.app/)，从 `main` 部署。

[验收报告版本的 main CI](https://github.com/tianyihuang0719/UFeedback/actions/runs/40328268919) 四项全部通过：46 项后端回归、接口契约、前端构建、部署依赖及原生 PostgreSQL 17 检查。当前检查名称为 Contract checks、Backend tests、Frontend build、Deployment checks；上面的 Container build 仅是初始化历史记录。

最新状态以 [main CI 列表](https://github.com/tianyihuang0719/UFeedback/actions/workflows/ci.yml?query=branch%3Amain)、[PROGRESS.md](PROGRESS.md) 和 [实际验收报告](ACCEPTANCE_RESULTS_2026-10-26.md) 为准。110 项中 105 项通过、5 项未执行，不能标为全量验收完成。仓库维护与文档同步见 [PR #18](https://github.com/tianyihuang0719/UFeedback/pull/18)。

2026-10-26 复核时，仓库协作者仍只有所有者；队友接入后再更新 CODEOWNERS、任务负责人和审核安排。任务列表区分已完成的人工流程与尚待真实模型验证的 AI 工作。
