# =====================================================================
# OBJECT. 个人档案馆 — 容器部署（Koyeb / Render / 任意支持 Dockerfile 的平台）
# 单容器：Node 22 后端 + 已构建的 Vue 前端静态产物
# 数据走 Turso 云库、邮件走 HTTPS API，容器无需持久磁盘
# =====================================================================

# ---------- 阶段 1：构建前端 ----------
FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY OBJECT/client/package.json OBJECT/client/package-lock.json ./OBJECT/client/
RUN cd OBJECT/client && npm ci --no-audit --no-fund
COPY OBJECT/client/ ./OBJECT/client/
RUN cd OBJECT/client && npm run build


# ---------- 阶段 2：运行时 ----------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

# 后端依赖：argon2 / libsql 走 glibc 预编译包，故用 bookworm-slim 而非 alpine
COPY OBJECT/server/package.json OBJECT/server/package-lock.json ./OBJECT/server/
RUN cd OBJECT/server && npm ci --omit=dev --no-audit --no-fund

# 后端源码 + 前端构建产物
# 保持 server/src/../../client/dist 的相对路径，后端才能托管静态页
COPY OBJECT/server/ ./OBJECT/server/
COPY --from=frontend /app/OBJECT/client/dist/ ./OBJECT/client/dist/

EXPOSE 3000
CMD ["node", "OBJECT/server/src/index.js"]
