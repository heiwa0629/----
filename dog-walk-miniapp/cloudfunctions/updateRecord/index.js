const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { recordId, updates } = event

  if (!recordId) {
    return { success: false, error: 'recordId is required' }
  }

  try {
    // Fetch record to verify ownership
    const record = await db.collection('walk_records').doc(recordId).get()
    if (!record.data) {
      return { success: false, error: '记录不存在' }
    }
    if (record.data._openid !== openid) {
      return { success: false, error: '无权编辑他人记录' }
    }

    const allowedUpdates = {}
    if (updates.walker !== undefined) allowedUpdates.walker = updates.walker.trim()
    if (updates.startTime !== undefined) allowedUpdates.startTime = updates.startTime
    if (updates.endTime !== undefined) allowedUpdates.endTime = updates.endTime
    if (updates.duration !== undefined) allowedUpdates.duration = parseInt(updates.duration) || 0
    if (updates.distance !== undefined) allowedUpdates.distance = parseFloat(updates.distance) || 0
    if (updates.note !== undefined) allowedUpdates.note = updates.note

    await db.collection('walk_records').doc(recordId).update({
      data: allowedUpdates
    })

    return { success: true }
  } catch (err) {
    console.error('updateRecord error:', err)
    return { success: false, error: err.message }
  }
}
