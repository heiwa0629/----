/**
 * 柱状图组件 - Canvas 2D 原生绘制
 * 属性：data - [{ label, value, isToday }] 本周数据
 * 配色：低饱和薄荷绿 + 浅灰，Keep极简风
 */
Component({
  properties: {
    // 图表数据: [{ label: '周一', value: 3, isToday: false }, ...]
    data: {
      type: Array,
      value: [],
      observer: 'drawChart'
    },
    // 画布宽度（rpx换算后的px）
    canvasWidth: {
      type: Number,
      value: 320
    },
    // 画布高度
    canvasHeight: {
      type: Number,
      value: 200
    }
  },

  data: {
    labels: []
  },

  lifetimes: {
    attached() {
      // 获取系统信息计算canvas实际像素宽度
      const sysInfo = wx.getSystemInfoSync()
      const screenWidth = sysInfo.windowWidth
      // 减去页面padding和卡片padding
      const canvasWidth = screenWidth - 60 - 60 // 页面30左右padding + 卡片30左右padding
      const canvasHeight = 200
      this.setData({ canvasWidth, canvasHeight })
    },

    ready() {
      // 延迟一点等canvas初始化
      setTimeout(() => {
        this.drawChart()
      }, 200)
    }
  },

  methods: {
    /**
     * Canvas 2D 绘制柱状图
     */
    drawChart() {
      const data = this.data.data
      if (!data || data.length === 0) return

      const query = this.createSelectorQuery()
      query.select('#barCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res || !res[0] || !res[0].node) {
            // 降级：使用旧版canvas API
            this.drawChartLegacy()
            return
          }

          const canvas = res[0].node
          const ctx = canvas.getContext('2d')
          const dpr = wx.getSystemInfoSync().pixelRatio
          const width = res[0].width
          const height = res[0].height

          canvas.width = width * dpr
          canvas.height = height * dpr
          ctx.scale(dpr, dpr)

          this.renderBars(ctx, width, height, data)
        })
    },

    /**
     * 渲染柱状图
     */
    renderBars(ctx, width, height, data) {
      // 清空画布
      ctx.clearRect(0, 0, width, height)

      const barCount = data.length
      const padding = { top: 20, right: 10, bottom: 10, left: 10 }
      const chartWidth = width - padding.left - padding.right
      const chartHeight = height - padding.top - padding.bottom

      // 计算柱宽和间距
      const gap = 16
      const barWidth = (chartWidth - gap * (barCount - 1)) / barCount
      const maxValue = Math.max(...data.map(d => d.value), 1)

      // 绘制水平参考线（淡灰色虚线）
      ctx.strokeStyle = '#f0f0f0'
      ctx.lineWidth = 1
      for (let i = 1; i <= 3; i++) {
        const y = padding.top + chartHeight * (1 - i / 4)
        ctx.beginPath()
        ctx.moveTo(padding.left, y)
        ctx.lineTo(width - padding.right, y)
        ctx.stroke()
      }

      // 绘制每个柱子
      data.forEach((item, index) => {
        const x = padding.left + index * (barWidth + gap)
        const barH = Math.max((item.value / maxValue) * chartHeight, item.value > 0 ? 4 : 0)
        const y = padding.top + chartHeight - barH

        // 圆角矩形
        const radius = Math.min(barWidth / 2, 6)

        // 填充颜色：今天用主色，其余用浅色
        if (item.isToday) {
          ctx.fillStyle = '#7ac5a6'
        } else if (item.value > 0) {
          ctx.fillStyle = '#c8e6d8'
        } else {
          ctx.fillStyle = '#f0f0f0'
        }

        this.drawRoundRect(ctx, x, y, barWidth, barH, radius)

        // 柱顶数值标注
        if (item.value > 0) {
          ctx.fillStyle = item.isToday ? '#7ac5a6' : '#999999'
          ctx.font = '11px -apple-system, sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'bottom'
          ctx.fillText(String(item.value), x + barWidth / 2, y - 4)
        }
      })

      // 更新labels数据
      this.setData({
        labels: data.map(d => ({
          label: d.label,
          isToday: d.isToday
        }))
      })
    },

    /**
     * 绘制圆角矩形
     */
    drawRoundRect(ctx, x, y, w, h, r) {
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.lineTo(x + w - r, y)
      ctx.arcTo(x + w, y, x + w, y + r, r)
      ctx.lineTo(x + w, y + h)
      ctx.lineTo(x, y + h)
      ctx.lineTo(x, y + r)
      ctx.arcTo(x, y + r, x, y, r)
      ctx.closePath()
      ctx.fill()
    },

    /**
     * 旧版canvas降级方案
     */
    drawChartLegacy() {
      // 旧版canvas API兼容
      const ctx = wx.createCanvasContext('barCanvas', this)
      const data = this.data.data
      if (!data || data.length === 0) return

      const width = this.data.canvasWidth
      const height = this.data.canvasHeight
      const chartHeight = height - 40

      ctx.clearRect(0, 0, width, height)

      const barCount = data.length
      const gap = 16
      const barWidth = (width - gap * (barCount - 1) - 20) / barCount
      const maxValue = Math.max(...data.map(d => d.value), 1)

      data.forEach((item, index) => {
        const x = 10 + index * (barWidth + gap)
        const barH = Math.max((item.value / maxValue) * chartHeight, item.value > 0 ? 4 : 0)
        const y = height - 10 - barH

        ctx.setFillStyle(item.isToday ? '#7ac5a6' : (item.value > 0 ? '#c8e6d8' : '#f0f0f0'))
        ctx.fillRect(x, y, barWidth, barH)

        if (item.value > 0) {
          ctx.setFillStyle(item.isToday ? '#7ac5a6' : '#999999')
          ctx.setFontSize(11)
          ctx.setTextAlign('center')
          ctx.fillText(String(item.value), x + barWidth / 2, y - 5)
        }
      })

      ctx.draw()
    }
  }
})
