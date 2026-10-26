# 数据操作

## 本地升级

`npm run setup` 保留旧 SQLite 文件，将数据导入独立的 `backend/data/postgres`。新版本使用异步 PostgreSQL；本地 PGlite 与云端 pg 驱动执行同一套 SQL。迁移 003 增加学校、用户名、恢复码和共享限流表，并对 public 表启用 RLS。后端数据库角色负责服务端 SQL；浏览器没有数据库凭据。

迁移 005 将可选学校收敛到三个 UW 校区，并以官方地图建筑替换旧房间/演示地点。已有地点行仅停用，反馈、照片、追踪和历史仍保留。先备份并校验，再运行云端 prepare:cloud；Vercel 正式入口不会自动执行迁移。运行中的本地后端需重启以应用迁移。新二维码从 Location QR codes 按学校搜索、分页下载或打印当前页。

旧账号密码保持有效，用户名由原邮箱前缀生成，冲突加数字。映射仅写入忽略的 `backend/data/legacy-accounts.json`。原 SQLite 和图片不删除。导入仅允许空用户/报告目标，全部记录在一个事务中写入；失败会回滚。旧邮件/身份数据仅为迁移保留，不提供在线发送或 NetID 登录。

## 快照和恢复

停止写入或安排维护窗口后：

```text
npm run backup
npm run verify-backup -- backend/data/backups/<snapshot>
npm --prefix backend run restore -- <absolute-snapshot-path>
```

快照包含 data.json、私有照片和 SHA-256 manifest。包含密码哈希、会话和私有报告，必须放在本地受限目录，不上传 GitHub。验证校验和后，恢复命令仅写入空数据库；照片不覆盖现有对象，失败会尝试清理本次新上传的照片。跨数据库和对象存储没有分布式事务；若网络在清理时中断，应核对孤立文件。

云端备份前配置 DATABASE_URL、STORAGE_PROVIDER=supabase 和服务端存储凭据。恢复前确认目标 DATABASE_URL，使用独立空数据库及空私有 bucket。首次上线若迁移旧数据，应在创建管理员前恢复。已有管理员时先决定保留哪套数据，不要清库绕过保护。

Supabase Free 不提供本项目所需的自动备份保障；每次重要演示和大改前手动导出一份，在本地保存。迁移只在 setup/prepare:cloud 时运行，不在每次 Vercel 冷启动时执行。

## 排障

- `SETUP_REQUIRED`：核对 Vercel 环境变量、数据库迁移和私有 bucket 配置。
- 照片 413：每张必须小于 3 MB；最多三张。
- 429：等待 Retry-After。限流在数据库中共享，重部署不会清空。
- 登录不了：用户名与原邮箱不同，核对本地迁移映射。新账号使用保存的恢复码；已登录可在 Account 更换恢复码。
- 学校选错：学校归属不允许随意改动。注册正确学校的新账号；跨学校转移已有记录需要单独设计迁移。
- Supabase 暂停：到控制台恢复，重新执行健康与核心流程验收。
