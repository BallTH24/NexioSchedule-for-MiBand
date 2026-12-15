

import interconnect from '@system.interconnect'
import storage from '@system.storage'
import prompt from '@system.prompt'
import i18n from './i18n'
import schedule from './schedule'
import util from './util'

import exportFile from './export_file'

const PROTOCOL = 'nexio.schedule'

const PROTOCOL_VERSION = 4.2

const CACHE_VERSION = 0

const STORAGE_KEY = 'nexio.schedule.payload.v2'

const ACTION = {
  REPLACE: 'replace',
  CLEAR: 'clear',
  REQUEST: 'request',
  
  EXPORT: 'export',
  CANCEL_CLASS_TODAY: 'cancel_class_today',
  SNOOZE_REMINDER: 'snooze_reminder',
  ACTION_ACK: 'action_ack',
  REPLACE_CHUNK: 'replace_chunk'
}

const PEER_PACKAGE = 'com.haooz.chedule.th'

const listeners = []
let connect = null
let ready = false
let lastError = null
let cachedQuote = ''
let chunkBuffer = { id: '', total: 0, parts: [], received: 0, updatedAt: 0 }

let lastPayload = null

let appliedRev = 0

const REQUEST_MIN_GAP_MS = 15000

const RETRY_DELAY_MS = 4000
const MAX_RETRY = 3

const STALE_MS = 5 * 60 * 1000

const POLL_INTERVAL_MS = 5 * 60 * 1000

const DIAG_MIN_GAP_MS = 20000

const READY_POLL_MAX = 5
const READY_POLL_GAP_MS = 1200

let cachedAt = 0

let cachePending = false

let lastSource = ''
let lastShape = ''
let lastAt = 0

let lastExport = null

let lastRequestAt = 0
let retryTimer = null
let retryCount = 0

let pollTimer = null

let readyPollTimer = null

let connectNotified = false

let diagCode = -1
let diagHint = ''
let lastDiagAt = 0
let langSubscribed = false

function diagHintOf(code) {
  if (code === 0) return ''
  if (code === 204) return i18n.t('diag204')
  if (code === 1001) return i18n.t('diag1001')
  if (code === 1000) return i18n.t('diag1000')
  return code > 0 ? i18n.t('diagOther', { code: code }) : ''
}

function notifyConnected() {
  if (connectNotified) return
  connectNotified = true
  try {
    prompt.showToast({ message: i18n.t('toastConnected'), duration: 2000 })
  } catch (e) {
    console.log('[sync] showToast fail', e)
  }
}

function notify() {
  for (let i = 0; i < listeners.length; i++) {
    try {
      listeners[i]()
    } catch (e) {
      console.log('[sync] listener error', e)
    }
  }
}

function diagnose(force) {
  if (!connect || typeof connect.diagnosis !== 'function') {
    
    diagCode = -1
    diagHint = ''
    return
  }
  const now = Date.now()
  if (!force && now - lastDiagAt < DIAG_MIN_GAP_MS) return
  lastDiagAt = now
  try {
    connect.diagnosis({
      timeout: 3000,
      success: function (data) {
        const code = data && data.status != null ? Number(data.status) : -1
        const changed = code !== diagCode
        diagCode = code
        diagHint = diagHintOf(code)
        console.log('[sync] diagnosis=' + code + ' ' + diagHint)
        
        
        if (xferError) {
          xferError.diagCode = code
          xferError.hint = diagHint
          xferError.lines = buildXferLog(xferError)
          emitXferError()
        }
        
        if (changed) notify()
      },
      fail: function (data, code) {
        console.log('[sync] diagnosis fail ' + code)
        diagCode = -1
        diagHint = ''
      }
    })
  } catch (e) {
    console.log('[sync] diagnosis error', e)
  }
}

