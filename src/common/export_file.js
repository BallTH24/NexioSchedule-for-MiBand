
import storage from '@system.storage'

const STORAGE_KEY = 'nexio.schedule.payload.v2'

const REMIND_KEY = 'nexio_alert_remind_on'

const SCHEDULE_URIS = [
  'internal://files/nexio_schedule.json',
  'internal://cache/nexio_schedule.json',
  '/data/app/files/com.haooz.chedule.th/files/nexio_schedule.json',
  '/data/app/com.haooz.chedule.th/files/nexio_schedule.json',
  '/data/quickapp/files/com.haooz.chedule.th/files/nexio_schedule.json',
  '/data/nexio_schedule.json'
]

const SUMMARY_URIS = [
  'internal://files/nexio_alert_summary.json',
  'internal://cache/nexio_alert_summary.json',
  '/data/app/files/com.haooz.chedule.th/files/nexio_alert_summary.json',
  '/data/app/com.haooz.chedule.th/files/nexio_alert_summary.json',
  '/data/quickapp/files/com.haooz.chedule.th/files/nexio_alert_summary.json',
  '/data/nexio_alert_summary.json'
]

const SCHEDULE_GAP_MS = 60 * 1000

let lastScheduleAt = 0
let lastScheduleSig = ''
let lastResult = { ok: false, path: '', len: 0, at: 0, err: 'not exported yet', okPaths: [], failPaths: [] }

function fileApi() {
  try {
    // eslint-disable-next-line global-require
    return require('@system.file')
  } catch (e) {
    return null
  }
}

function shortUri(uri) {
  if (!uri) return ''
  if (uri.indexOf('internal://files') === 0) return 'files'
  if (uri.indexOf('internal://cache') === 0) return 'cache'
  if (uri.indexOf('/data/app/files/') === 0) return 'app/files'
  if (uri.indexOf('/data/app/com.haooz.chedule.th') === 0) return 'app/pkg'
  if (uri.indexOf('/data/quickapp/files') === 0) return 'qa/files'
  if (uri.indexOf('/data/quickapp/app') === 0) return 'qa/app'
  if (uri.indexOf('/data/') === 0) return 'data'
  return uri
}

let writeDir = ''

/** 'internal://files/a.json' -> 'internal://files'；'/data/x/y/a.json' -> '/data/x/y' */
function dirOf(uri) {
  if (!uri) return ''
  const i = uri.lastIndexOf('/')
  if (i <= 0) return ''
  
  if (uri.indexOf('internal://') === 0) {
    return i > 9 ? uri.substring(0, i) : uri
  }
  return uri.substring(0, i)
}

function writeAll(uris, index, text, cb, okPaths, failPaths) {
  const api = fileApi()
  if (!api || typeof api.writeText !== 'function') {
    cb({ ok: false, okPaths: okPaths, failPaths: failPaths, err: 'no writeText' })
    return
  }
  if (index >= uris.length) {
    
    if (okPaths.length) writeDir = dirOf(okPaths[0])
    cb({
      ok: okPaths.length > 0,
      path: okPaths.length ? okPaths[0] : '',
      okPaths: okPaths,
      okShort: okPaths.map(shortUri),
      failShort: failPaths.map(function (p) { return shortUri(p.split('(')[0]) }),
      failPaths: failPaths,
      err: okPaths.length ? '' : 'all write paths failed'
    })
    return
  }
  const uri = uris[index]
  try {
    api.writeText({
      uri: uri,
      text: text,
      success: function () {
        okPaths.push(uri)
        writeAll(uris, index + 1, text, cb, okPaths, failPaths)
      },
      fail: function (data, code) {
        failPaths.push(uri + '(' + code + ')')
        writeAll(uris, index + 1, text, cb, okPaths, failPaths)
      }
    })
  } catch (e) {
    failPaths.push(uri + '(throw)')
    writeAll(uris, index + 1, text, cb, okPaths, failPaths)
  }
}

function finish(cb, result, extra) {
  lastResult = result
  if (typeof cb === 'function') cb(result)
  return result
}

