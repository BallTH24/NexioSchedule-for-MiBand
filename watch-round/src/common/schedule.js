

import i18n from './i18n'

const WEEKDAYS = i18n.MESSAGES.en.weekdaysShort

const SECTION_META = {
  morning: { key: 'morning', label: 'Morning' },
  afternoon: { key: 'afternoon', label: 'Afternoon' },
  evening: { key: 'evening', label: 'Evening' }
}

function sectionLabel(key) {
  if (key === 'morning') return i18n.t('secMorning')
  if (key === 'afternoon') return i18n.t('secAfternoon')
  if (key === 'evening') return i18n.t('secEvening')
  return ''
}

const SECTION_ORDER = ['morning', 'afternoon', 'evening']

const DEFAULT_PRE_CLASS_LEAD = 15

const weeklySchedule = {
  0: [],
  1: [],
  2: [],
  3: [],
  4: [],
  5: [],
  6: []
}

let hasSynced = false

let holidays = []

function markSynced() {
  hasSynced = true
}

function hasSyncedSchedule() {
  return hasSynced
}

function setHolidays(list) {
  holidays = []
  if (!list || !list.length) return
  for (let i = 0; i < list.length; i++) {
    const h = list[i]
    if (!h || !h.start) continue
    const type = h.type === 1 ? 1 : 0
    holidays.push({
      start: h.start,
      end: h.end || h.start,
      name: h.name || '',
      type: type,
      
      followDay: followDateToWatchDay(h.followDate),
      followWeek: h.followWeek == null ? -1 : parseInt(h.followWeek, 10),
      followWeekday: h.followWeekday == null ? -1 : parseInt(h.followWeekday, 10)
    })
  }
}

function getHolidays() {
  return holidays.slice()
}

function dateKey(date) {
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  const d = date.getDate()
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d)
}

function findHolidayEntry(date, type) {
  if (!holidays.length) return null
  const key = dateKey(date)
  for (let i = 0; i < holidays.length; i++) {
    const h = holidays[i]
    if (type != null && h.type !== type) continue
    if (key >= h.start && key <= h.end) return h
  }
  return null
}

function phoneDayToWatchDay(phoneDay) {
  const d = parseInt(phoneDay, 10)
  if (isNaN(d)) return -1
  if (d === 0 || d === 7) return 0
  return d >= 1 && d <= 6 ? d : -1
}

function followDateToWatchDay(followDate) {
  const text = String(followDate || '').trim()
  if (!text) return -1
  const d = parseYmd(text)
  if (!d) return -1
  return d.getDay()
}

function workSwapTargetDay(entry) {
  if (!entry) return -1
  if (entry.followDay != null && entry.followDay >= 0) return entry.followDay
  return phoneDayToWatchDay(entry.followWeekday)
}

function findWorkSwap(date) {
  if (!holidays.length) return null
  const key = dateKey(date)
  let first = null
  for (let i = 0; i < holidays.length; i++) {
    const h = holidays[i]
    if (h.type !== 1) continue
    if (key < h.start || key > h.end) continue
    if (!first) first = h
    if (workSwapTargetDay(h) >= 0) return h
  }
  return first
}

function resolveDisplayDayKey(date) {
  const ov = overrideFor(date)
  if (ov) {
    if (ov.holiday) return -1
    
    const wd = phoneDayToWatchDay(ov.weekday)
    return wd >= 0 ? wd : date.getDay()
  }
  const mapped = workSwapTargetDay(findWorkSwap(date))
  if (findHolidayEntry(date, 0)) return -1
  if (mapped >= 0) return mapped
  return date.getDay()
}

function isHolidayDate(date) {
  const ov = overrideFor(date)
  if (ov) return !!ov.holiday
  return findHolidayEntry(date, 0) != null
}

function holidayNameFor(date) {
  const ov = overrideFor(date)
  if (ov) return ov.holidayName || ''
  const h = findHolidayEntry(date, 0) || findHolidayEntry(date, 1)
  return h ? (h.name || '') : ''
}

