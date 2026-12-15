/**
 * Bilingual EN/TH localization catalog and persisted language state.
 */
import storage from '@system.storage'

const LANG_KEY = 'nexio.i18n.lang'

const MESSAGES = {
  en: {
    appName: 'Nexio Schedule',
    appStatusTitle: 'App Status',
    aboutBtn: 'About',
    todayBtn: 'Today',
    backBtn: 'Back',
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    weekTag: 'Wk {n}',
    secMorning: 'Morning',
    secAfternoon: 'Afternoon',
    secEvening: 'Evening',
    periodSingle: 'Period {s}',
    periodRange: 'Period {s}-{e}',
    sumTodayLeftOne: '1 class left',
    sumTodayLeftMany: '{n} classes left',
    sumTodayNone: 'No classes left',
    sumDayOne: '1 class',
    sumDayMany: '{n} classes',
    sumDayNone: 'No classes',
    heroInClass: 'In Class',
    heroStartingSoon: 'Starting Soon',
    heroBreakNext: 'Break · Next Class',
    heroNextClass: 'Next Class',
    statUpcoming: 'Upcoming',
    statOngoing: 'In Progress',
    statEnded: 'Ended',
    cdStarted: 'Started',
    cdStartingNow: 'Starting now',
    cdInHm: 'In {h}h {m}m',
    cdInH: 'In {h}h',
    cdInM: 'In {m} min',
    cdLiveIn: 'In {m}:{s}',
    cdLiveLeft: '{m}:{s} left',
    remEndingSoon: 'Ending soon',
    remHm: '{h}h {m}m left',
    remH: '{h}h left',
    remM: '{m} min left',
    btnSnooze10: '+10m Alert',
    btnSkipToday: 'Skip Today',
    btnSkipConfirm: 'Confirm Skip',
    toastNeedPhoneAction: 'Connect phone first',
    toastSnoozeSent: 'Alert snoozed +10m',
    toastSkipSent: 'Skipped class today',
    toastActionFail: 'Failed: {msg}',
    emptyNeedPhone: 'Connect to Phone',
    emptyNeedPhoneSub: 'Open Nexio Schedule to sync',
    emptyHoliday: 'Holiday',
    emptyNoClass: 'No Classes',
    emptyRestSub: 'Enjoy your break!',
    toastConnected: 'Phone connected',
    diagConnected: 'Connected',
    diagDisconnected: 'Disconnected',
    diagLastSync: 'Last synced time',
    diag204: 'Timeout, check pairing',
    diag1001: 'Nexio app not installed',
    diag1000: 'Conn error, reopen app',
    diagOther: 'Conn error ({code})',
    secLanguage: 'Language',
    langLabel: 'Language',
    langValue: 'English',
    secNotify: 'Notifications',
    notifyLabel: 'Class Alert',
    secHowTo: 'How to Use',
    howLine1: 'Install on Android',
    howLine2: 'Nexio Schedule',
    howLine3: 'Connect & sync schedule',
    secDevs: 'Developers',
    roleDev1: 'QuickApp Developer',
    roleDev2: 'QuickApp UI Design',
    roleDev3: 'Original App Author',
    secSupport: 'Support',
    wechatLabel: 'WeChat',
    xferExporting: 'Exporting schedule...',
    xerrTitle: 'Sync Error',
    xerrHeadTimeout: 'Sync timeout',
    xerrHeadPush: 'Invalid push data',
    xerrReasonJson: 'Invalid JSON received',
    xerrReasonEmpty: 'Empty data packet',
    xerrReasonProto: 'Protocol mismatch',
    xerrReasonNoCourses: 'Missing courses list',
    xerrReasonRequest: 'No reply from phone app',
    xerrProtoVer: 'Phone protocol v{v}',
    xerrAdviceReopen: 'Reopen Nexio & push again',
    xerrAdviceProto: 'Update both apps to match',
    xerrAdviceOld: 'Phone app old, update Nexio',
    xerrAdviceRequest: 'Check BT & reopen Nexio'
  },
  th: {
    appName: 'ตารางเรียน Nexio',
    appStatusTitle: 'สถานะแอป',
    aboutBtn: 'เกี่ยวกับ',
    todayBtn: 'วันนี้',
    backBtn: 'กลับ',
    weekdaysShort: ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'],
    monthsShort: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
    weekTag: 'สัปดาห์ {n}',
    secMorning: 'คาบเช้า',
    secAfternoon: 'คาบบ่าย',
    secEvening: 'คาบค่ำ',
    periodSingle: 'คาบ {s}',
    periodRange: 'คาบ {s}-{e}',
    sumTodayLeftOne: 'เหลืออีก 1 คาบ',
    sumTodayLeftMany: 'เหลืออีก {n} คาบ',
    sumTodayNone: 'วันนี้ไม่มีเรียนแล้ว',
    sumDayOne: 'มีเรียน 1 คาบ',
    sumDayMany: 'มีเรียน {n} คาบ',
    sumDayNone: 'ไม่มีคาบเรียน',
    heroInClass: 'กำลังเรียน',
    heroStartingSoon: 'ใกล้เริ่มเรียน',
    heroBreakNext: 'พักเบรก · คาบถัดไป',
    heroNextClass: 'คาบถัดไป',
    statUpcoming: 'ยังไม่เริ่ม',
    statOngoing: 'กำลังเรียน',
    statEnded: 'จบแล้ว',
    cdStarted: 'เริ่มแล้ว',
    cdStartingNow: 'กำลังจะเริ่ม',
    cdInHm: 'อีก {h} ชม. {m} น.',
    cdInH: 'อีก {h} ชม.',
    cdInM: 'อีก {m} นาที',
    cdLiveIn: 'อีก {m}:{s}',
    cdLiveLeft: 'เหลือ {m}:{s}',
    remEndingSoon: 'ใกล้หมดคาบ',
    remHm: 'เหลือ {h} ชม. {m} น.',
    remH: 'เหลือ {h} ชม.',
    remM: 'เหลือ {m} นาที',
    btnSnooze10: 'เลื่อน +10น.',
    btnSkipToday: 'งดคาบนี้',
    btnSkipConfirm: 'แตะเพื่อยืนยัน',
    toastNeedPhoneAction: 'โปรดเชื่อมต่อมือถือก่อน',
    toastSnoozeSent: 'เลื่อนแจ้งเตือน +10 นาทีแล้ว',
    toastSkipSent: 'งดคาบวันนี้แล้ว',
    toastActionFail: 'คำสั่งไม่สำเร็จ ({msg})',
    emptyNeedPhone: 'โปรดเชื่อมต่อมือถือ',
    emptyNeedPhoneSub: 'เปิดแอป Nexio เพื่อส่งตารางเรียน',
    emptyHoliday: 'วันหยุด',
    emptyNoClass: 'ไม่มีคาบเรียน',
    emptyRestSub: 'พักผ่อนให้สบายนะ',
    toastConnected: 'เชื่อมต่อมือถือแล้ว',
    diagConnected: 'เชื่อมต่อแล้ว',
    diagDisconnected: 'ไม่ได้เชื่อมต่อ',
    diagLastSync: 'อัปเดตล่าสุดเมื่อ',
    diag204: 'หมดเวลา ตรวจการจับคู่',
    diag1001: 'ยังไม่ติดตั้งแอป Nexio',
    diag1000: 'เชื่อมต่อผิดพลาด เปิดแอปใหม่',
    diagOther: 'เชื่อมต่อผิดพลาด ({code})',
    secLanguage: 'ภาษา',
    langLabel: 'ภาษา',
    langValue: 'ไทย',
    secNotify: 'การแจ้งเตือน',
    notifyLabel: 'เตือนก่อนเรียน',
    secHowTo: 'วิธีใช้งาน',
    howLine1: 'ดาวน์โหลดแอปบน Android',
    howLine2: 'Nexio Schedule',
    howLine3: 'เชื่อมต่อเพื่อซิงก์ตารางเรียน',
    secDevs: 'ผู้พัฒนา',
    roleDev1: 'ผู้พัฒนาแอปบนนาฬิกา',
    roleDev2: 'ออกแบบ UI บนนาฬิกา',
    roleDev3: 'ผู้พัฒนาแอปต้นฉบับ',
    secSupport: 'สนับสนุนผู้พัฒนา',
    wechatLabel: 'WeChat',
    xferExporting: 'กำลังส่งออกตารางเรียน...',
    xerrTitle: 'ซิงก์ข้อมูลผิดพลาด',
    xerrHeadTimeout: 'ซิงก์หมดเวลา',
    xerrHeadPush: 'ข้อมูลที่ส่งมาผิดพลาด',
    xerrReasonJson: 'ข้อมูลไม่ใช่ JSON ที่ถูกต้อง',
    xerrReasonEmpty: 'ได้รับข้อมูลว่างเปล่า',
    xerrReasonProto: 'โปรโตคอลไม่ตรงกัน',
    xerrReasonNoCourses: 'ไม่พบรายการวิชา (courses)',
    xerrReasonRequest: 'แอปมือถือไม่ตอบสนอง',
    xerrProtoVer: 'โปรโตคอลมือถือ v{v}',
    xerrAdviceReopen: 'เปิด Nexio ใหม่แล้วส่งอีกครั้ง',
    xerrAdviceProto: 'อัปเดตแอปทั้งสองฝั่งให้ตรงกัน',
    xerrAdviceOld: 'แอปมือถือเก่า โปรดอัปเดต',
    xerrAdviceRequest: 'ตรวจบลูทูธแล้วเปิด Nexio ใหม่'
  }
}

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