function pollReadyState(attempt) {
  if (ready || !connect) return
  if (attempt >= READY_POLL_MAX) return
  if (readyPollTimer) clearTimeout(readyPollTimer)
  readyPollTimer = setTimeout(function () {
    readyPollTimer = null
    if (ready || !connect) return
    const onNotReady = function () {
      pollReadyState(attempt + 1)
    }
    try {
      connect.getReadyState({
        success: function (data) {
          if (data && data.status === 1) {
            ready = true
            diagCode = 0
            diagHint = ''
            console.log('[sync] ready via poll, attempt=' + (attempt + 1))
            notifyConnected()
            requestSync('ready-poll', true)
            startPolling()
          } else {
            onNotReady()
          }
        },
        fail: onNotReady
      })
    } catch (e) {
      onNotReady()
    }
  }, READY_POLL_GAP_MS * (attempt + 1))
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

let parseFailed = false
function parseMessage(raw) {
  if (raw == null) return null
  if (typeof raw === 'string') {
    if (!raw) return null
    try {
      return JSON.parse(raw)
    } catch (e) {
      lastError = 'invalid json'
      parseFailed = true
      return null
    }
  }
  
  
  if (isPlainObject(raw) && raw.protocol == null && raw.data != null) {
    if (typeof raw.data === 'string') return parseMessage(raw.data)
    if (isPlainObject(raw.data)) return parseMessage(raw.data)
  }
  return isPlainObject(raw) ? raw : null
}

function readStoredValue(data) {
  if (data == null) return ''
  if (typeof data === 'string') return data
  if (isPlainObject(data)) {
    if (typeof data.value === 'string') return data.value
    if (typeof data.data === 'string') return data.data
  }
  return ''
}

function normalizeHolidays(list) {
  const out = []
  if (!Array.isArray(list)) return out
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
    if (!isPlainObject(item)) continue
    const start = String(item.start || item.date || '')
    const end = String(item.end || item.endDate || start)
    if (!start) continue
    const type = item.type == null ? 0 : parseInt(item.type, 10)
    const weekday = item.followWeekday == null ? -1 : parseInt(item.followWeekday, 10)
    const week = item.followWeek == null ? -1 : parseInt(item.followWeek, 10)
    out.push({
      start: start,
      end: end || start,
      name: String(item.name || ''),
      type: type === 1 ? 1 : 0,
      
      followDate: String(item.followDate || ''),
      followWeek: isNaN(week) ? -1 : week,
      followWeekday: isNaN(weekday) ? -1 : weekday
    })
  }
  return out
}

function normalizePayload(raw) {
  parseFailed = false
  const parsed = parseMessage(raw)
  if (!parsed) {
    return {
      ok: false,
      error: parseFailed ? 'invalid json' : 'empty payload',
      code: parseFailed ? 'json' : 'empty'
    }
  }
  
  const KNOWN_FIELDS = [
    'protocol', 'version', 'action', 'courses', 'settings', 'times', 'holidays',
    'current_week', 'class_start_time', 'total_weeks', 'schedule_name'
  ]
  const present = []
  const unknownNames = []
  let unknownMore = false
  const parsedKeys = Object.keys(parsed)
  for (let i = 0; i < parsedKeys.length; i++) {
    if (KNOWN_FIELDS.indexOf(parsedKeys[i]) >= 0) {
      present.push(parsedKeys[i])
    } else if (unknownNames.length < 4) {
      unknownNames.push('+' + parsedKeys[i])
    } else {
      unknownMore = true
    }
  }
  const rawFields = present.concat(unknownNames).join(',') + (unknownMore ? ',…' : '')

  const version = parsed.version != null ? Number(parsed.version) : 0

  if (parsed.protocol && parsed.protocol !== PROTOCOL) {
    return {
      ok: false,
      error: 'protocol mismatch: ' + parsed.protocol,
      code: 'protocol',
      version: version
    }
  }

  const action = parsed.action || ACTION.REPLACE
  const holidayList = normalizeHolidays(parsed.holidays)

  if (action === ACTION.CLEAR) {
    return {
      ok: true,
      shape: 'clear [' + rawFields + ']',
      payload: {
        action: ACTION.CLEAR,
        
        sentAt: Number(parsed.sentAt) || 0,
        savedAt: parsed.savedAt || 0,
        quote: parsed.quote || '',
        holidays: holidayList
      }
    }
  }

  
  if (!Array.isArray(parsed.courses)) {
    return {
      ok: false,
      error:
        'v4 full payload required (no courses array; version=' + (parsed.version != null ? parsed.version : '?') +
        ' fields=[' + rawFields + ']). Legacy v1/v2/v3 removed.',
      code: 'no-courses',
      version: version
    }
  }
  if (version !== 4 && version !== 4.1 && version !== 4.2 && version !== PROTOCOL_VERSION && version !== CACHE_VERSION) {
    console.log('[sync] unexpected version ' + version + ', parsing as v4 full schedule')
  }

  const st = isPlainObject(parsed.settings) ? parsed.settings : {}

  return {
    ok: true,
    shape:
      'full [' +
      rawFields +
      '] courses=' +
      parsed.courses.length +
      ' wk=' +
      (st.current_week != null ? st.current_week : '?') +
      '/' +
      (st.total_weeks != null ? st.total_weeks : '?') +
      ' holidays=' +
      holidayList.length,
    payload: {
      action: action,
      
      sentAt: Number(parsed.sentAt) || 0,
      savedAt: parsed.savedAt || 0,
      quote: parsed.quote || '',
      scheduleName: String(parsed.schedule_name || parsed.scheduleName || ''),
      holidays: holidayList,
      courses: parsed.courses,
      settings: st,
      times: isPlainObject(parsed.times) ? parsed.times : {},
      overrides: Array.isArray(parsed.overrides) ? parsed.overrides : []
    }
  }
}

