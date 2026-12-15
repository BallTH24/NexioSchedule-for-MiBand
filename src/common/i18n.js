/**
 * Bilingual EN/TH localization runtime. Dictionaries live in `./locales/*.js`.
 */
import storage from '@system.storage'
import en from './locales/en.js'
import th from './locales/th.js'

const LANG_KEY = 'nexio.i18n.lang'
const MESSAGES = { en: en, th: th }

let currentLang = 'en'
let userPinned = false
const listeners = []

function normalizeLang(v) {
  return String(v || '').toLowerCase().indexOf('th') === 0 ? 'th' : 'en'
}

function readStoredString(data) {
  if (data == null) return ''
  if (typeof data === 'string') return data
  if (typeof data === 'object') {
    if (typeof data.value === 'string') return data.value
    if (typeof data.data === 'string') return data.data
  }
  return ''
}

function notify() {
  for (let i = 0; i < listeners.length; i++) {
    try {
      listeners[i](currentLang)
    } catch (e) {
      // ignore listener failures
    }
  }
}

function getLang() {
  return currentLang
}

function setLang(nextLang, persist, cb) {
  let doPersist = true
  let callback = cb
  if (typeof persist === 'function') {
    callback = persist
    doPersist = true
  } else if (persist !== undefined) {
    doPersist = !!persist
  }

  const normalized = normalizeLang(nextLang)
  const changed = normalized !== currentLang
  currentLang = normalized
  if (doPersist) {
    userPinned = true
    try {
      storage.set({
        key: LANG_KEY,
        value: normalized,
        success: function () {
          if (typeof callback === 'function') callback(normalized)
        },
        fail: function () {
          if (typeof callback === 'function') callback(normalized)
        }
      })
    } catch (e) {
      if (typeof callback === 'function') callback(normalized)
    }
  } else if (typeof callback === 'function') {
    callback(normalized)
  }

  if (changed) notify()
  return normalized
}

function toggleLang(cb) {
  return setLang(currentLang === 'th' ? 'en' : 'th', true, cb)
}

function loadSavedLang(cb) {
  try {
    storage.get({
      key: LANG_KEY,
      success: function (data) {
        const raw = readStoredString(data).trim().toLowerCase()
        if (raw === 'en' || raw === 'th') {
          userPinned = true
          const changed = raw !== currentLang
          currentLang = raw
          if (changed) notify()
        }
        if (typeof cb === 'function') cb(currentLang)
      },
      fail: function () {
        if (typeof cb === 'function') cb(currentLang)
      }
    })
  } catch (e) {
    if (typeof cb === 'function') cb(currentLang)
  }
}

function applySystemLanguageHint(rawLang) {
  if (userPinned || !rawLang) return false
  const hint = normalizeLang(rawLang)
  if (hint === 'th' && currentLang !== 'th') {
    currentLang = 'th'
    notify()
    return true
  }
  return false
}

function onLangChange(fn) {
  if (typeof fn !== 'function') return function () {}
  listeners.push(fn)
  return function () {
    const idx = listeners.indexOf(fn)
    if (idx >= 0) listeners.splice(idx, 1)
  }
}

function t(key, params) {
  const dict = MESSAGES[currentLang] || MESSAGES.en
  let val = dict[key]
  if (val === undefined) val = MESSAGES.en[key]
  if (val === undefined) return key
  if (typeof val !== 'string') return val
  if (!params) return val
  let out = val
  const keys = Object.keys(params)
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]
    out = out.split('{' + k + '}').join(String(params[k]))
  }
  return out
}

function tr(enText, thText) {
  return currentLang === 'th' ? thText : enText
}

function getWeekdaysShort() {
  const dict = MESSAGES[currentLang] || MESSAGES.en
  return dict.weekdaysShort || MESSAGES.en.weekdaysShort
}

function getMonthsShort() {
  const dict = MESSAGES[currentLang] || MESSAGES.en
  return dict.monthsShort || MESSAGES.en.monthsShort
}

export default {
  LANG_KEY: LANG_KEY,
  MESSAGES: MESSAGES,
  getLang: getLang,
  setLang: setLang,
  toggleLang: toggleLang,
  loadSavedLang: loadSavedLang,
  applySystemLanguageHint: applySystemLanguageHint,
  onLangChange: onLangChange,
  getWeekdaysShort: getWeekdaysShort,
  getMonthsShort: getMonthsShort,
  t: t,
  tr: tr
}
