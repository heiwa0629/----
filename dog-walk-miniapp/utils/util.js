/**
 * 通用工具函数（扩展版）
 */
const storage = require('./storage')

/**
 * 格式化时间戳为可读时间字符串
 */
function formatTime(timestamp, format = 'datetime') {
  const d = new Date(timestamp)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hour = String(d.getHours()).padStart(2, '0')
  const minute = String(d.getMinutes()).padStart(2, '0')

  switch (format) {
    case 'full':
      return `${year}-${month}-${day} ${hour}:${minute}`
    case 'time':
      return `${hour}:${minute}`
    case 'date':
      return `${year}-${month}-${day}`
    default:
      return `${month}-${day} ${hour}:${minute}`
  }
}

/**
 * 格式化分钟为可读时长
 */
function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return '未记录'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h > 0 && m > 0) return `${h}小时${m}分钟`
  if (h > 0) return `${h}小时`
  return `${m}分钟`
}

/**
 * 获取当前日期字符串
 */
function getTodayStr() {
  const d = new Date()
  return formatDateStr(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

/**
 * 获取本周日期范围（周一～周日）
 */
function getWeekRange() {
  const now = new Date()
  const dayOfWeek = now.getDay() || 7
  const monday = new Date(now)
  monday.setDate(now.getDate() - dayOfWeek + 1)
  monday.setHours(0, 0, 0, 0)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  sunday.setHours(23, 59, 59, 999)
  return { start: monday, end: sunday }
}

/**
 * 获取某月天数
 */
function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate()
}

/**
 * 获取某月第一天是星期几 (0=周日)
 */
function getFirstDayOfMonth(year, month) {
  return new Date(year, month - 1, 1).getDay()
}

/**
 * 格式化日期字符串
 */
function formatDateStr(year, month, day) {
  const m = String(month).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

/**
 * 星期简称
 */
function getWeekdayLabel(dayIndex) {
  const labels = ['日', '一', '二', '三', '四', '五', '六']
  return labels[dayIndex] || ''
}

/**
 * 根据成员名获取颜色
 * @param {String} name - 成员名
 * @param {Array} members - 成员列表 [{ name, color }]
 * @returns {String} hex颜色
 */
function getMemberColor(name, members) {
  if (!members || members.length === 0) return '#7ac5a6'
  const member = members.find(m => m.name === name)
  return member ? member.color : '#cccccc'
}

/**
 * 根据成员名获取淡色背景
 */
function getMemberLightColor(name, members) {
  const color = getMemberColor(name, members)
  return color + '30' // 添加透明度
}

/**
 * 格式化百分比
 */
function formatPercent(value, total) {
  if (!total || total === 0) return '0%'
  return Math.round((value / total) * 100) + '%'
}

/**
 * 计算本周每日数据（带成员分组）
 * @param {Array} records
 * @param {Object} weekRange { start: Date, end: Date }
 * @returns {Array} [{ label, value, isToday }]
 */
function buildWeekData(records, weekRange) {
  const start = new Date(weekRange.start)
  const todayStr = getTodayStr()
  const weekLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const result = []

  for (let i = 0; i < 7; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const key = formatDateStr(d.getFullYear(), d.getMonth() + 1, d.getDate())

    let totalDuration = 0
    records.forEach(r => {
      if (storage.formatDate(r.endTime) === key) {
        totalDuration += (r.duration || 0)
      }
    })

    result.push({
      label: weekLabels[i],
      value: totalDuration,
      isToday: key === todayStr
    })
  }

  return result
}

/**
 * 构建月度成员占比数据
 * @param {Array} records - 当月记录
 * @param {Array} members - 成员列表
 * @returns {Array} [{ label, value, color }]
 */
function buildPieData(records, members) {
  const memberMap = {}
  records.forEach(r => {
    const name = r.walker || '未知'
    memberMap[name] = (memberMap[name] || 0) + 1
  })

  const result = Object.entries(memberMap).map(([name, count]) => ({
    label: name,
    value: count,
    color: getMemberColor(name, members)
  }))

  // Sort by count descending
  result.sort((a, b) => b.value - a.value)
  return result
}

module.exports = {
  formatTime,
  formatDuration,
  getTodayStr,
  getWeekRange,
  getDaysInMonth,
  getFirstDayOfMonth,
  formatDateStr,
  getWeekdayLabel,
  getMemberColor,
  getMemberLightColor,
  formatPercent,
  buildWeekData,
  buildPieData
}