let fullCourses = []
let fullSettings = null
let fullSectionTimes = {}

let dayOverrides = {}

function setDayOverrides(list) {
  dayOverrides = {}
  if (!Array.isArray(list)) return
  for (let i = 0; i < list.length; i++) {
    const o = list[i]
    if (o && typeof o.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date)) {
      dayOverrides[o.date] = o
    }
  }
}

function overrideFor(date) {
  if (!dayOverrides) return null
  return dayOverrides[dateKey(date)] || null
}

let weekOffset = 0

function mondayKey(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return dateKey(d)
}

function isFullMode() {
  return !!(fullSettings || fullCourses.length)
}

function toInt(v, fallback) {
  const n = parseInt(v, 10)
  if (isNaN(n)) return fallback == null ? 0 : fallback
  return n
}

function parseYmd(text) {
  const m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/.exec(String(text || ''))
  if (!m) return null
  const d = new Date(toInt(m[1]), toInt(m[2]) - 1, toInt(m[3]))
  return isNaN(d.getTime()) ? null : d
}

function buildSectionTimes(settings, times) {
  const src = times || {}
  const counts = [
    ['morning', settings.morning || Object.keys(src.morning || {}).length],
    ['afternoon', settings.afternoon || Object.keys(src.afternoon || {}).length],
    ['evening', settings.evening || Object.keys(src.evening || {}).length]
  ]
  const out = {}
  let base = 0
  for (let i = 0; i < counts.length; i++) {
    const name = counts[i][0]
    const count = counts[i][1] || 0
    const table = src[name] || {}
    for (let n = 1; n <= count; n++) {
      const v = table[String(n)] != null ? table[String(n)] : table[n]
      if (v != null && v !== '') out[base + n] = String(v)
    }
    base += count
  }
  return out
}

function normalizeFullSettings(raw) {
  const s = raw || {}
  return {
    semesterStart: parseYmd(s.class_start_time || s.classStartTime || s.start_date),
    currentWeek: toInt(
      s.current_week != null ? s.current_week : s.currentWeek != null ? s.currentWeek : s.teachingWeek,
      0
    ),
    totalWeeks: toInt(s.total_weeks != null ? s.total_weeks : s.totalWeeks, 0),
    morning: toInt(s.morning_sections != null ? s.morning_sections : s.morningSections, 0),
    afternoon: toInt(s.afternoon_sections != null ? s.afternoon_sections : s.afternoonSections, 0),
    evening: toInt(s.evening_sections != null ? s.evening_sections : s.eveningSections, 0),
    
    preClassLead: normalizePreClassLead(
      s.pre_class_reminder_minutes != null
        ? s.pre_class_reminder_minutes
        : s.preClassReminderMinutes
    )
  }
}

function normalizePreClassLead(v) {
  const n = toInt(v, 0)
  if (n > 0 && n <= 120) return n
  return DEFAULT_PRE_CLASS_LEAD
}

function preClassLeadMinutes() {
  return fullSettings && fullSettings.preClassLead > 0
    ? fullSettings.preClassLead
    : DEFAULT_PRE_CLASS_LEAD
}

function normalizePeriodField(v) {
  if (v == null) return ''
  const s = String(v).trim()
  if (SECTION_META[s]) return s
  if (s === '0') return 'morning'
  if (s === '1') return 'afternoon'
  if (s === '2') return 'evening'
  return ''
}

