/**
 * 混合存储工具模块
 * 策略：云端优先（云开发DB），本地缓存兜底，离线队列保障
 * 兼容所有现有页面调用接口
 */
const cloud = require('./cloud')

const RECORDS_KEY = 'walk_records'
const SETTINGS_KEY = 'app_settings'
const MEMBERS_KEY = 'cloud_members'
const DOG_INFO_KEY = 'cloud_dog_info'

// ===== 记录相关 =====

/**
 * 获取所有遛狗记录（云端优先，本地兜底）
 * @returns {Promise<Array>} 记录数组（异步）
 */
async function getRecordsAsync() {
  const now = new Date()
  const res = await cloud.callFunction('getRecords', {
    year: now.getFullYear()
  }, true)

  if (res && res.success && res.data) {
    // 云端成功，更新本地缓存
    wx.setStorageSync(RECORDS_KEY, res.data)
    return res.data.sort((a, b) => b.endTime - a.endTime)
  }

  // 云端失败，降级到本地
  const local = wx.getStorageSync(RECORDS_KEY) || []
  return local.sort((a, b) => b.endTime - a.endTime)
}

/**
 * 同步获取记录（从本地缓存，用于兼容旧代码）
 */
function getRecords() {
  return (wx.getStorageSync(RECORDS_KEY) || []).sort((a, b) => b.endTime - a.endTime)
}

/**
 * 保存全部记录到本地缓存
 */
function saveRecords(records) {
  try {
    wx.setStorageSync(RECORDS_KEY, records)
    return true
  } catch (e) {
    return false
  }
}

/**
 * 添加一条遛狗记录（云端+本地双写）
 * @param {Object} record
 * @returns {Promise<Object>} 添加的记录
 */
async function addRecordAsync(record) {
  const newRecord = {
    id: generateId(),
    walker: record.walker || '未指定',
    startTime: record.startTime || record.endTime || Date.now(),
    endTime: record.endTime || Date.now(),
    duration: record.duration || 0,
    distance: record.distance || 0,
    note: record.note || '',
    createTime: Date.now()
  }

  // 尝试云端写入
  const res = await cloud.callFunction('addRecord', {
    walker: newRecord.walker,
    startTime: newRecord.startTime,
    endTime: newRecord.endTime,
    duration: newRecord.duration,
    distance: newRecord.distance,
    note: newRecord.note
  })

  if (res && res.success) {
    // 云端成功，更新本地缓存
    newRecord._id = res.data._id
    const local = getRecords()
    local.push(newRecord)
    saveRecords(local)
    return newRecord
  } else if (res && res.offline) {
    // 离线：存入本地 + 离线队列
    const local = getRecords()
    local.push(newRecord)
    saveRecords(local)
    cloud.addToPendingQueue({
      walker: newRecord.walker,
      startTime: newRecord.startTime,
      endTime: newRecord.endTime,
      duration: newRecord.duration,
      distance: newRecord.distance,
      note: newRecord.note
    })
    return newRecord
  } else {
    // 云端失败但有网络：仍然本地保存
    const local = getRecords()
    local.push(newRecord)
    saveRecords(local)
    return newRecord
  }
}

/**
 * 同步版添加记录（兼容旧代码，仅写本地）
 */
function addRecord(record) {
  const newRecord = {
    id: generateId(),
    walker: record.walker || '未指定',
    startTime: record.startTime || record.endTime || Date.now(),
    endTime: record.endTime || Date.now(),
    duration: record.duration || 0,
    distance: record.distance || 0,
    note: record.note || '',
    createTime: Date.now()
  }
  const records = getRecords()
  records.push(newRecord)
  saveRecords(records)

  // 异步尝试云端写入
  cloud.callFunction('addRecord', {
    walker: newRecord.walker,
    startTime: newRecord.startTime,
    endTime: newRecord.endTime,
    duration: newRecord.duration,
    distance: newRecord.distance,
    note: newRecord.note
  }).then(res => {
    if (!res.success && !res.offline) {
      cloud.addToPendingQueue({
        walker: newRecord.walker,
        startTime: newRecord.startTime,
        endTime: newRecord.endTime,
        duration: newRecord.duration,
        distance: newRecord.distance,
        note: newRecord.note
      })
    }
  }).catch(() => {})

  return newRecord
}

/**
 * 更新一条记录
 */
