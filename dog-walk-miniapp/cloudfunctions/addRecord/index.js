const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { walker, startTime, endTime, duration, distance, note } = event

  if (!walker || !endTime) {
    return { success: false, error: 'walker and endTime are required' }
  }

  try {
    const record = {
      _openid: openid,
      walker: walker.trim(),
      startTime: startTime || endTime,
      endTime,
      duration: parseInt(duration) || 0,
      distance: parseFloat(distance) || 0,
      note: note || '',
      createTime: Date.now()
    }

    const result = await db.collection('walk_records').add({ data: record })
    return {
      success: true,
      data: { _id: result._id, ...record }
    }
  } catch (err) {
    console.error('addRecord error:', err)
    return { success: false, error: err.message }
  }
}