function compactForCache(payload) {
  return {
    protocol: PROTOCOL,
    version: CACHE_VERSION,
    action: payload.action || ACTION.REPLACE,
    
    sentAt: payload.sentAt || 0,
    savedAt: payload.savedAt || Date.now(),
    quote: payload.quote || '',
    scheduleName: payload.scheduleName || '',
    holidays: payload.holidays || [],
    courses: payload.courses || [],
    settings: payload.settings || {},
    times: payload.times || {},
    overrides: payload.overrides || []
  }
}

function weekAtOf(payload) {
  if (!payload) return Date.now()
  return Number(payload.sentAt) > 0
    ? Number(payload.sentAt)
    : payload.savedAt || Date.now()
}

function publishToModule(payload) {
  if (!payload || payload.action === ACTION.CLEAR) {
    exportFile.removeExports(function (r) {
      console.log('[sync] exports removed after clear: ' + (r.err || 'ok'))
    })
    return
  }
  try {
    exportFile.writeSchedule(JSON.stringify(compactForCache(payload)), function (r) {
      if (r.ok) {
        console.log('[sync] exported schedule: ' + (r.path || '(throttled)') + ' ' + r.len + 'B')
      } else {
        console.log('[sync] export schedule failed: ' + r.err)
      }
      lastExport = r
      notify()
    })
  } catch (e) {
    console.log('[sync] export schedule error: ' + e)
  }
  writeRemindSummary(false)
}

const SUMMARY_VERSION = 1

let remindOn = false

let lastSummarySig = ''

function courseStartMs(timeStr, baseDate) {
  if (!timeStr) return 0
  const parts = String(timeStr).split(':')
  if (parts.length < 2) return 0
  const hh = parseInt(parts[0], 10)
  const mm = parseInt(parts[1], 10)
  if (isNaN(hh) || isNaN(mm)) return 0
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate())
  d.setHours(hh, mm, 0, 0)
  return d.getTime()
}

function buildSummaryJson() {
  const now = new Date()
  let list
  try {
    list = schedule.getTodayCourses(now) || []
  } catch (e) {
    return { ok: false, json: '', count: 0, lead: 0, firstAt: 0, firstName: '', err: 'failed to read today courses' }
  }
  let lead = 15
  try {
    const l = schedule.preClassLeadMinutes()
    if (l > 0 && l <= 120) lead = l
  } catch (e) {  }

  const nowMs = now.getTime()
  const classes = []
  for (let i = 0; i < list.length; i++) {
    const c = list[i]
    const at = courseStartMs(c.startTime, now)
    if (at <= 0) continue
    
    if (at <= nowMs) continue
    classes.push({ at: at, name: c.name || '', loc: c.location || '' })
  }
  classes.sort(function (a, b) { return a.at - b.at })

  const obj = { v: SUMMARY_VERSION, exportedAt: nowMs, lead: lead, classes: classes }
  const first = classes.length ? classes[0] : null
  return {
    ok: true,
    json: JSON.stringify(obj),
    count: classes.length,
    lead: lead,
    firstAt: first ? first.at : 0,
    firstName: first ? first.name : '',
    err: ''
  }
}

function writeRemindSummary(force) {
  if (!remindOn && !force) return
  const built = buildSummaryJson()
  if (!built.ok) {
    console.log('[sync] summary build failed: ' + (built.err || ''))
    notify()
    return
  }
  if (!force && built.json === lastSummarySig) return
  lastSummarySig = built.json
  const line = built.count + ' classes' + (built.firstAt > 0
    ? ' | first ' + util.formatClock(new Date(built.firstAt)) + ' ' + built.firstName
    : '') + ' | lead ' + built.lead + 'm'
  try {
    exportFile.writeSummary(built.json, function (r) {
      const okN = (r.okPaths || []).length
      let detail = line
      if (r.ok) {
        detail += '\nwrite ok: ' + (r.okPaths || []).join(' , ')
      } else {
        detail += '\nwrite fail: ' + (r.err || '') + ' [' + (r.failShort || []).join(',') + ']'
      }
      if (!r.ok) console.log('[sync] summary write failed ' + r.err + ' paths=' + (r.failPaths || []).join(','))
      else console.log('[sync] summary written ' + okN + ' paths: ' + (r.okPaths || []).join(','))
      notify()
    }, true)
  } catch (e) {
    console.log('[sync] summary write error: ' + e)
    notify()
  }
}

