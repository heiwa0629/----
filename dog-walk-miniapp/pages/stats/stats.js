/**
 * 统计数据页逻辑
 * 核心指标卡片 + 周趋势柱状图 + 月度成员占比饼图 + 累计总览
 */
const storage = require('../../utils/storage')
const util = require('../../utils/util')
const cloud = require('../../utils/cloud')

Page({
  data: {
    // 核心指标
    todayDuration: 0,
    weekCount: 0,
    monthDays: 0,
    avgPerPerson: 0,

    // 图表数据
    weekData: [],
    pieData: [],

    // 月度概览
    monthRecords: 0,
    monthTotalDuration: 0,
    monthTotalDistance: '0.0',

    // 累计
    totalRecords: 0,
    totalDuration: 0,
    totalDistance: '0.0',

    // 状态
    loading: true
  },

  async onShow() {
    await this.loadAllStats()
  },

  /**
   * 加载全部统计数据
   */
  async loadAllStats() {
    this.setData({ loading: true })

    // 1. 获取记录（云端优先）
    let records = storage.getRecords()
    try {
      const res = await cloud.callFunction('getRecords', {}, true)
      if (res && res.success && res.data) {
        records = res.data.sort((a, b) => b.endTime - a.endTime)
      }
    } catch (e) {
      // 降级使用本地缓存
    }

    // 2. 获取成员（用于颜色映射）
    let members = storage.getCachedMembers()
    try {
      const res = await cloud.callFunction('syncMembers', { action: 'list' }, true)
      if (res && res.success && res.data) {
        members = res.data
        storage.setCachedMembers(members)
      }
    } catch (e) {
      // 降级使用缓存
    }

    const now = new Date()
    const todayStr = util.getTodayStr()

    // ---- 今日总时长 ----
    const todayRecords = records.filter(r => storage.formatDate(r.endTime) === todayStr)
    let todayDuration = 0
    todayRecords.forEach(r => { todayDuration += (r.duration || 0) })

    // ---- 本周 ----
    const weekRange = util.getWeekRange()
    const weekRecords = records.filter(r => {
      return r.endTime >= weekRange.start.getTime() && r.endTime <= weekRange.end.getTime()
    })
    const weekCount = weekRecords.length

    // 本周每日时长柱状图数据
    const weekData = util.buildWeekData(records, weekRange)

    // ---- 本月 ----
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    monthStart.setHours(0, 0, 0, 0)
    const monthRecords = records.filter(r => r.endTime >= monthStart.getTime())

    const monthDaysSet = new Set()
    let monthTotalDuration = 0
    let monthTotalDistance = 0

    monthRecords.forEach(r => {
      monthDaysSet.add(storage.formatDate(r.endTime))
      monthTotalDuration += (r.duration || 0)
      monthTotalDistance += (r.distance || 0)
    })

    // 月度成员占比饼图数据
    const pieData = util.buildPieData(monthRecords, members)

    // 每人平均时长
    const uniqueWalkers = new Set(monthRecords.map(r => r.walker))
    const walkerCount = Math.max(uniqueWalkers.size, 1)
    const avgPerPerson = Math.round(monthTotalDuration / walkerCount)

    // ---- 累计 ----
    let totalDuration = 0
    let totalDistance = 0
    records.forEach(r => {
      totalDuration += (r.duration || 0)
      totalDistance += (r.distance || 0)
    })

    this.setData({
      todayDuration,
      weekCount,
      monthDays: monthDaysSet.size,
      avgPerPerson,
      weekData,
      pieData,
      monthRecords: monthRecords.length,
      monthTotalDuration,
      monthTotalDistance: monthTotalDistance.toFixed(1),
      totalRecords: records.length,
      totalDuration,
      totalDistance: totalDistance.toFixed(1),
      loading: false
    })
  },

  /**
   * 下拉刷新
   */
  async onPullDownRefresh() {
    await this.loadAllStats()
    wx.stopPullDownRefresh()
  }
})
