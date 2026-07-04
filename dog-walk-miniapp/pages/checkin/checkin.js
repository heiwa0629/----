/**
 * 打卡主页面逻辑（升级版）
 * 新增：云端同步、实时看板、打卡动画、成员选择器、开始时间
 */
const storage = require('../../utils/storage')
const util = require('../../utils/util')
const cloud = require('../../utils/cloud')

Page({
  data: {
    dogName: '我的狗狗', dogAvatar: '', greetingText: '',
    todayCount: 0, latestRecord: null,
    recentRecords: [], membersData: [], memberNames: [], memberIndex: 0,
    selectedMemberName: '', isOnline: true,

    // 打卡弹窗
    showModal: false, showSuccess: false,
    startTimeStr: '', startTimeIndexes: [0,0,0,0,0], startTimeRange: [[],[],[],[],[]],
    endTimeStr: '', endTimeIndexes: [0,0,0,0,0], endTimeRange: [[],[],[],[],[]],
    duration: '', distance: '', note: ''
  },

  async onShow() {
    this.loadSettings()
    this.checkNetwork()
    await this.loadMembers()
    await this.loadTodayStats()
    this.loadRecentRecords()
  },

  loadSettings() {
    const settings = storage.getSettings()
    const hour = new Date().getHours()
    let greeting = '早上好'
    if (hour >= 12 && hour < 18) greeting = '下午好'
    if (hour >= 18 || hour < 5) greeting = '晚上好'
    this.setData({
      dogName: settings.dogName || '我的狗狗',
      dogAvatar: settings.dogAvatar || '',
      greetingText: greeting
    })
  },

  async checkNetwork() {
    const online = await cloud.isOnline()
    this.setData({ isOnline: online })
    if (online) {
      cloud.syncPendingRecords().then(r => {
        if (r.synced > 0) {
          wx.showToast({ title: `已同步${r.synced}条记录`, icon: 'none', duration: 2000 })
          this.loadTodayStats()
          this.loadRecentRecords()
        }
      })
    }
  },

  /**
   * 从云端加载成员列表
   */
  async loadMembers() {
    const res = await cloud.callFunction('syncMembers', { action: 'list' }, true)
    let members = []
    if (res && res.success && res.data) {
      members = res.data
      storage.setCachedMembers(members)
    } else {
      members = storage.getCachedMembers()
      // 降级：使用本地presetWalkers
      if (members.length === 0) {
        const settings = storage.getSettings()
        members = (settings.presetWalkers || ['我','爸爸','妈妈']).map((name, i) => ({
          name,
          color: ['#7ac5a6','#f0a58e','#8eb8d8'][i % 3],
          role: i === 0 ? 'admin' : 'member'
        }))
      }
    }

    const memberNames = members.map(m => m.name)
    this.setData({
      membersData: members,
      memberNames,
      selectedMemberName: memberNames.length > 0 ? memberNames[0] : '',
      memberIndex: 0
    })
  },

  async loadTodayStats() {
    const todayStr = util.getTodayStr()
    // Try cloud
    const res = await cloud.callFunction('getRecords', { date: todayStr }, true)
    let todayRecords = []
    if (res && res.success && res.data) {
      todayRecords = res.data
    } else {
      // Fallback local
      const allRecords = storage.getRecords()
      todayRecords = allRecords.filter(r => storage.formatDate(r.endTime) === todayStr)
    }

    let todayDuration = 0
    todayRecords.forEach(r => { todayDuration += (r.duration || 0) })

    const latest = todayRecords.length > 0 ? todayRecords[todayRecords.length - 1] : null
    const latestRecord = latest ? {
      walker: latest.walker,
      timeStr: util.formatTime(latest.endTime, 'time'),
      memberColor: util.getMemberColor(latest.walker, this.data.membersData)
    } : null

    this.setData({ todayCount: todayRecords.length, latestRecord })
  },

  loadRecentRecords() {
    const records = storage.getRecords().slice(0, 10)
    const recentRecords = records.map(r => ({
      ...r,
      id: r._id || r.id,
      timeStr: util.formatTime(r.endTime, 'datetime'),
      distance: r.distance ? Number(r.distance).toFixed(1) : 0,
      memberColor: util.getMemberColor(r.walker, this.data.membersData)
    }))
    this.setData({ recentRecords })
  },

  showCheckinModal() {
    const now = new Date()
    const years = []; const months = []; const days = []; const hours = []; const mins = []
    for (let y = now.getFullYear() - 1; y <= now.getFullYear(); y++) years.push(String(y))
    for (let m = 1; m <= 12; m++) months.push(String(m))
    for (let d = 1; d <= 31; d++) days.push(String(d))
    for (let h = 0; h <= 23; h++) hours.push(String(h).padStart(2,'0'))
    for (let m = 0; m <= 59; m++) mins.push(String(m).padStart(2,'0'))

    const nowStr = util.formatTime(Date.now(), 'full')
    const yr = years.indexOf(String(now.getFullYear()))
    const mo = months.indexOf(String(now.getMonth()+1))
    const dy = days.indexOf(String(now.getDate()))
    const hr = hours.indexOf(String(now.getHours()).padStart(2,'0'))
    const mi = mins.indexOf(String(now.getMinutes()).padStart(2,'0'))

    this.setData({
      showModal: true,
      startTimeRange: [years, months, days, hours, mins],
      startTimeIndexes: [yr, mo, dy, hr, mi],
      startTimeStr: nowStr,
      endTimeRange: [years, months, days, hours, mins],
      endTimeIndexes: [yr, mo, dy, hr, mi],
      endTimeStr: nowStr,
      duration: '', distance: '', note: ''
    })
  },

  hideCheckinModal() { this.setData({ showModal: false }) },

  onMemberChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({
      memberIndex: idx,
      selectedMemberName: this.data.memberNames[idx] || ''
    })
  },

  onStartTimeChange(e) {
    const vals = e.detail.value; const range = this.data.startTimeRange
    const str = `${range[0][vals[0]]}-${range[1][vals[1]].padStart(2,'0')}-${range[2][vals[2]].padStart(2,'0')} ${range[3][vals[3]]}:${range[4][vals[4]]}`
    this.setData({ startTimeIndexes: vals, startTimeStr: str })
  },

  onEndTimeChange(e) {
    const vals = e.detail.value; const range = this.data.endTimeRange
    const str = `${range[0][vals[0]]}-${range[1][vals[1]].padStart(2,'0')}-${range[2][vals[2]].padStart(2,'0')} ${range[3][vals[3]]}:${range[4][vals[4]]}`
    this.setData({ endTimeIndexes: vals, endTimeStr: str })
  },

  onDurationInput(e) { this.setData({ duration: e.detail.value }) },
  onDistanceInput(e) { this.setData({ distance: e.detail.value }) },
  onNoteInput(e) { this.setData({ note: e.detail.value }) },

  async submitCheckin() {
    const walker = this.data.selectedMemberName
    if (!walker || !walker.trim()) {
      wx.showToast({ title: '请选择遛狗人', icon: 'none', duration: 2000 })
      return
    }

    let startTime = Date.now()
    if (this.data.startTimeStr) {
      const p = new Date(this.data.startTimeStr.replace(/-/g,'/')).getTime()
      if (!isNaN(p)) startTime = p
    }
    let endTime = Date.now()
    if (this.data.endTimeStr) {
      const p = new Date(this.data.endTimeStr.replace(/-/g,'/')).getTime()
      if (!isNaN(p)) endTime = p
    }

    const record = {
      walker: walker.trim(),
      startTime,
      endTime,
      duration: parseInt(this.data.duration) || 0,
      distance: parseFloat(this.data.distance) || 0,
      note: this.data.note.trim()
    }

    // 保存（异步云端+本地）
    storage.addRecord(record)

    this.setData({ showModal: false })

    // 显示成功动画
    this.setData({ showSuccess: true })
    setTimeout(() => this.setData({ showSuccess: false }), 1500)

    wx.showToast({ title: '打卡成功 🎉', icon: 'none', duration: 1500 })
    this.loadTodayStats()
    this.loadRecentRecords()
  },

  goToSettings() { wx.switchTab({ url: '/pages/mine/mine' }) },
  goToCalendar() { wx.switchTab({ url: '/pages/calendar/calendar' }) }
})
