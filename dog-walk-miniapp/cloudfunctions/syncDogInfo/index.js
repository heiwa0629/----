const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { action, dogName, dogAvatar, habits } = event

  try {
    switch (action) {
      case 'get': {
        const result = await db.collection('dog_info')
          .orderBy('updatedAt', 'desc')
          .limit(1)
          .get()
        return {
          success: true,
          data: result.data.length > 0 ? result.data[0] : {
            dogName: '我的狗狗',
            dogAvatar: '',
            habits: ''
          }
        }
      }

      case 'update': {
        // Upsert: update the single dog_info document or create if none exists
        const existing = await db.collection('dog_info').limit(1).get()

        const info = {
          dogName: dogName || '我的狗狗',
          dogAvatar: dogAvatar || '',
          habits: habits || '',
          updatedAt: Date.now()
        }

        if (existing.data.length > 0) {
          await db.collection('dog_info').doc(existing.data[0]._id).update({ data: info })
        } else {
          await db.collection('dog_info').add({ data: info })
        }

        return { success: true, data: info }
      }

      default:
        return { success: false, error: 'Unknown action: ' + action }
    }
  } catch (err) {
    console.error('syncDogInfo error:', err)
    return { success: false, error: err.message }
  }
}