function writeSchedule(payloadJson, cb, force) {
  const now = Date.now()
  if (!payloadJson) {
    finish(cb, { ok: false, path: '', len: 0, at: now, err: 'no schedule to export', okPaths: [], failPaths: [] })
    return
  }
  if (!force && lastScheduleAt > 0 && now - lastScheduleAt < SCHEDULE_GAP_MS && payloadJson === lastScheduleSig) {
    finish(cb, { ok: true, path: lastResult.path, len: lastResult.len, at: lastResult.at, err: 'throttled', okPaths: lastResult.okPaths || [], failPaths: [] })
    return
  }
  lastScheduleAt = now
  lastScheduleSig = payloadJson
  const text = '{"exportedAt":' + now + ',"payload":' + payloadJson + '}'
  writeAll(SCHEDULE_URIS, 0, text, function (r) {
    r.len = text.length
    r.at = now
    finish(cb, r)
  }, [], [])
}

function writeSummary(summaryJson, cb, force) {
  const now = Date.now()
  if (!summaryJson) {
    finish(cb, { ok: false, path: '', len: 0, at: now, err: 'empty summary', okPaths: [], failPaths: [] })
    return
  }
  writeAll(SUMMARY_URIS, 0, summaryJson, function (r) {
    r.len = summaryJson.length
    r.at = now
    finish(cb, r)
  }, [], [])
}

function removeExports(cb) {
  const api = fileApi()
  if (!api || typeof api['delete'] !== 'function') {
    finish(cb, { ok: false, path: '', len: 0, at: Date.now(), err: 'no delete', okPaths: [], failPaths: [] })
    return
  }
  const all = SCHEDULE_URIS.concat(SUMMARY_URIS)
  const okPaths = []
  const failPaths = []
  let left = all.length
  for (let i = 0; i < all.length; i++) {
    const uri = all[i]
    try {
      api['delete']({
        uri: uri,
        success: function () { okPaths.push(uri); done() },
        fail: function () { failPaths.push(uri); done() }
      })
    } catch (e) {
      failPaths.push(uri + '(throw)')
      done()
    }
  }
  function done() {
    left -= 1
    if (left > 0) return
    finish(cb, { ok: true, path: '', len: 0, at: Date.now(), err: '', okPaths: okPaths, failPaths: failPaths })
  }
}

function exportFromCache(cb, force) {
  try {
    storage.get({
      key: STORAGE_KEY,
      success: function (data) {
        let value = data
        if (value && typeof value === 'object') {
          if (value.value != null) value = value.value
          else if (value.data != null) value = value.data
        }
        writeSchedule(typeof value === 'string' ? value : '', cb, force)
      },
      fail: function (data, code) {
        finish(cb, { ok: false, path: '', len: 0, at: Date.now(), err: 'cache read failed code=' + code, okPaths: [], failPaths: [] })
      }
    })
  } catch (e) {
    finish(cb, { ok: false, path: '', len: 0, at: Date.now(), err: String(e), okPaths: [], failPaths: [] })
  }
}

function loadRemindSwitch(cb) {
  try {
    storage.get({
      key: REMIND_KEY,
      success: function (data) {
        const v = (data && data.value != null) ? data.value : data
        if (typeof cb === 'function') cb(v === '1' || v === 1 || v === true)
      },
      fail: function () {
        if (typeof cb === 'function') cb(false)
      }
    })
  } catch (e) {
    if (typeof cb === 'function') cb(false)
  }
}

function saveRemindSwitch(on, cb) {
  try {
    storage.set({
      key: REMIND_KEY,
      value: on ? '1' : '0',
      success: function () {
        if (typeof cb === 'function') cb(true)
      },
      fail: function () {
        if (typeof cb === 'function') cb(false)
      }
    })
  } catch (e) {
    if (typeof cb === 'function') cb(false)
  }
}

export default {
  writeSchedule: writeSchedule,
  writeSummary: writeSummary,
  exportFromCache: exportFromCache,
  removeExports: removeExports,
  loadRemindSwitch: loadRemindSwitch,
  saveRemindSwitch: saveRemindSwitch,
  SCHEDULE_URIS: SCHEDULE_URIS,
  SUMMARY_URIS: SUMMARY_URIS,
  REMIND_KEY: REMIND_KEY,
  getLastResult: function () { return lastResult },
  
  getWriteDir: function () { return writeDir }
}
