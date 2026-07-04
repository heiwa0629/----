/**
 * 日历视图组件（升级版）
 * 新增：多成员颜色标记、日期成员列表
 * 属性：selectedDate, membersData
 * 事件：dateselect → { date, count, members }
 */
const storage = require('../../utils/storage')
const util = require('../../utils/util')

Component({
  properties: {
    selectedDate: {
      type: String,
      value: ''
    },
    // 成员列表 [{ name, color }]
    membersData: {
      type: Array,
      value: [],
      observer: 'buildCalendar'
    }
  },

  data: {
    currentYear: 2024,
    currentMonth: 1,
    weekdays: ['一', '二', '三', '四', '五', '六', '日'],
    blankDays: 0,
    dateList: [],
    monthlyTotal: 0,
    isNextDisabled: false,
    transitionName: ''
  },

  lifetimes: {
    attached() {
      const now = new Date()
      this.setData({
        currentYear: now.getFullYear(),
        currentMonth: now.getMonth() + 1,
        isNextDisabled: true
      })
      this.buildCalendar()
    }
  },

  methods: {
    buildCalendar() {
      const { currentYear, currentMonth, membersData } = this.data
      const now = new Date()
      const todayStr = util.getTodayStr()

      // 获取当月打卡计数及成员信息
      const monthlyCounts = storage.getMonthlyCounts(currentYear, currentMonth)
      let monthlyTotal = 0
      Object.values(monthlyCounts).forEach(c => {
        monthlyTotal += (c.count || c)
      })

      // 计算空白格
      let firstDay = util.getFirstDayOfMonth(currentYear, currentMonth)
      firstDay = firstDay === 0 ? 6 : firstDay - 1

      const daysInMonth = util.getDaysInMonth(currentYear, currentMonth)
      const dateList = []

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = util.formatDateStr(currentYear, currentMonth, d)
        const dayData = monthlyCounts[dateStr]
        const count = dayData ? (dayData.count || dayData) : 0
        const dayMembers = dayData ? (dayData.members || []) : []
        const isToday = dateStr === todayStr
        const isSelected = dateStr === this.data.selectedDate

        // 为每个成员分配颜色
        const memberDots = dayMembers.map(name => ({
          name,
          color: util.getMemberColor(name, membersData)
        }))

        dateList.push({
          day: d,
          dateStr,
          count,
          memberDots,
          isToday,
          isSelected,
          isOtherMonth: false
        })
      }

      const isNextDisabled = (currentYear >= now.getFullYear() && currentMonth >= now.getMonth() + 1)

      this.setData({
        blankDays: firstDay,
        dateList,
        monthlyTotal,
        isNextDisabled
      })
    },

    onDateTap(e) {
      const { date, count } = e.currentTarget.dataset
      const dateItem = this.data.dateList.find(d => d.dateStr === date)
      const members = dateItem ? dateItem.memberDots.map(m => m.name) : []

      this.setData({ selectedDate: date })
      this.buildCalendar()
      this.triggerEvent('dateselect', { date, count: count || 0, members })
    },

    prevMonth() {
      let { currentYear, currentMonth } = this.data
      if (currentMonth === 1) {
        currentYear -= 1
        currentMonth = 12
      } else {
        currentMonth -= 1
      }
      this.setData({
        currentYear,
        currentMonth,
        selectedDate: '',
        transitionName: 'slide-right'
      })
      // 清除动画class
      setTimeout(() => this.setData({ transitionName: '' }), 300)
    },

    nextMonth() {
      if (this.data.isNextDisabled) return
      let { currentYear, currentMonth } = this.data
      if (currentMonth === 12) {
        currentYear += 1
        currentMonth = 1
      } else {
        currentMonth += 1
      }
      this.setData({
        currentYear,
        currentMonth,
        selectedDate: '',
        transitionName: 'slide-left'
      })
      setTimeout(() => this.setData({ transitionName: '' }), 300)
    }
  }
})
