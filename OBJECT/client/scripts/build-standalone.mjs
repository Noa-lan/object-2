/* ============================================================
   生成「双击即可打开」的离线演示版（无需服务器、无需部署）
   输出目录：C:/Users/Admin/Desktop/OBJECT物件档案馆_离线演示/
     - index.html  相对路径引用资源
     - app.js      单 bundle（无 ESM import），普通 script 加载
     - style.css
     - images/ fonts/（从 dist-offline 复制）
   注入离线 shim：拦截 /api，用内置演示数据应答，双击即可浏览完整档案馆。
   注意：不用 data URI 内联，避免超长行与转义陷阱；相对路径在 file:// 下可正常加载。
   ============================================================ */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CLIENT = path.resolve(HERE, '..')
const OUT_DIR = path.join(CLIENT, 'dist-offline')
const DEST = 'C:/Users/Admin/Desktop/OBJECT物件档案馆_离线演示'

const read = (p) => fs.readFileSync(p, 'utf8')
const find = (dir, ext) => fs.readdirSync(dir).find(f => f.endsWith(ext))

let html = read(path.join(OUT_DIR, 'index.html'))
let js = read(path.join(OUT_DIR, 'assets', find(path.join(OUT_DIR, 'assets'), '.js')))
let css = read(path.join(OUT_DIR, 'assets', find(path.join(OUT_DIR, 'assets'), '.css')))

/* ---------- 1. 首次登录为空档案，不预置任何示例 ---------- */
const demoUser = {
  id: 1, email: 'demo@object.space', displayName: '林间', username: '@demo.lin',
  avatar: './images/avatar.jpg', bio: '',
  location: '', emailVerified: true, isAdmin: true, createdAt: '2024-03-01T00:00:00.000Z'
}
// 空档案起步；页面自带空状态引导，用户可自行添加内容
const safeArchive = {
  objects: [], collections: [], exhibitions: [], memories: [], tags: [], activity: []
}

const payload = JSON.stringify({ demoUser, archive: safeArchive })
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--')