function normalizeFullCourse(raw, index) {
  if (!raw || typeof raw !== 'object') return null
  const name = raw.name || ''
  if (!name) return null
  const day = raw.day != null ? toInt(raw.day, -1) : phoneDayToWatchDay(raw.dayOfWeek)
  if (day < 0) return null
  const selected = []
  if (Array.isArray(raw.selectedWeeks)) {
    for (let i = 0; i < raw.selectedWeeks.length; i++) {
      const w = toInt(raw.selectedWeeks[i], -1)
      if (w > 0) selected.push(w)
    }
  }
  return {
    id: raw.id != null ? String(raw.id) : 'f' + day + '-' + index,
    name: name,
    shortName: raw.shortName || '',
    location: raw.location || raw.classroom || '',
    shortLocation: raw.shortLocation || '',
    teacher: raw.teacher || '',
    day: day,
    startSection: toInt(raw.startSection, 0),
    endSection: toInt(raw.endSection, 0),
    isCustomTime: !!raw.isCustomTime,
    customStartTime: raw.customStartTime || '',
    customEndTime: raw.customEndTime || '',
    startWeek: toInt(raw.startWeek, 0),
    endWeek: toInt(raw.endWeek, 0),
    weekType: toInt(raw.weekType, 0),
    selectedWeeks: selected,
    periodsOverride: raw.periods || raw.sectionText || '',
    periodField: normalizePeriodField(raw.period != null ? raw.period : raw.section)
  }
}

function setFullSchedule(data) {
  if (!data || !Array.isArray(data.courses)) {
    fullCourses = []
    fullSettings = null
    fullSectionTimes = {}
    return
  }
  const settings = normalizeFullSettings(data.settings)
  fullSettings = settings
  calibrateWeekOffset(settings, data.at)
  fullSectionTimes = buildSectionTimes(settings, data.times)
  const list = []
  for (let i = 0; i < data.courses.length; i++) {
    const c = normalizeFullCourse(data.courses[i], i)
    if (c) list.push(c)
  }
  fullCourses = list
  hasSynced = true
}

function clearWeekState() {
  fullCourses = []
  fullSettings = null
  fullSectionTimes = {}
  weekOffset = 0
  dayOverrides = {}
}

function activeWeek() {
  return fullSettings && fullSettings.currentWeek > 0 ? fullSettings.currentWeek : 0
}

function weekForDate(date) {
  const ov = overrideFor(date)
  if (ov && ov.week > 0) return ov.week
  if (!fullSettings || !fullSettings.semesterStart) return 0
  const base = calendarWeekFor(date, fullSettings.semesterStart)
  if (base <= 0) return 0
  const week = base + weekOffset
  return week >= 1 ? week : 0
}

function calendarWeekFor(date, start) {
  const d = date instanceof Date ? date : parseYmd(date)
  if (!d || !start) return 0
  const days = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
      new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime()) /
      86400000
  )
  
  const startMondayOffset = start.getDay() === 0 ? 6 : start.getDay() - 1
  return Math.floor((days + startMondayOffset) / 7) + 1
}

function calibrateWeekOffset(settings, atMs) {
  weekOffset = 0
  if (!settings || !settings.semesterStart || settings.currentWeek <= 0) return
  const at = atMs && isFinite(atMs) ? new Date(atMs) : new Date()
  const cal = calendarWeekFor(at, settings.semesterStart)
  if (cal <= 0) return
  const off = settings.currentWeek - cal
  if (off >= -2 && off <= 2) weekOffset = off
}

function hasFullSemester() {
  return !!(fullSettings && fullSettings.semesterStart && fullCourses.length)
}

function weekTextFor(date, realNow) {
  const computed = weekForDate(date)
  if (computed > 0) return i18n.t('weekTag', { n: computed })
  const week = activeWeek()
  if (week <= 0) return ''
  
  if (mondayKey(date) === mondayKey(realNow || new Date())) return i18n.t('weekTag', { n: week })
  return ''
}

function isCourseActiveInWeek(c, week) {
  if (c.selectedWeeks && c.selectedWeeks.length) {
    for (let i = 0; i < c.selectedWeeks.length; i++) {
      if (c.selectedWeeks[i] === week) return true
    }
    return false
  }
  if (week < c.startWeek || week > c.endWeek) return false
  if (c.weekType === 1) return week % 2 === 1
  if (c.weekType === 2) return week % 2 === 0
  return true
}

function lookupWeekFor(date) {
  const computed = weekForDate(date)
  if (computed > 0) return computed
  
  
  if (fullSettings && fullSettings.semesterStart) return 0
  
  return activeWeek()
}

