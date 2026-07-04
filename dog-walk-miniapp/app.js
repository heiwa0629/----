/**
 * 遛狗打卡小程序（云开发版）
 * 多人家庭同步 · Keep极简风 · 云端+本地双存储
 */
const cloud = require('./utils/cloud')

App({
  async onLaunch() {
    // 1. 初始化云开发环境
    cloud.initCloud()

    // 2. 初始化本地默认配置
    this.initDefaultSettings()

    // 3. 获取用户身份
    cloud.getUserOpenid().then(() => {
      console.log('[app] openid ready')
    })

    // 4. 监听网络恢复，自动同步离线数据
    this.watchNetwork()
  },

  /**
   * 初始化默认设置（首次使用）
   */
  initDefaultSettings() {
    const settings = wx.getStorageSync('app_settings')
    if (!settings) {
      wx.setStorageSync('app_settings', {
        dogName: '我的狗狗',
        dogAvatar: '',
        presetWalkers: ['我', '爸爸', '妈妈'],
        version: '2.0.0'
      })
    }
    const records = wx.getStorageSync('walk_records')
    if (!records) {
      wx.setStorageSync('walk_records', [])
    }
  },

  /**
   * 监听网络状态变化，恢复在线时自动同步
   */
  watchNetwork() {
    wx.onNetworkStatusChange(async (res) => {
      if (res.isConnected) {
        console.log('[app] 网络已恢复，开始同步离线数据...')
        const result = await cloud.syncPendingRecords()
        if (result.synced > 0) {
          console.log(`[app] 离线同步完成：${result.synced}条`)
        }
      }
    })
  },

  globalData: {
    settingsKey: 'app_settings',
    recordsKey: 'walk_records'
  }
})
