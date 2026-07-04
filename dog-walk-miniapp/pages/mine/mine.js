/**
 * 我的页面逻辑
 * 狗狗信息编辑、云端同步、成员管理、数据管理、使用说明
 */
const storage = require('../../utils/storage')
const cloud = require('../../utils/cloud')

Page({
  data: {
    // 狗狗信息
    dogName: '我的狗狗',
    dogAvatar: '',
    dogHabits: '',

    // 成员管理
    members: [],
    newMemberName: '',

    // 统计
    totalRecords: 0,

    // 同步状态
    isOnline: false,
    hasPendingRecords: false,
    pendingCount: 0
  },

  async onShow() {
    await this.checkNetwork()
    await this.loadDogInfo()
    await this.loadMembers()
    this.loadStats()
    this.checkPending()
  },

  /**
   * 检测网络状态
   */
  async checkNetwork() {
    const online = await cloud.isOnline()
    this.setData({ isOnline: online })
  },

  /**
   * 加载狗狗信息（云端优先，缓存兜底，本地设置最终兜底）
   */
  async loadDogInfo() {
    // 尝试云端
    try {
      const res = await cloud.callFunction('syncDogInfo', { action: 'get' }, true)
      if (res && res.success && res.data) {
        storage.setCachedDogInfo(res.data)
        this.setData({
          dogName: res.data.dogName || '我的狗狗',
          dogAvatar: res.data.dogAvatar || '',
          dogHabits: res.data.habits || ''
        })
        return
      }
    } catch (e) {
      // 降级
    }

    // 尝试缓存
    const cached = storage.getCachedDogInfo()
    if (cached) {
      this.setData({
        dogName: cached.dogName || '我的狗狗',
        dogAvatar: cached.dogAvatar || '',
        dogHabits: cached.habits || ''
      })
      return
    }

    // 最终降级到本地设置
    const settings = storage.getSettings()
    this.setData({
      dogName: settings.dogName || '我的狗狗',
      dogAvatar: settings.dogAvatar || ''
    })
  },

  /**
   * 加载成员列表（云端优先）
   */
  async loadMembers() {
    try {
      const res = await cloud.callFunction('syncMembers', { action: 'list' }, true)
      if (res && res.success && res.data) {
        storage.setCachedMembers(res.data)
        this.setData({ members: res.data })
        return
      }
    } catch (e) {
      // 降级
    }
    this.setData({ members: storage.getCachedMembers() })
  },

  /**
   * 加载本地统计数据
   */
  loadStats() {
    const records = storage.getRecords()
    this.setData({ totalRecords: records.length })
  },

  /**
   * 检查离线待上传队列
   */
  checkPending() {
    const queue = cloud.getPendingQueue()
    this.setData({
      hasPendingRecords: queue.length > 0,
      pendingCount: queue.length
    })
  },

  // ========== 狗狗信息编辑 ==========

  /**
   * 更换头像（从相册或相机选取）
   */
  changeAvatar() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: async (res) => {
        const filePath = res.tempFiles[0].tempFilePath

        // 先尝试上传到云存储
        const fileID = await cloud.uploadFile(filePath)
        this.setData({ dogAvatar: fileID })

        // 保存到云端
        await this.saveDogInfo()
      }
    })
  },

  onDogNameInput(e) {
    this.setData({ dogName: e.detail.value })
  },

  onDogHabitsInput(e) {
    this.setData({ dogHabits: e.detail.value })
  },

  /**
   * 保存狗狗信息到云端
   */
  async saveDogInfo() {
    const { dogName, dogAvatar, dogHabits } = this.data
    const res = await cloud.callFunction('syncDogInfo', {
      action: 'update',
      dogName,
      dogAvatar,
      habits: dogHabits
    }, true)

    if (res && res.success) {
      wx.showToast({ title: '已保存', icon: 'none', duration: 1500 })
    } else {
      wx.showToast({ title: '保存失败，请检查网络', icon: 'none', duration: 2000 })
    }
  },

  // ========== 成员管理 ==========

  onNewMemberInput(e) {
    this.setData({ newMemberName: e.detail.value })
  },

  /**
   * 添加新成员
   */
  async addMember() {
    const name = this.data.newMemberName.trim()
    if (!name) {
      wx.showToast({ title: '请输入姓名', icon: 'none', duration: 1500 })
      return
    }

    const res = await cloud.callFunction('syncMembers', { action: 'add', name }, true)
    if (res && res.success) {
      wx.showToast({ title: '已添加', icon: 'none', duration: 1000 })
      this.setData({ newMemberName: '' })
      await this.loadMembers()

      // 同步到本地设置用于兼容
      const settings = storage.getSettings()
      settings.presetWalkers = [...new Set([...(settings.presetWalkers || []), name])]
      storage.saveSettings(settings)
    } else {
      wx.showToast({ title: res.error || '添加失败', icon: 'none', duration: 2000 })
    }
  },

  /**
   * 删除成员
   */
  async removeMember(e) {
    const member = e.currentTarget.dataset.member
    const name = member.name || member

    wx.showModal({
      title: '确认删除',
      content: `确定移除"${name}"吗？`,
      confirmText: '移除',
      confirmColor: '#e05252',
      success: async (res) => {
        if (res.confirm) {
          const result = await cloud.callFunction('syncMembers', { action: 'remove', name }, true)
          if (result && result.success) {
            wx.showToast({ title: '已移除', icon: 'none', duration: 1000 })
            await this.loadMembers()
          } else {
            wx.showToast({ title: result.error || '移除失败', icon: 'none', duration: 2000 })
          }
        }
      }
    })
  },

  // ========== 手动同步 ==========

  async manualSync() {
    if (!this.data.isOnline) {
      wx.showToast({ title: '当前离线，无法同步', icon: 'none', duration: 2000 })
      return
    }

    wx.showLoading({ title: '同步中...' })
    const result = await cloud.syncPendingRecords()
    wx.hideLoading()

    wx.showToast({
      title: `同步完成，上传${result.synced}条`,
      icon: 'none',
      duration: 1500
    })

    this.checkPending()
    this.loadStats()
  },

  // ========== 数据管理 ==========

  /**
   * 查看原始数据概览
   */
  exportData() {
    const records = storage.getRecords()
    const display = JSON.stringify({
      totalRecords: records.length,
      members: this.data.members,
      recent: records.slice(0, 5).map(r => ({
        walker: r.walker,
        endTime: new Date(r.endTime).toLocaleString('zh-CN'),
        duration: r.duration + '分钟',
        distance: r.distance + 'km'
      }))
    }, null, 2)

    wx.showModal({
      title: '数据概览',
      content: display.length > 1500 ? display.substring(0, 1500) + '...' : display,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  /**
   * 清空本地全部数据（双重确认）
   */
  clearAllData() {
    wx.showModal({
      title: '警告：危险操作',
      content: '将清空本地所有遛狗打卡记录，云端数据不受影响。确定继续？',
      confirmText: '确认清空',
      confirmColor: '#e05252',
      success: (res) => {
        if (res.confirm) {
          wx.showModal({
            title: '再次确认',
            content: '真的确定要删除所有记录吗？',
            confirmText: '我确定',
            confirmColor: '#e05252',
            success: (res2) => {
              if (res2.confirm) {
                const success = storage.clearAllRecords()
                if (success) {
                  wx.showToast({ title: '已清空本地记录', icon: 'none', duration: 2000 })
                  this.loadStats()
                } else {
                  wx.showToast({ title: '操作失败', icon: 'none', duration: 2000 })
                }
              }
            }
          })
        }
      }
    })
  }
})