function hmToMinutes(hm) {
  const parts = String(hm || '').split(':')
  if (parts.length !== 2) return -1
  const h = parseInt(parts[0], 10)
  const m = parseInt(parts[1], 10)
  if (isNaN(h) || isNaN(m)) return -1
  return h * 60 + m
}

function sectionStartMinutes(section) {
  const range = fullSectionTimes[section]
  if (!range) return -1
  return hmToMinutes(String(range).split('-')[0])
}

function fullCourseSection(c) {
  if (c.periodField && SECTION_META[c.periodField]) return c.periodField
  const M = fullSettings ? fullSettings.morning || 0 : 0
  const A = fullSettings ? fullSettings.afternoon || 0 : 0
  const t = fullCourseTimes(c)
  const startMin = hmToMinutes(t.startTime)
  if (startMin >= 0) {
    let aStart = sectionStartMinutes(M + 1)
    if (aStart < 0) aStart = 12 * 60
    let eStart = sectionStartMinutes(M + A + 1)
    if (eStart < 0) eStart = 18 * 60 + 30
    if (startMin < aStart) return 'morning'
    if (startMin < eStart) return 'afternoon'
    return 'evening'
  }
  if (c.startSection > 0) {
    if (c.startSection <= M) return 'morning'
    if (c.startSection <= M + A) return 'afternoon'
    return 'evening'
  }
  return resolveSection('', '')
}

function isHm(v) {
  return /^\d{1,2}:\d{2}$/.test(String(v || ''))
}

function fullCourseTimes(c) {
  if (isHm(c.customStartTime) && isHm(c.customEndTime)) {
    return { startTime: c.customStartTime, endTime: c.customEndTime }
  }
  const s = fullSectionTimes[c.startSection]
  const e = fullSectionTimes[c.endSection]
  return {
    startTime: s ? String(s).split('-')[0].trim() : '',
    endTime: e ? String(e).split('-').pop().trim() : ''
  }
}

function fullSectionText(c) {
  if (c.periodsOverride) return c.periodsOverride
  if (c.isCustomTime) return ''
  if (c.startSection <= 0 && c.endSection <= 0) return ''
  return c.startSection === c.endSection
    ? i18n.t('periodSingle', { s: c.startSection })
    : i18n.t('periodRange', { s: c.startSection, e: c.endSection })
}

function fullCoursesForDay(day, week) {
  const out = []
  
  
  if (week <= 0) return out
  for (let i = 0; i < fullCourses.length; i++) {
    const c = fullCourses[i]
    if (c.day !== day) continue
    if (!isCourseActiveInWeek(c, week)) continue
    const t = fullCourseTimes(c)
    out.push({
      id: c.id,
      name: c.name,
      shortName: c.shortName || c.name,
      location: c.location,
      shortLocation: c.shortLocation || c.location,
      teacher: c.teacher,
      startTime: t.startTime,
      endTime: t.endTime,
      periods: fullSectionText(c),
      section: fullCourseSection(c),
      week: week
    })
  }
  out.sort(byStartTime)
  return out
}

function byStartTime(a, b) {
  const x = hmToMinutes(a.startTime)
  const y = hmToMinutes(b.startTime)
  if (x !== y) return x - y
  return 0
}

let quoteText = ''

function setQuote(text) {
  quoteText = text || ''
}

function getQuote() {
  return quoteText
}

function resolveSection(section, startTime) {
  if (section && SECTION_META[section]) return section
  const hh = parseInt((startTime || '').split(':')[0], 10)
  if (isNaN(hh)) return 'afternoon'
  if (hh < 12) return 'morning'
  if (hh < 18) return 'afternoon'
  return 'evening'
}

function cloneCourse(course, index, dayKey) {
  return {
    id: course.id || dayKey + '-' + index,
    name: course.name || '',
    location: course.location || '',
    teacher: course.teacher || '',
    startTime: course.startTime || '',
    endTime: course.endTime || '',
    periods: course.periods || '',
    section: resolveSection(course.section, course.startTime)
  }
}