async function updateRecordAsync(id, updates) {
  // Try cloud first for cloud records (those with _id)
  const records = getRecords()
  const record = records.find(r => r.id === id || r._id === id)
  if (!record) return false

  // Try cloud update
  if (record._id) {
    const res = await cloud.callFunction('updateRecord', {
      recordId: record._id,
      updates
    })
    if (res && res.success) {
      // Update local cache
      const local = getRecords()
      const idx = local.findIndex(r => r.id === id || r._id === id)
      if (idx !== -1) {
        local[idx] = { ...local[idx], ...updates }
        saveRecords(local)
      }
      return true
    }
  }

  // Fallback to local update
  return updateRecord(id, updates)
}

function updateRecord(id, updates) {
  const records = getRecords()
  const index = records.findIndex(r => r.id === id || r._id === id)
  if (index === -1) return false
  records[index] = { ...records[index], ...updates }
  return saveRecords(records)
}

/**
 * 删除一条记录
 */
async function deleteRecordAsync(id) {
  const records = getRecords()
  const record = records.find(r => r.id === id || r._id === id)
  if (!record) return false

  if (record._id) {
    const res = await cloud.callFunction('deleteRecord', { recordId: record._id })
    if (res && res.success) {
      const filtered = records.filter(r => r.id !== id && r._id !== id)
      saveRecords(filtered)
      return true
    }
  }

  return deleteRecord(id)
}

function deleteRecord(id) {
  const records = getRecords()
  const filtered = records.filter(r => r.id !== id && r._id !== id)
  if (filtered.length === records.length) return false
  return saveRecords(filtered)
}

/**
 * 清空所有记录（仅本地）
 */
function clearAllRecords() {
  try {
    wx.setStorageSync(RECORDS_KEY, [])
    wx.setStorageSync('pending_records', [])
    return true
  } catch (e) {
    return false
  }
}

/**
 * 按日期获取记录
 */
function getRecordsByDate(dateStr) {
  const records = getRecords()
  return records.filter(r => formatDate(r.endTime) === dateStr)
}

/**
 * 按月份获取每日打卡计数及成员信息
 * @returns {Object} { 'YYYY-MM-DD': { count, members: [name] } }
 */
function getMonthlyCounts(year, month) {
  const records = getRecords()
  const counts = {}
  records.forEach(r => {
    const d = new Date(r.endTime)
    if (d.getFullYear() === year && d.getMonth() + 1 === month) {
      const key = formatDate(r.endTime)
      if (!counts[key]) {
        counts[key] = { count: 0, members: [] }
      }
      counts[key].count += 1
      if (!counts[key].members.includes(r.walker)) {
        counts[key].members.push(r.walker)
      }
    }
  })
  return counts
}

// ===== 设置相关 =====

function getSettings() {
  try {
    return wx.getStorageSync(SETTINGS_KEY) || {
      dogName: '我的狗狗',
      dogAvatar: '',
      presetWalkers: ['我', '爸爸', '妈妈']
    }
  } catch (e) {
    return { dogName: '我的狗狗', dogAvatar: '', presetWalkers: ['我', '爸爸', '妈妈'] }
  }
}

function saveSettings(settings) {
  try {
    wx.setStorageSync(SETTINGS_KEY, settings)
    return true
  } catch (e) {
    return false
  }
}

// ===== 成员缓存 =====

function getCachedMembers() {
  try {
    return wx.getStorageSync(MEMBERS_KEY) || []
  } catch (e) {
    return []
  }
}

function setCachedMembers(members) {
  try {
    wx.setStorageSync(MEMBERS_KEY, members)
  } catch (e) { /* ignore */ }
}

// ===== 狗狗信息缓存 =====

function getCachedDogInfo() {
  try {
    return wx.getStorageSync(DOG_INFO_KEY) || null
  } catch (e) {
    return null
  }
}

function setCachedDogInfo(info) {
  try {
    wx.setStorageSync(DOG_INFO_KEY, info)
  } catch (e) { /* ignore */ }
}

// ===== 工具函数 =====

function generateId() {
  return 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 6)
}

function formatDate(timestamp) {
  const d = new Date(timestamp)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

module.exports = {
  getRecords,
  getRecordsAsync,
  saveRecords,
  addRecord,
  addRecordAsync,
  updateRecord,
  updateRecordAsync,
  deleteRecord,
  deleteRecordAsync,
  clearAllRecords,
  getRecordsByDate,
  getMonthlyCounts,
  getSettings,
  saveSettings,
  getCachedMembers,
  setCachedMembers,
  getCachedDogInfo,
  setCachedDogInfo,
  formatDate,
  generateId
}
