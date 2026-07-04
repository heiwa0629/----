const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { recordId } = event

  if (!recordId) {
    return { success: false, error: 'recordId is required' }
  }

  try {
    const record = await db.collection('walk_records').doc(recordId).get()
    if (!record.data) {
      return { success: false, error: '记录不存在' }
    }

    // Owner can always delete; admin can delete anyone's
    if (record.data._openid !== openid) {
      // Check if current user is admin
      const memberCheck = await db.collection('members')
        .where({ openid })
        .get()
      const isAdmin = memberCheck.data.length > 0 && memberCheck.data[0].role === 'admin'
      if (!isAdmin) {
        return { success: false, error: '无权删除他人记录' }
      }
    }

    await db.collection('walk_records').doc(recordId).remove()
    return { success: true }
  } catch (err) {
    console.error('deleteRecord error:', err)
    return { success: false, error: err.message }
  }
}