function getTodayCourses(date) {
  const ov = overrideFor(date)
  if (ov) {
    
    
    
    if (ov.holiday) return []
    const out = []
    const list = Array.isArray(ov.courses) ? ov.courses : []
    for (let i = 0; i < list.length; i++) {
      const c = normalizeFullCourse(list[i], i)
      if (!c) continue
      const t = fullCourseTimes(c)
      out.push({
        id: c.id,
        name: c.name,
        shortName: c.shortName || c.name,
        location: c.location,
        shortLocation: c.shortLocation || c.location,
        teacher: c.teacher,
        startTime: t.startTime,
        endTime: t.endTime,
        periods: fullSectionText(c),
        section: fullCourseSection(c),
        week: ov.week || 0
      })
    }
    out.sort(byStartTime)
    return out
  }
  const day = resolveDisplayDayKey(date)
  if (day < 0) return []
  return fullCoursesForDay(day, lookupWeekFor(date))
}

function getCoursesForDate(date) {
  return getTodayCourses(date)
}

function groupBySection(courses) {
  const buckets = {
    morning: [],
    afternoon: [],
    evening: []
  }
  for (let i = 0; i < courses.length; i++) {
    const c = courses[i]
    const key = buckets[c.section] ? c.section : 'afternoon'
    buckets[key].push(c)
  }
  const groups = []
  for (let i = 0; i < SECTION_ORDER.length; i++) {
    const key = SECTION_ORDER[i]
    if (buckets[key].length > 0) {
      groups.push({
        key: key,
        label: sectionLabel(key),
        courses: buckets[key]
      })
    }
  }
  return groups
}

function getCurrentCourse(courses, now, dayDate) {
  const base = dayDate || now
  for (let i = 0; i < courses.length; i++) {
    const c = courses[i]
    const start = parseCourseTime(c.startTime, base)
    const end = parseCourseTime(c.endTime, base)
    if (now.getTime() >= start.getTime() && now.getTime() < end.getTime()) {
      return c
    }
  }
  return null
}

function getNextCourse(courses, now, dayDate) {
  const base = dayDate || now
  for (let i = 0; i < courses.length; i++) {
    const c = courses[i]
    const start = parseCourseTime(c.startTime, base)
    if (start.getTime() > now.getTime()) {
      return c
    }
  }
  return null
}

function parseCourseTime(timeStr, baseDate) {
  const parts = (timeStr || '').split(':')
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate())
  d.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0)
  return d
}

function getWeekdayName(date) {
  return i18n.getWeekdaysShort()[date.getDay()]
}

