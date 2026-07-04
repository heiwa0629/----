const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { year, month, date, limit } = event

  try {
    let query = db.collection('walk_records')

    if (date) {
      // Query by specific date
      const [y, m, d] = date.split('-').map(Number)
      const startTs = new Date(y, m - 1, d, 0, 0, 0, 0).getTime()
      const endTs = new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
      query = query.where({
        endTime: _.gte(startTs).and(_.lte(endTs))
      })
    } else if (year && month) {
      const startTs = new Date(year, month - 1, 1, 0, 0, 0, 0).getTime()
      const endTs = new Date(year, month, 0, 23, 59, 59, 999).getTime()
      query = query.where({
        endTime: _.gte(startTs).and(_.lte(endTs))
      })
    } else if (year) {
      const startTs = new Date(year, 0, 1, 0, 0, 0, 0).getTime()
      const endTs = new Date(year, 11, 31, 23, 59, 59, 999).getTime()
      query = query.where({
        endTime: _.gte(startTs).and(_.lte(endTs))
      })
    }

    const maxLimit = Math.min(limit || 500, 500)
    const result = await query
      .orderBy('endTime', 'desc')
      .limit(maxLimit)
      .get()

    return {
      success: true,
      data: result.data
    }
  } catch (err) {
    console.error('getRecords error:', err)
    return { success: false, error: err.message }
  }
}
