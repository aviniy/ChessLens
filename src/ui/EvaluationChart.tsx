import { useEffect, useRef } from 'react'
import { Chart, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js'
import type { Plugin } from 'chart.js'
import { Activity } from 'lucide-react'
import { copy, scoreLabel, scoreValue } from './copy'
import type { ChartPointView, Language } from './types'

Chart.register(LineController, LineElement, LinearScale, PointElement, Tooltip, Filler)

type EvalDatum = { x: number; y: number | null; point?: ChartPointView }

interface ChartProps {
  points: ChartPointView[]
  selected: number
  lastPly: number
  language: Language
  onNavigate: (ply: number) => void
}

const evalLimit = 6

export function EvaluationChart({ points, selected, lastPly, language, onNavigate }: ChartProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const chart = useRef<Chart<'line', EvalDatum[]> | null>(null)
  const view = useRef({ selected, onNavigate, lastPly })
  const t = copy[language]

  useEffect(() => {
    view.current = { selected, onNavigate, lastPly }
  }, [selected, onNavigate, lastPly])

  useEffect(() => {
    if (!canvas.current) return
    const cursor: Plugin<'line'> = {
      id: 'selected-ply',
      afterDatasetsDraw({ ctx, scales, chartArea }) {
        if (view.current.lastPly === 0) return
        const x = scales.x.getPixelForValue(view.current.selected)
        ctx.save()
        ctx.beginPath()
        ctx.setLineDash([3, 4])
        ctx.strokeStyle = '#a59e91'
        ctx.moveTo(x, chartArea.top)
        ctx.lineTo(x, chartArea.bottom)
        ctx.stroke()
        ctx.restore()
      },
    }
    const instance = new Chart<'line', EvalDatum[]>(canvas.current, {
      type: 'line',
      plugins: [cursor],
      data: {
        datasets: [{
          data: [],
          borderColor: '#f7b955',
          borderWidth: 2,
          fill: { target: 'origin', above: '#f7b95523', below: '#8c83ee28' },
          pointBackgroundColor: '#f7b955',
          pointBorderColor: '#171a21',
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0.15,
        }],
      },
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: false, axis: 'x' },
        normalized: true,
        scales: {
          x: {
            type: 'linear', min: 0, max: 1,
            grid: { drawTicks: false, color: '#282c34' }, border: { display: false },
            ticks: { color: '#a2a7b3', precision: 0, maxTicksLimit: 9, padding: 7, font: { size: 10 } },
          },
          y: {
            type: 'linear', min: -evalLimit, max: evalLimit,
            grid: { drawTicks: false, color: (context) => context.tick.value === 0 ? '#5b5760' : '#282c34' }, border: { display: false },
            ticks: {
              color: '#a2a7b3', stepSize: 3, padding: 7, font: { size: 10 },
              callback: (number) => Number(number) > 0 ? `+${number}` : number,
            },
          },
        },
        plugins: {
          tooltip: {
            displayColors: false,
            backgroundColor: '#252931',
            titleColor: '#f0ede5',
            bodyColor: '#f7b955',
            callbacks: {
              title: (items) => (items[0]?.raw as EvalDatum | undefined)?.point?.label ?? '',
              label: (item) => scoreLabel((item.raw as EvalDatum).point?.score),
            },
          },
        },
        onClick(event, _elements, current) {
          if (event.x === null || !view.current.lastPly) return
          const ply = Math.round(current.scales.x.getValueForPixel(event.x) ?? 0)
          view.current.onNavigate(Math.max(0, Math.min(ply, view.current.lastPly)))
        },
      },
    })
    chart.current = instance
    return () => {
      instance.destroy()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    const instance = chart.current
    if (!instance) return
    const byPly = new Map(points.map((point) => [point.ply, point]))
    instance.data.datasets[0].data = Array.from({ length: lastPly + 1 }, (_, ply) => {
      const point = byPly.get(ply)
      if (!point) return { x: ply, y: null }
      const relative = scoreValue(point.score, evalLimit * 100) / 100
      return { x: ply, y: Math.max(-evalLimit, Math.min(evalLimit, relative)), point }
    })
    if (instance.options.scales?.x) instance.options.scales.x.max = Math.max(1, lastPly)
    instance.update('none')
  }, [points, lastPly, selected])

  return (
    <section className="cl-card cl-chart" aria-label={t.evaluationGraph}>
      <header className="cl-section-header">
        <h2><Activity aria-hidden="true" />{t.evaluation}</h2>
        <span>{t.evalPerspective}</span>
      </header>
      <div className={`cl-chart-canvas${points.length ? ' cl-chart-interactive' : ''}`}>
        <canvas ref={canvas} aria-label={t.evaluationGraph} role="img" />
        {points.length === 0 && <span className="cl-chart-empty">{t.graphEmpty}</span>}
      </div>
    </section>
  )
}
