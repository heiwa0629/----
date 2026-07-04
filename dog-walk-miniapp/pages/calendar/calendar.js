/**
 * 共享日历页逻辑（升级版）
 * 功能：多云成员颜色标记、记录权限控制、编辑删除
 */
const storage = require('../../utils/storage')
const util = require('../../utils/util')
const cloud = require('../../utils/cloud')

Page({
  data: {
    selectedDate: '', dailyRecords: [], membersData: [],

    // 编辑弹窗
    showEditModal: false, editingId: '',
    editForm: { walker: '', duration: '', distance: '', note: '' }
  },

  async onShow() {
    await this.loadMembers()
    if (this.data.selectedDate) {
      this.loadDailyRecords(this.data.selectedDate)
    }
  },

  async loadMembers() {
    const res = await cloud.callFunction('syncMembers', { action: 'list' }, true)
    let members = []
    if (res && res.success && res.data) {
      members = res.data
      storage.setCachedMembers(members)
    } else {
      members = storage.getCachedMembers()
    }
    this.setData({ membersData: members })
  },

  /**
   * 日期被选中
   */
  onDateSelect(e) {
    const { date } = e.detail
    this.setData({ selectedDate: date })
    this.loadDailyRecords(date)
  },

  /**
   * 加载某一天的所有记录（云端优先）
   */
  async loadDailyRecords(dateStr) {
    // Try cloud
    const res = await cloud.callFunction('getRecords', { date: dateStr }, true)
    let records = []
    if (res && res.success && res.data) {
      records = res.data
    } else {
      records = storage.getRecordsByDate(dateStr)
    }

    const dailyRecords = records.map(r => {
      const id = r._id || r.id
      return {
        ...r,
        id,
        timeStr: util.formatTime(r.endTime, 'time'),
        distance: r.distance ? Number(r.distance).toFixed(1) : 0,
        memberColor: util.getMemberColor(r.walker, this.data.membersData),
        canEdit: true // In family mode, all members can edit
      }
    })
    this.setData({ dailyRecords })
  },

  // ---- 编辑 ----
  editRecord(e) {
    const record = e.currentTarget.dataset.record
    this.setData({
      showEditModal: true,
      editingId: record.id,
      editForm: {
        walker: record.walker || '',
        duration: record.duration ? String(record.duration) : '',
        distance: record.distance ? String(record.distance) : '',
        note: record.note || ''
      }
    })
  },

  hideEditModal() { this.setData({ showEditModal: false }) },

  onEditWalker(e) { this.setData({ 'editForm.walker': e.detail.value }) },
  onEditDuration(e) { this.setData({ 'editForm.duration': e.detail.value }) },
  onEditDistance(e) { this.setData({ 'editForm.distance': e.detail.value }) },
  onEditNote(e) { this.setData({ 'editForm.note': e.detail.value }) },

  async saveEdit() {
    const walker = this.data.editForm.walker
    if (!walker.trim()) {
      wx.showToast({ title: '请输入遛狗人', icon: 'none', duration: 2000 })
      return
    }

    const updates = {
      walker: walker.trim(),
      duration: parseInt(this.data.editForm.duration) || 0,
      distance: parseFloat(this.data.editForm.distance) || 0,
      note: this.data.editForm.note.trim()
    }

    // Use async cloud update
    const success = await storage.updateRecordAsync(this.data.editingId, updates)
    if (success) {
      wx.showToast({ title: '已更新', icon: 'none', duration: 1500 })
      this.setData({ showEditModal: false })
      this.loadDailyRecords(this.data.selectedDate)
    } else {
      wx.showToast({ title: '更新失败', icon: 'none', duration: 2000 })
    }
  },

  // ---- 删除 ----
  deleteRecord(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '删除后无法恢复，确定要删除这条记录吗？',
      confirmText: '删除', confirmColor: '#e05252',
      success: async (res) => {
        if (res.confirm) {
          const success = await storage.deleteRecordAsync(id)
          if (success) {
            wx.showToast({ title: '已删除', icon: 'none', duration: 1500 })
            this.loadDailyRecords(this.data.selectedDate)
          } else {
            wx.showToast({ title: '删除失败', icon: 'none', duration: 2000 })
          }
        }
      }
    })
  }
})
