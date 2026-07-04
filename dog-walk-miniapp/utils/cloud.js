/**
 * 云开发工具模块
 * 云函数调用封装、网络检测、离线队列同步
 */

// 云开发环境ID（部署时需替换为实际环境ID）
const ENV_ID = 'cloud1-xxxxxxxxx'

let _openid = null
let _cloudInited = false

/**
 * 初始化云开发环境
 */
function initCloud() {
  if (_cloudInited) return
  try {
    wx.cloud.init({
      env: ENV_ID,
      traceUser: true
    })
    _cloudInited = true
    console.log('[cloud] 云开发初始化成功')
  } catch (e) {
    console.error('[cloud] 初始化失败:', e)
  }
}

/**
 * 获取当前用户 openid（带缓存）
 */
async function getUserOpenid() {
  if (_openid) return _openid
  try {
    const res = await wx.cloud.callFunction({
      name: 'login',
      data: {}
    })
    // login 云函数返回 openid
    if (res.result && res.result.openid) {
      _openid = res.result.openid
    } else {
      // 降级：通过其他云函数获取
      const testRes = await callFunction('getRecords', { limit: 1 })
      // openid 在云函数内部通过 wxContext 获取，这里不直接返回
      // 使用 wx.cloud.callFunction 内建 login
      _openid = 'local_' + Date.now()
    }
    // 缓存到本地
    wx.setStorageSync('user_openid', _openid)
    return _openid
  } catch (e) {
    // 离线时使用缓存的 openid
    const cached = wx.getStorageSync('user_openid')
    if (cached) {
      _openid = cached
      return _openid
    }
    console.error('[cloud] 获取openid失败:', e)
    return 'offline_user'
  }
}

/**
 * 检查网络状态
 */
function isOnline() {
  return new Promise((resolve) => {
    wx.getNetworkType({
      success: (res) => {
        resolve(res.networkType !== 'none')
      },
      fail: () => resolve(false)
    })
  })
}

/**
 * 统一云函数调用封装
 * @param {String} name - 云函数名
 * @param {Object} data - 参数
 * @param {Boolean} silent - 是否静默错误
 * @returns {Object} { success, data, error }
 */
async function callFunction(name, data = {}, silent = false) {
  try {
    const online = await isOnline()
    if (!online) {
      throw new Error('NETWORK_OFFLINE')
    }

    const res = await wx.cloud.callFunction({
      name,
      data
    })

    if (res.result && res.result.success !== false) {
      return res.result
    } else if (res.result) {
      if (!silent) console.warn(`[cloud] ${name} 返回失败:`, res.result.error)
      return res.result
    }
    return { success: true, data: res.result }
  } catch (e) {
    if (!silent) console.error(`[cloud] ${name} 调用异常:`, e)
    return { success: false, error: e.message || '云函数调用失败', offline: e.message === 'NETWORK_OFFLINE' }
  }
}

/**
 * 获取离线待上传队列
 */
function getPendingQueue() {
  try {
    return wx.getStorageSync('pending_records') || []
  } catch (e) {
    return []
  }
}

/**
 * 添加记录到离线队列
 */
function addToPendingQueue(record) {
  const queue = getPendingQueue()
  queue.push({
    ...record,
    _pendingId: 'p_' + Date.now(),
    _pendingTime: Date.now()
  })
  wx.setStorageSync('pending_records', queue)
  return true
}

/**
 * 同步离线队列中的记录到云端
 */
async function syncPendingRecords() {
  const queue = getPendingQueue()
  if (queue.length === 0) return { synced: 0, remaining: 0 }

  const online = await isOnline()
  if (!online) return { synced: 0, remaining: queue.length, reason: 'offline' }

  let synced = 0
  const remaining = []

  for (const record of queue) {
    const { _pendingId, _pendingTime, ...recordData } = record
    const res = await callFunction('addRecord', recordData, true)
    if (res && res.success) {
      synced++
    } else {
      remaining.push(record)
    }
  }

  // 更新队列
  wx.setStorageSync('pending_records', remaining)

  console.log(`[cloud] 离线同步完成: ${synced}条上传, ${remaining.length}条失败`)
  return { synced, remaining: remaining.length }
}

/**
 * 上传云存储文件（用于狗狗头像）
 * @param {String} filePath - 本地文件路径
 * @returns {String} cloudFileID
 */
async function uploadFile(filePath) {
  try {
    const online = await isOnline()
    if (!online) return filePath

    const res = await wx.cloud.uploadFile({
      cloudPath: 'dog-avatar/' + Date.now() + '.jpg',
      filePath
    })
    return res.fileID
  } catch (e) {
    console.error('[cloud] 上传文件失败:', e)
    return filePath
  }
}

/**
 * 下载云存储文件到临时路径
 * @param {String} fileID
 * @returns {String} tempFilePath
 */
async function downloadFile(fileID) {
  if (!fileID || !fileID.startsWith('cloud://')) {
    return fileID
  }
  try {
    const res = await wx.cloud.downloadFile({ fileID })
    return res.tempFilePath
  } catch (e) {
    console.error('[cloud] 下载文件失败:', e)
    return fileID
  }
}

module.exports = {
  initCloud,
  getUserOpenid,
  isOnline,
  callFunction,
  getPendingQueue,
  addToPendingQueue,
  syncPendingRecords,
  uploadFile,
  downloadFile
}