function setRemindSwitch(on, cb) {  remindOn = !!on
  exportFile.saveRemindSwitch(remindOn, function () {
    if (typeof cb === 'function') cb(remindOn)
  })
  if (remindOn) {
    writeRemindSummary(true)
  }
  notify()
}

function loadRemindSwitch() {
  exportFile.loadRemindSwitch(function (on) {
    remindOn = on
    if (on) writeRemindSummary(false)
    notify()
  })
}

function persist(payload, done) {
  const value = JSON.stringify(compactForCache(payload))
  
  if (!value || value === '{}') {
    if (done) done(null)
    return
  }
  try {
    storage.set({
      key: STORAGE_KEY,
      value: value,
      success: function () {
        cachedAt = payload.savedAt || Date.now()
        publishToModule(payload)
        if (done) done(null)
      },
      fail: function (data, code) {
        lastError = 'storage.set fail ' + code
        
        publishToModule(payload)
        if (done) done(lastError)
      }
    })
  } catch (e) {
    lastError = String(e)
    publishToModule(payload)
    if (done) done(lastError)
  }
}

function applyPayload(payload) {
  cachedQuote = payload.quote || ''
  if (payload.action === ACTION.CLEAR) {
    schedule.clearWeekState()
    schedule.setDayOverrides([])
    schedule.setHolidays([])
    schedule.setQuote(cachedQuote)
    return
  }
  schedule.setFullSchedule({
    courses: payload.courses || [],
    settings: payload.settings || {},
    times: payload.times || {},
    
    
    
    at: weekAtOf(payload)
  })
  schedule.setHolidays(payload.holidays || [])
  schedule.setDayOverrides(payload.overrides || [])
  schedule.setQuote(cachedQuote)
}

function rememberPayload(payload) {
  lastPayload = payload && payload.action !== ACTION.CLEAR ? payload : null
}

function holidaysToPhone(list) {
  const out = []
  for (let i = 0; i < list.length; i++) {
    const h = list[i]
    if (!h) continue
    out.push({
      date: h.start || '',
      endDate: h.end || h.start || '',
      name: h.name || '',
      type: h.type === 1 ? 1 : 0,
      followDate: h.followDate || '',
      followWeek: h.followWeek == null ? -1 : h.followWeek,
      followWeekday: h.followWeekday == null ? -1 : h.followWeekday,
      custom: false
    })
  }
  return out
}

function buildExportMessage() {
  if (!lastPayload) {
    return {
      protocol: PROTOCOL,
      version: PROTOCOL_VERSION,
      action: ACTION.EXPORT,
      ok: false,
      error: 'no_schedule',
      sentAt: Date.now()
    }
  }
  const p = lastPayload
  return {
    protocol: PROTOCOL,
    version: PROTOCOL_VERSION,
    action: ACTION.EXPORT,
    ok: true,
    
    sentAt: Date.now(),
    savedAt: p.savedAt || 0,
    payload: {
      protocol: PROTOCOL,
      version: PROTOCOL_VERSION,
      action: ACTION.REPLACE,
      
      sentAt: p.sentAt || p.savedAt || 0,
      savedAt: p.savedAt || 0,
      schedule_name: p.scheduleName || '',
      settings: p.settings || {},
      times: p.times || {},
      courses: p.courses || [],
      holidays: holidaysToPhone(p.holidays || []),
      overrides: p.overrides || []
    }
  }
}

const exportListeners = []
let exportActive = false
let exportPercent = 0
let exportTicker = null
let exportHideTimer = null

function emitExportState() {
  const st = { active: exportActive, percent: exportPercent }
  for (let i = 0; i < exportListeners.length; i++) {
    try {
      exportListeners[i](st)
    } catch (e) {
      console.log('[sync] export listener error ' + e)
    }
  }
}

function setExportState(active, percent) {
  exportActive = active
  exportPercent = percent
  emitExportState()
}

function beginExportUi() {
  if (exportHideTimer) {
    clearTimeout(exportHideTimer)
    exportHideTimer = null
  }
  if (exportTicker) {
    clearInterval(exportTicker)
    exportTicker = null
  }
  setExportState(true, 6)
  exportTicker = setInterval(function () {
    if (!exportActive || exportPercent >= 88) {
      clearInterval(exportTicker)
      exportTicker = null
      return
    }
    setExportState(true, Math.min(88, exportPercent + 7))
  }, 58)
}

function endExportUi(ok) {
  if (exportTicker) {
    clearInterval(exportTicker)
    exportTicker = null
  }
  setExportState(true, 100)
  exportHideTimer = setTimeout(function () {
    exportHideTimer = null
    setExportState(false, 0)
  }, ok ? 360 : 900)
}

