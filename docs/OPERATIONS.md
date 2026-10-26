# 本地运行、演示与数据操作

## 日常

从根目录运行 `npm run setup` 后 `npm run dev`。端口 5173 是前端，3001 是 API。前端热更新；后端修改后重启，或单独使用 dev:backend watch 模式。

已有数据库会按版本升级，不能通过删除数据库来“解决”迁移。每人本地数据与配置独立，不随 Git 同步。

## 演示

参考根 README 设置临时 DEMO_PASSWORD，然后 `npm run demo`。示例账号是 admin@demo.test、student@demo.test、facilities@demo.test、dining@demo.test，密码由操作者设置。报告带 Demo 前缀，标签为人工样例，不冒充 AI 结果。

浏览器验收使用独立测试数据库与合成账号，不会把测试凭据提交到 Git。正式数据与演示数据应分开保存。

## 备份

```text
npm run backup
```

会在 backend/data/backups 下创建新目录，使用 SQLite backup API 取得一致数据库快照，再复制该快照引用的照片，最后写 manifest。不会覆盖已有目录。邮件预览无需作为业务数据备份；数据库本身包含隐私数据，备份应受访问控制。

```text
npm run verify-backup -- ./data/backups/<snapshot-directory>
```

根命令转发到 backend，因此相对路径以 backend 为基准。校验数据库完整性、照片清单和文件大小。

## 恢复

恢复是运维操作，不在运行中的服务里直接覆盖数据库：

1. 先验证快照，并停止 API，确认没有进程继续写数据库。
2. 为当前完整数据目录保留一份可恢复副本。
3. 将快照中的 ufeedback.sqlite 与 uploads 放到一个新的数据目录，保持二者对应。
4. 把 DATABASE_PATH 和 UPLOAD_DIR 指向该新目录，再启动服务。
5. 验证登录、报告、工单、照片和状态；失败时停机并切回旧目录。

不要只覆盖运行中数据库的主文件而遗漏 WAL。不要在验证成功前删除旧数据目录。备份不会自动创建异地副本，需要部署后配置保存位置。

## 单实例容器

先复制并配置 backend/.env，再从根目录运行：

```text
docker compose up --build -d
docker compose exec app node src/cli.js seed
docker compose exec app node src/cli.js create-user --email admin@example.test --name Admin --role admin
```

Compose 绑定宿主机 127.0.0.1:3001，供 HTTPS 反向代理使用，持久化卷挂载 /app/data。公网部署前更新 PUBLIC_APP_URL、CORS_ORIGINS、SSO 回调和代理设置。没有外部资源时不代表已经上线。

## 失败与限制

- AI 未配置或失败：报告保留，人工复核可用；不伪造 AI 分类或工单。
- 已执行工单后的模型确认失败：保留工单和审计，记录确认失败，不自动撤销维修任务。
- 邮件默认只预览；SMTP 发送必须在明确的测试收件名单内。
- OIDC 校验或声明不匹配：拒绝登录；本地账号仍可用。
- SQLite 方案只运行一个 API 实例。多实例/无持久磁盘平台需要重新设计存储与队列。