function buildHomeViewModel(viewDate, util, realNow) {
  const date = viewDate || new Date()
  const now = realNow || date
  const isToday = util.isSameDay(date, now)
  const courses = getCoursesForDate(date)
  const groups = groupBySection(courses)
  const current = isToday ? getCurrentCourse(courses, now, date) : null
  const next = isToday ? getNextCourse(courses, now, date) : null
  let prevEnded = null
  if (isToday && !current && next) {
    const nowMs = now.getTime()
    for (let i = 0; i < courses.length; i++) {
      const c = courses[i]
      const endDt = parseCourseTime(c.endTime, date)
      if (endDt.getTime() <= nowMs) prevEnded = c
    }
  }

  const sectionViews = []
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    const items = []
    for (let j = 0; j < g.courses.length; j++) {
      const c = g.courses[j]
      const statusInfo = util.getCourseStatus(c, now, date)
      items.push({
        id: c.id,
        name: c.name,
        shortName: c.shortName || c.name,
        timeText: c.startTime + ' - ' + c.endTime,
        startTime: c.startTime,
        endTime: c.endTime,
        meta: buildMeta(c),
        shortMeta: buildShortMeta(c),
        statusKey: statusInfo.statusKey,
        status: statusInfo.status,
        countdown: statusInfo.countdown.text,
        section: c.section
      })
    }
    sectionViews.push({
      key: g.key,
      label: g.label,
      courses: items
    })
  }

  
  const focus = current || next
  let nextView = null
  if (focus) {
    const isCurrent = !!current
    const base = date
    const startDt = parseCourseTime(focus.startTime, base)
    const endDt = parseCourseTime(focus.endTime, base)
    const target = isCurrent ? endDt : startDt
    const cd = util.formatLiveCountdown
      ? util.formatLiveCountdown(target, now, isCurrent)
      : (isCurrent ? util.formatRemain(target, now) : util.formatCountdown(target, now))
    const nowMs = now.getTime()
    let progressPercent = 0
    let progressKind = 'none'
    const isBreak = !isCurrent && !!prevEnded
    if (isCurrent) {
      progressKind = 'class'
      progressPercent = util.calcProgressPercent ? util.calcProgressPercent(startDt.getTime(), endDt.getTime(), nowMs) : 0
    } else if (isBreak) {
      progressKind = 'break'
      const prevEndDt = parseCourseTime(prevEnded.endTime, base)
      progressPercent = util.calcProgressPercent ? util.calcProgressPercent(prevEndDt.getTime(), startDt.getTime(), nowMs) : 0
    } else {
      const leadMs = Math.max(preClassLeadMinutes(), 30) * 60000
      const winStart = startDt.getTime() - leadMs
      if (nowMs >= winStart && nowMs <= startDt.getTime()) {
        progressKind = 'pre'
        progressPercent = util.calcProgressPercent ? util.calcProgressPercent(winStart, startDt.getTime(), nowMs) : 0
      }
    }
    nextView = {
      id: focus.id,
      name: focus.name,
      shortName: focus.shortName || focus.name,
      isCurrent: isCurrent,
      isBreak: isBreak,
      label: i18n.t(isCurrent ? 'heroInClass' : (isBreak ? 'heroBreakNext' : 'heroNextClass')),
      timeText: focus.startTime + ' - ' + focus.endTime,
      startTime: focus.startTime,
      endTime: focus.endTime,
      meta: buildMeta(focus),
      shortMeta: buildShortMeta(focus),
      countdown: cd.text,
      isLiveTick: !!cd.live,
      progressPercent: progressPercent,
      progressKind: progressKind
    }
  }

  const hasCourses = courses.length > 0
  let emptyState = 'none'
  if (!hasCourses) {
    if (isHolidayDate(date) || resolveDisplayDayKey(date) < 0) {
      emptyState = 'holiday'
    } else {
      emptyState = hasSynced ? 'no-class' : 'need-phone'
    }
  }

  return {
    isToday: isToday,
    weekday: getWeekdayName(date),
    dateText: util.formatDate(date),
    week: activeWeek(),
    weekText: weekTextFor(date, now),
    quote: quoteText,
    hasCourses: hasCourses,
    hasNext: !!nextView,
    nextCourse: nextView,
    groups: sectionViews,
    hasSynced: hasSynced,
    isHoliday: isHolidayDate(date),
    holidayName: holidayNameFor(date),
    emptyState: emptyState
  }
}

function buildMeta(course) {
  const parts = []
  if (course.periods) parts.push(course.periods)
  if (course.location) parts.push(course.location)
  if (course.teacher) parts.push(course.teacher)
  return parts.join(' | ')
}

function buildShortMeta(course) {
  const parts = []
  if (course.periods) parts.push(course.periods)
  const loc = course.shortLocation || course.location
  if (loc) parts.push(loc)
  if (course.teacher) parts.push(course.teacher)
  return parts.join(' | ')
}

export default {
  WEEKDAYS,
  SECTION_META,
  getTodayCourses,
  getCoursesForDate,
  groupBySection,
  getCurrentCourse,
  getNextCourse,
  setFullSchedule,
  clearWeekState,
  isFullMode,
  hasFullSemester,
  weekForDate,
  activeWeek,
  weekTextFor,
  setQuote,
  getQuote,
  setHolidays,
  setDayOverrides,
  getHolidays,
  isHolidayDate,
  holidayNameFor,
  findWorkSwap,
  resolveDisplayDayKey,
  resolveSection,
  getWeekdayName,
  buildHomeViewModel,
  buildMeta,
  preClassLeadMinutes,
  markSynced,
  hasSyncedSchedule
}
