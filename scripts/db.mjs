#!/usr/bin/env node
// إدارة قاعدة بيانات PostgreSQL المحلية للمشروع (عنقود مستقل داخل .pgdata).
// الاستخدام: node scripts/db.mjs <init|start|stop|status|reset>
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PG_BIN = process.env.PG_BIN || 'C:/Program Files/PostgreSQL/16/bin'
const PORT = process.env.DELIVERIT_PGPORT || '55432'
const HOST = '127.0.0.1'
const USER = 'deliverit'
const PASSWORD = 'deliverit'
const DB = 'deliverit'
const DATA = join(root, '.pgdata')

const bin = (name) => join(PG_BIN, process.platform === 'win32' ? `${name}.exe` : name)

function run(name, args, quiet = false) {
  const result = spawnSync(bin(name), args, {
    stdio: quiet ? 'ignore' : 'inherit',
    env: { ...process.env, PGPASSWORD: PASSWORD },
  })
  return result.status === 0
}

function ready() {
  return spawnSync(bin('pg_isready'), ['-h', HOST, '-p', PORT, '-q'], { stdio: 'ignore' }).status === 0
}

function dbExists() {
  const query = spawnSync(bin('psql'), ['-h', HOST, '-p', PORT, '-U', USER, '-d', 'postgres', '-tAc', `select 1 from pg_database where datname='${DB}'`], {
    env: { ...process.env, PGPASSWORD: PASSWORD },
    encoding: 'utf8',
  })
  return (query.stdout || '').trim() === '1'
}

function start() {
  if (!existsSync(join(DATA, 'PG_VERSION'))) {
    console.error('قاعدة البيانات غير مهيأة. شغّل: npm run db:init')
    process.exit(1)
  }
  if (ready()) {
    console.log(`PostgreSQL يعمل على ${HOST}:${PORT}`)
    return
  }
  if (!run('pg_ctl', ['-D', DATA, '-l', join(DATA, 'server.log'), '-o', `-p ${PORT} -h ${HOST}`, '-w', 'start'], true)) {
    console.error('فشل تشغيل PostgreSQL. راجع .pgdata/server.log')
    process.exit(1)
  }
  console.log(`PostgreSQL يعمل على ${HOST}:${PORT}`)
}

function init() {
  if (existsSync(join(DATA, 'PG_VERSION'))) {
    console.log('عنقود قاعدة البيانات موجود مسبقاً.')
  } else {
    const temp = mkdtempSync(join(tmpdir(), 'deliverit-db-'))
    const pwfile = join(temp, 'pw.txt')
    writeFileSync(pwfile, PASSWORD, 'utf8')
    const ok = run('initdb', ['-D', DATA, '-U', USER, `--pwfile=${pwfile}`, '--auth=scram-sha-256', '-E', 'UTF8', '--locale=C'])
    rmSync(temp, { recursive: true, force: true })
    if (!ok) {
      console.error('فشل تهيئة PostgreSQL.')
      process.exit(1)
    }
  }
  start()
  // انتظر جاهزية الخادم.
  for (let i = 0; i < 30 && !ready(); i += 1) {
    spawnSync(process.execPath, ['-e', 'setTimeout(()=>{}, 200)'])
  }
  if (!dbExists()) {
    if (!run('createdb', ['-h', HOST, '-p', PORT, '-U', USER, '-E', 'UTF8', DB])) {
      console.error('فشل إنشاء قاعدة البيانات.')
      process.exit(1)
    }
    console.log(`أُنشئت قاعدة البيانات ${DB}.`)
  }
  console.log(`جاهز: postgres://${USER}:${PASSWORD}@${HOST}:${PORT}/${DB}`)
}

function stop() {
  if (!existsSync(join(DATA, 'PG_VERSION'))) return
  if (!ready()) {
    console.log('PostgreSQL متوقف أصلاً.')
    return
  }
  run('pg_ctl', ['-D', DATA, '-m', 'fast', '-w', 'stop'], true)
}

function status() {
  if (ready()) {
    console.log(`PostgreSQL يعمل على ${HOST}:${PORT}`)
    return
  }
  console.log('PostgreSQL متوقف.')
  process.exitCode = 1
}

// نسخة احتياطية كاملة بصيغة SQL داخل مجلد backups/.
function backup() {
  if (!ready()) {
    console.error('PostgreSQL متوقف. شغّله أولاً: npm run db:start')
    process.exit(1)
  }
  const dir = join(root, 'backups')
  mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  const file = join(dir, `deliverit-${stamp}.sql`)
  if (!run('pg_dump', ['-h', HOST, '-p', PORT, '-U', USER, '-d', DB, '-f', file])) {
    console.error('فشل النسخ الاحتياطي.')
    process.exit(1)
  }
  console.log(`تم إنشاء نسخة احتياطية: ${file}`)
}

// استعادة نسخة احتياطية: node scripts/db.mjs restore backups/<file>.sql
function restore(file) {
  if (!file) {
    console.error('حدد مسار ملف النسخة: npm run db:restore -- backups/<file>.sql')
    process.exit(1)
  }
  if (!existsSync(file)) {
    console.error(`الملف غير موجود: ${file}`)
    process.exit(1)
  }
  if (!ready()) {
    console.error('PostgreSQL متوقف. شغّله أولاً: npm run db:start')
    process.exit(1)
  }
  if (!run('psql', ['-h', HOST, '-p', PORT, '-U', USER, '-d', DB, '-v', 'ON_ERROR_STOP=1', '-f', file])) {
    console.error('فشلت الاستعادة.')
    process.exit(1)
  }
  console.log('اكتملت الاستعادة.')
}

const action = process.argv[2] || 'start'
if (action === 'init') init()
else if (action === 'start') start()
else if (action === 'stop') stop()
else if (action === 'status') status()
else if (action === 'backup') backup()
else if (action === 'restore') restore(process.argv[3])
else if (action === 'reset') {
  stop()
  rmSync(DATA, { recursive: true, force: true })
  init()
} else {
  console.error('استخدم: init | start | stop | status | backup | restore <file> | reset')
  process.exit(1)
}