function resetExportUi() {
  if (exportTicker) {
    clearInterval(exportTicker)
    exportTicker = null
  }
  if (exportHideTimer) {
    clearTimeout(exportHideTimer)
    exportHideTimer = null
  }
  if (exportActive) setExportState(false, 0)
}

function onExportState(fn) {
  if (typeof fn !== 'function') {
    return function () {}
  }
  exportListeners.push(fn)
  try {
    fn({ active: exportActive, percent: exportPercent })
  } catch (e) {
    console.log('[sync] export listener error ' + e)
  }
  return function () {
    const idx = exportListeners.indexOf(fn)
    if (idx >= 0) exportListeners.splice(idx, 1)
  }
}

const xferErrorListeners = []

const XFER_LOG_MAX = 5

let xferError = null

let xferErrMuted = ''

function xferClock() {
  const d = new Date()
  const hh = d.getHours() < 10 ? '0' + d.getHours() : '' + d.getHours()
  const mm = d.getMinutes() < 10 ? '0' + d.getMinutes() : '' + d.getMinutes()
  return hh + ':' + mm
}

function xferReasonOf(code) {
  if (code === 'json') return i18n.t('xerrReasonJson')
  if (code === 'empty') return i18n.t('xerrReasonEmpty')
  if (code === 'protocol') return i18n.t('xerrReasonProto')
  if (code === 'no-courses') return i18n.t('xerrReasonNoCourses')
  if (code === 'request') return i18n.t('xerrReasonRequest')
  return ''
}

function xferAdviceOf(code) {
  if (code === 'json' || code === 'empty') return i18n.t('xerrAdviceReopen')
  if (code === 'protocol') return i18n.t('xerrAdviceProto')
  if (code === 'no-courses') return i18n.t('xerrAdviceOld')
  if (code === 'request') return i18n.t('xerrAdviceRequest')
  return ''
}

function buildXferLog(info) {
  const lines = []
  const head = i18n.t(info && info.phase === ACTION.REQUEST ? 'xerrHeadTimeout' : 'xerrHeadPush')
  const ts = (info && info.timeStr) || xferClock()
  lines.push(ts + ' ' + head)
  const code = (info && info.code) || ''
  const reason = xferReasonOf(code)
  if (reason) lines.push(reason)
  if (info && info.version) lines.push(i18n.t('xerrProtoVer', { v: info.version }))
  const hint = info && info.diagCode != null ? diagHintOf(info.diagCode) : ((info && info.hint) || '')
  if (hint) lines.push(hint)
  const advice = xferAdviceOf(code)
  if (advice) lines.push(advice)
  return lines.slice(0, XFER_LOG_MAX)
}

function xferErrorState() {
  return xferError
    ? { active: true, title: i18n.t('xerrTitle'), lines: buildXferLog(xferError), code: xferError.code, phase: xferError.phase }
    : { active: false, title: '', lines: [], code: '', phase: '' }
}

function emitXferError() {
  const st = xferErrorState()
  for (let i = 0; i < xferErrorListeners.length; i++) {
    try {
      xferErrorListeners[i](st)
    } catch (e) {
      console.log('[sync] xfer error listener error ' + e)
    }
  }
}

function reportXferError(info) {
  const phase = (info && info.phase) || 'push'
  const code = (info && info.code) || ''
  const key = phase + '|' + code
  if (xferErrMuted === key) return
  const timeStr = xferClock()
  const entry = {
    key: key,
    phase: phase,
    code: code,
    version: (info && info.version) || 0,
    hint: (info && info.hint) || '',
    diagCode: info && info.diagCode != null ? info.diagCode : diagCode,
    timeStr: timeStr
  }
  entry.lines = buildXferLog(entry)
  xferError = entry
  console.log('[sync] xfer error: ' + xferError.lines.join(' / '))
  emitXferError()
}

function dismissXferError() {
  if (!xferError) return
  xferErrMuted = xferError.key
  xferError = null
  emitXferError()
}

function resolveXferError() {
  xferErrMuted = ''
  if (!xferError) return
  xferError = null
  emitXferError()
}

function onXferError(fn) {
  if (typeof fn !== 'function') {
    return function () {}
  }
  xferErrorListeners.push(fn)
  try {
    fn(xferErrorState())
  } catch (e) {
    console.log('[sync] xfer error listener error ' + e)
  }
  return function () {
    const idx = xferErrorListeners.indexOf(fn)
    if (idx >= 0) xferErrorListeners.splice(idx, 1)
  }
}