const shim = `
<script>
(function () {
  var DATA = ${payload};
  var profile = Object.assign({}, DATA.demoUser);
  // 离线演示也把档案留在浏览器里：上传的音频与展览配乐刷新后仍然在
  var LS_KEY = 'object.offline.archive';
  try {
    var saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (saved) for (var k in DATA.archive) if (Array.isArray(saved[k])) DATA.archive[k] = saved[k];
  } catch (e) {}
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(DATA.archive)); } catch (e) {} }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (url.indexOf('/api/') === -1) return Promise.resolve(new Response('', { status: 200 }));
    var p = url.split('?')[0];
    var method = (init && init.method) || 'GET';
    var body = {}; try { body = JSON.parse((init && init.body) || '{}'); } catch (e) {}
    function json(b, s) { return new Response(JSON.stringify(b), { status: s || 200, headers: { 'Content-Type': 'application/json' } }); }
    if (p === '/api/auth/me') return Promise.resolve(json({ user: profile }));
    if (p === '/api/auth/config') return Promise.resolve(json({ emailAuth: true, devExpose: true, mailChannel: 'offline', passwordMin: 8, passwordMax: 72 }));
    if (p === '/api/auth/login') return Promise.resolve(json({ user: profile }));
    if (p === '/api/auth/profile' && method === 'PATCH') { Object.assign(profile, body); return Promise.resolve(json({ user: profile })); }
    if (p === '/api/auth/logout') return Promise.resolve(json({ ok: true }));
    if (/^\\/api\\/auth\\/(register|send-code|verify-email|forgot-password|reset-password)$/.test(p)) return Promise.resolve(json({ ok: true, user: profile, devCode: '000000' }));
    if (p === '/api/archive' && method === 'GET') return Promise.resolve(json(DATA.archive));
    if (p === '/api/archive' && (method === 'PUT' || method === 'POST')) {
      if (body && typeof body === 'object') for (var k in DATA.archive) if (Array.isArray(body[k])) DATA.archive[k] = body[k];
      persist();
      return Promise.resolve(json({ ok: true, saved: true }));
    }
    if (p.indexOf('/api/archive/') === 0) return Promise.resolve(json({ items: [], total: 0, ok: true }));
    // 离线演示没有真实模型服务：自检接口明确标记 offline，前端据此走内置人格引擎
    if (p === '/api/health') return Promise.resolve(json({ ok: true, deepseek: 'offline', storage: 'offline' }));
    if (p === '/api/ai/settings') return Promise.resolve(json({ ok: false }, 404));
    if (p === '/api/ai/chat') {
      var q = (body.message || '').trim();
      var a = /留白|静室|社区/.test(q) ? '留白是个慢一点的公共空间，想法不需要答案，放在那里就好。'
        : /展览|标题|排版/.test(q) ? '展览最动人的往往不是收了多少件，而是先后顺序。试着把最安静的一件放在最后。'
        : /清单|分类|整理/.test(q) ? '一件东西属于哪个清单，其实是在说你当时为什么想留住它。分类不必太严谨。'
        : '记下了。这件事值得单独放一格，而不是被塞进某个分类里。';
      var s = 'data: ' + JSON.stringify({ delta: a }) + '\\n\\n' + 'data: ' + JSON.stringify({ done: true }) + '\\n\\n';
      return Promise.resolve(new Response(s, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    }
    if (p.indexOf('/api/community/') === 0) return Promise.resolve(new Response('data: {}\\n\\n', { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    // 交友/管理员接口：离线版的数据都在前端本地 store，这里只给一致的成功形状
    if (p === '/api/social/me') return Promise.resolve(json({ isAdmin: true, adminCount: 1, userId: 1 }));
    if (p.indexOf('/api/social/') === 0) return Promise.resolve(json({ items: [], ok: true }));
    if (p === '/api/admin/overview') return Promise.resolve(json({ users: 1, posts: 0, pending: 0, reports: 0, follows: 0, messages: 0, banned: 0, log: [] }));
    if (p.indexOf('/api/admin/') === 0) return Promise.resolve(json({ items: [], ok: true }));
    return Promise.resolve(json({ ok: true }));
  };
})();
</script>
`

/* ---------- 2. 资源路径：绝对路径 → 相对路径 ---------- */
js = js.replace(/["']\/images\//g, m => m[0] + './images/')
js = js.replace(/["']\/fonts\//g, m => m[0] + './fonts/')
// 模板字符串形式：`/images/${n}.jpg` → `./images/${n}.jpg`（file:// 下必须相对路径）
js = js.replace(/`\/images\//g, '`./images/')
js = js.replace(/`\/fonts\//g, '`./fonts/')
css = css.replace(/\/images\//g, './images/').replace(/\/fonts\//g, './fonts/')

/* ---------- 3. 改写 HTML ---------- */
html = html.replace(/<script type="module"[^>]*><\/script>/, '')
html = html.replace(/<link rel="stylesheet"[^>]*>/, '')
html = html.replace('</head>', `${shim}\n<link rel="stylesheet" href="./style.css">\n</head>`)
html = html.replace('</body>', `<script src="./app.js"></script>\n</body>`)

/* ---------- 4. 写出 ---------- */
fs.mkdirSync(DEST, { recursive: true })
fs.writeFileSync(path.join(DEST, 'index.html'), html, 'utf8')
fs.writeFileSync(path.join(DEST, 'app.js'), js, 'utf8')
fs.writeFileSync(path.join(DEST, 'style.css'), css, 'utf8')
console.log('已生成离线演示目录：' + DEST)
console.log('总大小：' + (fs.readdirSync(DEST).reduce((n, f) => {
  const st = fs.statSync(path.join(DEST, f)); return n + (st.isDirectory() ? 1 : st.size / 1048576)
}, 0)).toFixed(2) + ' MB（另含 images/fonts 子目录）')
