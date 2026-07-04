const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// Preset member colors
const MEMBER_COLORS = ['#7ac5a6', '#f0a58e', '#8eb8d8', '#d8c87c', '#c0a0d0']

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action, name } = event

  try {
    switch (action) {
      case 'list': {
        const result = await db.collection('members')
          .orderBy('joinTime', 'asc')
          .get()
        return { success: true, data: result.data }
      }

      case 'add': {
        if (!name || !name.trim()) {
          return { success: false, error: '成员姓名不能为空' }
        }

        // Check if name already exists
        const existing = await db.collection('members')
          .where({ name: name.trim() })
          .get()
        if (existing.data.length > 0) {
          return { success: false, error: '该成员已存在' }
        }

        // Count existing members for color assignment
        const countResult = await db.collection('members').count()
        const colorIndex = countResult.total % MEMBER_COLORS.length

        const member = {
          openid: '', // Will be filled when member first uses the app
          name: name.trim(),
          color: MEMBER_COLORS[colorIndex],
          role: countResult.total === 0 ? 'admin' : 'member',
          joinTime: Date.now()
        }

        const result = await db.collection('members').add({ data: member })
        return {
          success: true,
          data: { _id: result._id, ...member }
        }
      }

      case 'remove': {
        if (!name) {
          return { success: false, error: 'name is required' }
        }

        const member = await db.collection('members')
          .where({ name: name.trim() })
          .get()

        if (member.data.length === 0) {
          return { success: false, error: '成员不存在' }
        }

        // Only admin can remove members
        const adminCheck = await db.collection('members')
          .where({ openid, role: 'admin' })
          .get()
        if (adminCheck.data.length === 0) {
          return { success: false, error: '仅管理员可删除成员' }
        }

        await db.collection('members').doc(member.data[0]._id).remove()
        return { success: true }
      }

      case 'bindOpenid': {
        // Bind current user's openid to a member name
        if (!name) {
          return { success: false, error: 'name is required' }
        }
        const member = await db.collection('members')
          .where({ name: name.trim() })
          .get()
        if (member.data.length === 0) {
          return { success: false, error: '成员不存在' }
        }
        await db.collection('members').doc(member.data[0]._id).update({
          data: { openid }
        })
        return { success: true }
      }

      default:
        return { success: false, error: 'Unknown action: ' + action }
    }
  } catch (err) {
    console.error('syncMembers error:', err)
    return { success: false, error: err.message }
  }
}