function sendToPeer(body) {
  if (!connect) return false
  let settled = false
  let failReason = ''
  function settle(ok, note) {
    if (settled) return
    settled = true
    if (note) {
      lastError = note
      console.log('[sync] ' + note)
    }
    endExportUi(ok)
  }
  try {
    connect.send({
      data: body,
      success: function () {
        console.log('[sync] export sent')
        settle(true)
      },
      fail: function (data, code) {
        failReason = 'export send fail ' + code
        settle(false, failReason)
      }
    })
    
    setTimeout(function () {
      settle(!failReason, failReason)
    }, 600)
    return true
  } catch (e) {
    lastError = 'export send error ' + e
    console.log('[sync] ' + lastError)
    return false
  }
}

function handleExportRequest() {
  
  beginExportUi()
  const body = buildExportMessage()
  if (!body.ok) {
    lastError = body.error
    console.log('[sync] export rejected: ' + body.error)
  }
  if (!sendToPeer(body)) {
    endExportUi(false)
    return { ok: false, error: lastError || 'export send failed' }
  }
  if (!body.ok) return { ok: false, error: body.error }
  const pc = (body.payload.courses || []).length
  const ph = (body.payload.holidays || []).length
  return { ok: true, shape: 'export full courses=' + pc + ' holidays=' + ph }
}

/** Reassemble chunked replace_chunk envelopes sent when payload exceeds single-packet size limits. */
function handleChunkMessage(msg) {
  const transferId = typeof msg.transferId === 'string' ? msg.transferId : ''
  const total = parseInt(msg.total, 10)
  const index = parseInt(msg.index, 10)
  if (!transferId || isNaN(total) || isNaN(index) || total < 1 || total > 64 || index < 0 || index >= total || typeof msg.data !== 'string') {
    return { ok: false, error: 'invalid chunk envelope' }
  }
  const now = Date.now()
  if (chunkBuffer.id !== transferId || chunkBuffer.total !== total || (now - chunkBuffer.updatedAt > 30000)) {
    chunkBuffer = { id: transferId, total: total, parts: [], received: 0, updatedAt: now }
  }
  if (chunkBuffer.parts[index] == null) {
    chunkBuffer.received += 1
  }
  chunkBuffer.parts[index] = msg.data
  chunkBuffer.updatedAt = now
  if (chunkBuffer.received < total) {
    console.log('[sync] chunk ' + chunkBuffer.received + '/' + total + ' id=' + transferId)
    return { ok: true, pending: true, received: chunkBuffer.received, total: total }
  }
  const assembled = chunkBuffer.parts.join('')
  chunkBuffer = { id: '', total: 0, parts: [], received: 0, updatedAt: 0 }
  console.log('[sync] chunk transfer complete id=' + transferId + ' bytes=' + assembled.length)
  return handlePhoneMessage(assembled)
}

function handlePhoneMessage(raw) {
  
  const probe = parseMessage(raw)
  if (probe && probe.action === ACTION.EXPORT) {
    return handleExportRequest()
  }
  if (probe && probe.action === ACTION.ACTION_ACK) {
    return handleActionAck(probe)
  }
  if (probe && probe.action === ACTION.REPLACE_CHUNK) {
    return handleChunkMessage(probe)
  }
  const result = normalizePayload(raw)
  if (!result.ok) {
    lastError = result.error
    console.log('[sync] reject payload:', result.error)
    
    
    reportXferError({ phase: 'push', code: result.code, version: result.version, hint: diagHint })
    return result
  }
  appliedRev += 1
  const rev = appliedRev
  
  result.payload.savedAt = Date.now()
  rememberPayload(result.payload)
  lastSource = 'phone'
  lastShape = result.shape || ''
  lastAt = result.payload.savedAt
  applyPayload(result.payload)
  persist(result.payload, function () {
    if (rev === appliedRev) notify()
  })
  
  resolveXferError()
  notify()
  console.log('[sync] applied rev=' + rev + ' ' + lastShape)
  return { ok: true, shape: lastShape }
}

function handleMessageEvent(evt) {
  if (!evt) return
  
  const raw = evt.data != null ? evt.data : evt
  handlePhoneMessage(raw)
}

function bindConnect() {
  if (!connect) return
  connect.onmessage = handleMessageEvent
  connect.onopen = function (data) {
    ready = true
    lastError = null
    
    diagCode = 0
    diagHint = ''
    console.log('[sync] interconnect open, reconnected=', data && data.isReconnected)
    notifyConnected()
    
    
    
    requestSync('reconnect', true)
    startPolling()
  }
  connect.onclose = function (data) {
    ready = false
    connectNotified = false
    lastError = (data && data.data) || 'closed'
    console.log('[sync] interconnect closed', lastError)
    
    stopPolling()
    
    diagnose(false)
  }
  connect.onerror = function (data) {
    ready = false
    connectNotified = false
    lastError = (data && (data.data || data.code)) || 'error'
    console.log('[sync] interconnect error', lastError)
    stopPolling()
    diagnose(false)
  }
}

