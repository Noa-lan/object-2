/* ============================================================
   建库建表 + 初始化数据：npm run migrate（SQLite）
   - 幂等：可重复运行，不覆盖已有用户与档案
   - 建表（主键/外键/索引）由 src/sqlite.js 的 initSchema 完成
   - 创建一个演示账号并写入一份演示档案，供答辩现场登录展示
   ============================================================ */
import { db, DB_FILE, initSchema } from '../src/sqlite.js'
import { hashPassword } from '../src/password.js'
import { loadDemoArchive } from './demoArchive.js'

initSchema()
console.log(`SQLite 数据库就绪：${DB_FILE}`)

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
console.log(`当前共 ${tables.length} 张表：`)
for (const t of tables) console.log(`  · ${t.name}`)

const required = ['users', 'sessions', 'email_codes', 'reset_tokens', 'private_collections', 'archives']
const names = new Set(tables.map(t => t.name))
const missing = required.filter(t => !names.has(t))
if (missing.length) {
  console.error(`缺少必需的表：${missing.join(', ')}`)
  process.exitCode = 1
} else {
  console.log('必需的表全部就位。')
}

/* ---------- 演示账号（答辩用） ---------- */
const DEMO_EMAIL = process.env.DEMO_EMAIL || 'demo@object.space'
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Object2026'
const DEMO_NAME = '林间'

const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_EMAIL)
let demoId
if (existing) {
  demoId = existing.id
  console.log(`演示账号已存在：${DEMO_EMAIL}（未改动其数据）`)
} else {
  const ts = new Date().toISOString()
  const passwordHash = await hashPassword(DEMO_PASSWORD)
  const info = db.prepare(`INSERT INTO users(email,passwordHash,username,displayName,bio,location,emailVerified,createdAt,updatedAt)
    VALUES(?,?,?,?,?,?,1,?,?)`).run(DEMO_EMAIL, passwordHash, '@demo.lin', DEMO_NAME,
    '收集安静的画面、很长的电影，和那些总会再回去的地方。', '上海', ts, ts)
  demoId = Number(info.lastInsertRowid)
  console.log(`已创建演示账号：${DEMO_EMAIL} / ${DEMO_PASSWORD}`)
}

/* ---------- 演示档案（仅在该账号还没有档案时写入） ---------- */
const hasArchive = db.prepare('SELECT 1 FROM archives WHERE userId = ?').get(demoId)
if (!hasArchive) {
  const demo = await loadDemoArchive()
  const cols = ['objects', 'collections', 'exhibitions', 'memories', 'tags', 'activity']
  db.prepare(`INSERT INTO archives(userId,objects,collections,exhibitions,memories,tags,activity,updatedAt)
    VALUES(?,?,?,?,?,?,?,?)`).run(
    String(demoId), ...cols.map(k => JSON.stringify(demo[k] || [])), new Date().toISOString()
  )
  console.log(`已写入演示档案：${demo.objects.length} 件物件 / ${demo.collections.length} 个清单 / ${demo.exhibitions.length} 个展览`)
} else {
  console.log('演示档案已存在，跳过（不覆盖用户改动）')
}

console.log('\n迁移完成。启动服务：npm run dev')
