/**
 * 环形饼图组件 - Canvas 2D原生绘制
 * 属性：data - [{ label, value, color }]
 * 展示各遛狗人打卡占比
 */
const util = require('../../utils/util')

Component({
  properties: {
    data: {
      type: Array,
      value: [],
      observer: 'onDataChange'
    }
  },

  data: {
    canvasSize: 200,
    totalValue: 0,
    legendData: []
  },

  lifetimes: {
    attached() {
      const sysInfo = wx.getSystemInfoSync()
      const maxWidth = sysInfo.windowWidth - 60 - 60
      const size = Math.min(maxWidth * 0.5, 220)
      this.setData({ canvasSize: size })
    },

    ready() {
      setTimeout(() => this.drawChart(), 300)
    }
  },

  methods: {
    onDataChange(newData) {
      this.updateLegend(newData)
      setTimeout(() => this.drawChart(), 100)
    },

    /**
     * 更新图例数据
     */
    updateLegend(data) {
      if (!data || data.length === 0) {
        this.setData({ legendData: [], totalValue: 0 })
        return
      }
      const total = data.reduce((sum, d) => sum + d.value, 0)
      const legendData = data.map(d => ({
        ...d,
        percent: util.formatPercent(d.value, total)
      }))
      this.setData({ legendData, totalValue: total })
    },

    /**
     * Canvas 2D 绘制环形饼图
     */
    drawChart() {
      const data = this.data.data
      if (!data || data.length === 0) return

      const query = this.createSelectorQuery()
      query.select('#pieCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res || !res[0] || !res[0].node) {
            this.drawChartLegacy()
            return
          }

          const canvas = res[0].node
          const ctx = canvas.getContext('2d')
          const dpr = wx.getSystemInfoSync().pixelRatio
          const size = res[0].width

          canvas.width = size * dpr
          canvas.height = size * dpr
          ctx.scale(dpr, dpr)

          this.renderRing(ctx, size, data)
        })
    },

    /**
     * 渲染环形图
     */
    renderRing(ctx, size, data) {
      ctx.clearRect(0, 0, size, size)

      const total = data.reduce((sum, d) => sum + d.value, 0)
      if (total === 0) return

      const cx = size / 2
      const cy = size / 2
      const outerRadius = size * 0.38
      const innerRadius = size * 0.25
      const startAngle = -Math.PI / 2 // 从12点钟方向开始

      let currentAngle = startAngle

      data.forEach((item) => {
        const sliceAngle = (item.value / total) * Math.PI * 2

        // 绘制扇形
        ctx.beginPath()
        ctx.moveTo(
          cx + innerRadius * Math.cos(currentAngle),
          cy + innerRadius * Math.sin(currentAngle)
        )
        ctx.arc(cx, cy, outerRadius, currentAngle, currentAngle + sliceAngle)
        ctx.arc(cx, cy, innerRadius, currentAngle + sliceAngle, currentAngle, true)
        ctx.closePath()

        ctx.fillStyle = item.color
        ctx.fill()

        // 扇形之间留白线
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2
        ctx.stroke()

        currentAngle += sliceAngle
      })
    },

    /**
     * 旧版Canvas降级
     */
    drawChartLegacy() {
      const ctx = wx.createCanvasContext('pieCanvas', this)
      const data = this.data.data
      if (!data || data.length === 0) return

      const size = this.data.canvasSize
      const total = data.reduce((sum, d) => sum + d.value, 0)
      if (total === 0) return

      const cx = size / 2
      const cy = size / 2
      const outerR = size * 0.38
      const innerR = size * 0.25
      let currentAngle = -Math.PI / 2

      data.forEach((item) => {
        const sliceAngle = (item.value / total) * Math.PI * 2

        // Draw arc segments manually
        const steps = Math.max(Math.floor(sliceAngle * 20), 2)
        for (let r = innerR; r <= outerR; r += 2) {
          ctx.setStrokeStyle(item.color)
          ctx.setLineWidth(2)
          ctx.beginPath()
          for (let i = 0; i <= steps; i++) {
            const a = currentAngle + (sliceAngle * i) / steps
            const x = cx + r * Math.cos(a)
            const y = cy + r * Math.sin(a)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.stroke()
        }

        currentAngle += sliceAngle
      })

      ctx.draw()
    }
  }
})