function requestSync(reason, force) {
  if (!connect) return
  const now = Date.now()
  if (!force && now - lastRequestAt < REQUEST_MIN_GAP_MS) {
    console.log('[sync] request throttled (' + (reason || 'manual') + ')')
    return
  }
  lastRequestAt = now
  const body = {
    protocol: PROTOCOL,
    version: PROTOCOL_VERSION,
    action: ACTION.REQUEST,
    reason: reason || 'manual',
    sentAt: now
  }
  connect.send({
    data: body,
    success: function () {
      console.log('[sync] request sent (' + body.reason + ')')
      scheduleRetry()
    },
    fail: function (data, code) {
      lastError = 'request fail ' + code
      console.log('[sync] request fail', lastError)
      
      
      if (ready) scheduleRetry()
      diagnose(false)
    }
  })
}

function scheduleRetry() {
  if (retryTimer) return
  const revAtRequest = appliedRev
  const delay = RETRY_DELAY_MS * Math.pow(2, retryCount)
  retryTimer = setTimeout(function () {
    retryTimer = null
    if (appliedRev !== revAtRequest) {
      retryCount = 0
      return
    }
    if (retryCount >= MAX_RETRY) {
      console.log('[sync] retry give up, peer did not respond')
      retryCount = 0
      
      diagnose(true)
      
      
      reportXferError({ phase: ACTION.REQUEST, code: 'request', hint: diagHint })
      return
    }
    retryCount += 1
    requestSync('retry' + retryCount, true)
  }, delay)
}

function ensureFresh(reason) {
  const tag = reason || 'ensure-fresh'
  
  writeRemindSummary(false)
  if (!lastAt || Date.now() - lastAt > STALE_MS) {
    retryCount = 0
    requestSync(tag, true)
    return true
  }
  
  if (!ready) {
    requestSync(tag)
    return true
  }
  return false
}

function handleActionAck(ack) {
  const ok = !!ack.ok
  const target = ack.targetAction || ''
  let msg = ''
  if (ok) {
    if (target === ACTION.SNOOZE_REMINDER) msg = i18n.t('toastSnoozeSent')
    else if (target === ACTION.CANCEL_CLASS_TODAY) msg = i18n.t('toastSkipSent')
  } else {
    msg = i18n.t('toastActionFail', { msg: ack.detail || 'error' })
  }
  if (msg) {
    try {
      prompt.showToast({ message: msg, duration: 2200 })
    } catch (e) {
      console.log('[sync] ack toast fail', e)
    }
  }
  return { ok: ok, shape: 'action_ack:' + target }
}

