/**
 * Common date and countdown formatting helpers.
 */

import i18n from './i18n'

function pad2(n) {
  return n < 10 ? '0' + n : '' + n
}

function getWeekday(date) {
  return i18n.getWeekdaysShort()[date.getDay()]
}

function formatDate(date) {
  const m = i18n.getMonthsShort()[date.getMonth()]
  const d = date.getDate()
  const y = date.getFullYear()
  return i18n.getLang() === 'th' ? d + ' ' + m + ' ' + y : m + ' ' + d + ', ' + y
}

/** Short date for home header */
function formatShortDate(date) {
  const m = i18n.getMonthsShort()[date.getMonth()]
  const d = date.getDate()
  return i18n.getLang() === 'th' ? d + ' ' + m : m + ' ' + d
}

function formatClock(date) {
  return pad2(date.getHours()) + ':' + pad2(date.getMinutes())
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date, n) {
  const d = startOfDay(date)
  d.setDate(d.getDate() + n)
  return d
}

/**
 * Parse "HH:mm" into a Date on baseDate.
 */
function parseTimeToday(timeStr, baseDate) {
  const base = baseDate || new Date()
  const parts = timeStr.split(':')
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  d.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0)
  return d
}

/**
 * Countdown text (remaining time or started).
 */
function formatCountdown(target, now) {
  const diff = target.getTime() - now.getTime()
  if (diff <= 0) {
    return {
      text: i18n.t('cdStarted'),
      ended: true,
      upcoming: false
    }
  }
  const totalMin = Math.floor(diff / 60000)
  const hours = Math.floor(totalMin / 60)
  const mins = totalMin % 60
  let text
  if (hours > 0 && mins > 0) {
    text = i18n.t('cdInHm', { h: hours, m: mins })
  } else if (hours > 0) {
    text = i18n.t('cdInH', { h: hours })
  } else if (mins > 0) {
    text = i18n.t('cdInM', { m: mins })
  } else {
    text = i18n.t('cdStartingNow')
  }
  return {
    text: text,
    ended: false,
    upcoming: true
  }
}

/**
 * Remaining class duration text (used while in progress).
 */
function formatRemain(target, now) {
  const diff = target.getTime() - now.getTime()
  if (diff <= 0) {
    return {
      text: i18n.t('remEndingSoon'),
      ended: true,
      upcoming: false
    }
  }
  const totalMin = Math.ceil(diff / 60000)
  const hours = Math.floor(totalMin / 60)
  const mins = totalMin % 60
  let text
  if (hours > 0 && mins > 0) {
    text = i18n.t('remHm', { h: hours, m: mins })
  } else if (hours > 0) {
    text = i18n.t('remH', { h: hours })
  } else {
    text = i18n.t('remM', { m: totalMin })
  }
  return {
    text: text,
    ended: false,
    upcoming: true
  }
}

/** Real-time mm:ss countdown when within 15 minutes; otherwise standard minutes/hours text. */
function formatLiveCountdown(target, now, isRemaining) {
  const diff = target.getTime() - now.getTime()
  if (diff <= 0) {
    return isRemaining ? formatRemain(target, now) : formatCountdown(target, now)
  }
  if (diff <= 15 * 60000) {
    const totalSec = Math.max(1, Math.ceil(diff / 1000))
    const mm = Math.floor(totalSec / 60)
    const ss = totalSec % 60
    const key = isRemaining ? 'cdLiveLeft' : 'cdLiveIn'
    return {
      text: i18n.t(key, { m: pad2(mm), s: pad2(ss) }),
      ended: false,
      upcoming: true,
      live: true
    }
  }
  return isRemaining ? formatRemain(target, now) : formatCountdown(target, now)
}

function calcProgressPercent(startMs, endMs, nowMs) {
  if (!startMs || !endMs || endMs <= startMs) return 0
  if (nowMs <= startMs) return 0
  if (nowMs >= endMs) return 100
  return Math.max(0, Math.min(100, Math.round(((nowMs - startMs) * 100) / (endMs - startMs))))
}

function getCourseStatus(course, now, dayDate) {
  const base = dayDate || now
  const start = parseTimeToday(course.startTime, base)
  const end = parseTimeToday(course.endTime, base)
  if (now.getTime() < start.getTime()) {
    return {
      statusKey: 'upcoming',
      status: i18n.t('statUpcoming'),
      countdown: formatCountdown(start, now)
    }
  }
  if (now.getTime() < end.getTime()) {
    return {
      statusKey: 'ongoing',
      status: i18n.t('statOngoing'),
      countdown: {
        text: i18n.t('heroInClass'),
        ended: true,
        upcoming: false
      }
    }
  }
  return {
    statusKey: 'ended',
    status: i18n.t('statEnded'),
    countdown: {
      text: i18n.t('statEnded'),
      ended: true,
      upcoming: false
    }
  }
}

export default {
  getWeekday,
  formatDate,
  formatShortDate,
  formatClock,
  isSameDay,
  startOfDay,
  addDays,
  parseTimeToday,
  formatCountdown,
  formatRemain,
  formatLiveCountdown,
  calcProgressPercent,
  getCourseStatus
}