function sendQuickAction(actionName, payload) {
  if (!connect || !ready) {
    try {
      prompt.showToast({ message: i18n.t('toastNeedPhoneAction'), duration: 2000 })
    } catch (e) {
      // ignore
    }
    return { ok: false, error: 'not_connected' }
  }
  const reqId = 'w-' + Date.now()
  const body = Object.assign({
    protocol: PROTOCOL,
    version: PROTOCOL_VERSION,
    action: actionName,
    reqId: reqId
  }, payload || {})
  try {
    connect.send({
      data: body,
      success: function () {
        console.log('[sync] quick action sent: ' + actionName + ' ' + reqId)
      },
      fail: function (data, code) {
        console.log('[sync] quick action fail: ' + actionName + ' ' + code)
        try {
          prompt.showToast({ message: i18n.t('toastActionFail', { msg: String(code || 'send') }), duration: 2000 })
        } catch (e) {
          // ignore
        }
      }
    })
    return { ok: true, reqId: reqId }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

function sendCancelClassToday(courseId, courseName, dateStr) {
  return sendQuickAction(ACTION.CANCEL_CLASS_TODAY, {
    courseId: courseId || '',
    courseName: courseName || '',
    date: dateStr || ''
  })
}

function sendSnoozeReminder(courseId, courseName, minutes) {
  return sendQuickAction(ACTION.SNOOZE_REMINDER, {
    courseId: courseId || '',
    courseName: courseName || '',
    minutes: minutes || 10
  })
}

function init() {
  
  
  if (connect) return
  i18n.loadSavedLang()
  if (!langSubscribed) {
    langSubscribed = true
    i18n.onLangChange(function () {
      diagHint = diagHintOf(diagCode)
      if (xferError) emitXferError()
      notify()
    })
  }
  loadRemindSwitch()
  
  cachePending = true
  
  
  setTimeout(function () {
    if (cachePending) {
      cachePending = false
      notify()
    }
  }, 1500)
  try {
    storage.get({
      key: STORAGE_KEY,
      success: function (data) {
        cachePending = false
        const raw = readStoredValue(data)
        if (raw && appliedRev === 0) {
          
          const result = normalizePayload(raw)
          if (result.ok) {
            cachedAt = result.payload.savedAt || 0
            lastSource = 'cache'
            lastShape = result.shape || ''
            lastAt = cachedAt
            applyPayload(result.payload)
            
            rememberPayload(result.payload)
            console.log('[sync] cache restored, savedAt=' + cachedAt + ' ' + lastShape)
            
            exportFile.exportFromCache(function (r) {
              if (r.ok) {
                console.log('[sync] cold-start export ok: ' + (r.path || '(throttled)'))
              } else {
                console.log('[sync] cold-start export fail: ' + r.err)
              }
              lastExport = r
            }, true)
          } else {
            lastError = 'cache rejected: ' + result.error
            console.log('[sync] cache rejected:', result.error)
          }
        }
        
        
        notify()
      },
      fail: function (data, code) {
        cachePending = false
        lastError = 'storage.get fail ' + code
        notify()
      }
    })
  } catch (e) {
    cachePending = false
    lastError = String(e)
    notify()
  }

  try {
    connect = interconnect.instance()
    bindConnect()
    connect.getReadyState({
      success: function (data) {
        ready = !!(data && data.status === 1)
        if (ready) {
          
          notifyConnected()
          requestSync('app-open')
          startPolling()
        } else {
          
          
          
          diagnose(true)
          pollReadyState(0)
        }
      },
      fail: function (data, code) {
        lastError = 'getReadyState fail ' + code
        diagnose(true)
        pollReadyState(0)
      }
    })
  } catch (e) {
    lastError = String(e)
    console.log('[sync] init fail', lastError)
  }
}

function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(function () {
    
    requestSync('poll')
  }, POLL_INTERVAL_MS)
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function pausePolling() {
  stopPolling()
}

function resumePolling() {
  if (ready) startPolling()
}

function teardown() {
  stopPolling()
  resetExportUi()
  
  resolveXferError()
  if (readyPollTimer) {
    clearTimeout(readyPollTimer)
    readyPollTimer = null
  }
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  if (connect) {
    try {
      connect.onmessage = null
      connect.onopen = null
      connect.onclose = null
      connect.onerror = null
    } catch (e) {
      // ignore
    }
    connect = null
  }
  ready = false
  
  diagCode = -1
  diagHint = ''
}

function onScheduleChange(fn) {
  if (typeof fn !== 'function') {
    return function () {}
  }
  listeners.push(fn)
  return function () {
    const idx = listeners.indexOf(fn)
    if (idx >= 0) listeners.splice(idx, 1)
  }
}

function getStatus() {
  return {
    ready: ready,
    lastError: lastError,
    peerPackage: PEER_PACKAGE,
    protocol: PROTOCOL,
    version: PROTOCOL_VERSION,
    cachedAt: cachedAt,
    hasCache: cachedAt > 0 || schedule.hasSyncedSchedule(),
    rev: appliedRev,
    lastSource: lastSource,
    lastShape: lastShape,
    lastAt: lastAt,
    
    diagCode: diagCode,
    diagHint: diagHintOf(diagCode),
    
    hasFull: schedule.hasFullSemester(),
    
    canExport: !!lastPayload,
    
    exporting: exportActive,
    
    exportPercent: exportPercent,
    
    xferError: !!xferError,
    
    exportOk: !!(lastExport && lastExport.ok),
    exportPath: (lastExport && lastExport.path) || '',
    exportErr: (lastExport && lastExport.err) || '',
    
    remindOn: remindOn,
    
    writeDir: exportFile.getWriteDir ? exportFile.getWriteDir() : '',
    
    xferErrorLines: xferError ? buildXferLog(xferError) : []
  }
}

export default {
  ACTION: ACTION,
  PROTOCOL: PROTOCOL,
  PROTOCOL_VERSION: PROTOCOL_VERSION,
  PEER_PACKAGE: PEER_PACKAGE,
  init: init,
  teardown: teardown,
  requestSync: requestSync,
  ensureFresh: ensureFresh,
  pausePolling: pausePolling,
  resumePolling: resumePolling,
  diagnose: diagnose,
  handlePhoneMessage: handlePhoneMessage,
  normalizePayload: normalizePayload,
  
  setRemindSwitch: setRemindSwitch,
  loadRemindSwitch: loadRemindSwitch,
  writeRemindSummary: writeRemindSummary,
  
  onScheduleChange: onScheduleChange,
  onExportState: onExportState,
  onXferError: onXferError,
  dismissXferError: dismissXferError,
  sendCancelClassToday: sendCancelClassToday,
  sendSnoozeReminder: sendSnoozeReminder,
  getStatus: getStatus,
  isCachePending: function () { return cachePending }
}
