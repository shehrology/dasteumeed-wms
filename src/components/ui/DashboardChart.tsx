import React, { useEffect, useRef } from 'react';
import { Chart, BarController, BarElement, LineController, LineElement, PointElement, ArcElement, CategoryScale, LinearScale, Tooltip, Legend, ChartConfiguration } from 'chart.js';

Chart.register(BarController, BarElement, LineController, LineElement, PointElement, ArcElement, CategoryScale, LinearScale, Tooltip, Legend);

interface Props {
  type: 'bar' | 'line' | 'doughnut';
  labels: string[];
  datasets: Array<{ label: string; data: number[]; backgroundColor?: string | string[]; borderColor?: string; fill?: boolean }>;
  height?: number;
  currency?: boolean;
}

export function DashboardChart({ type, labels, datasets, height = 240, currency = true }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }

    const isPie = type === 'doughnut';
    const cfg: ChartConfiguration = {
      type,
      data: { labels, datasets: datasets.map(d => ({ ...d, tension: type === 'line' ? 0.3 : undefined, borderWidth: isPie ? 1 : 2 })) },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const raw = Number(ctx.parsed?.y ?? ctx.parsed ?? 0);
                return `${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${currency ? 'Rs ' + raw.toLocaleString() : raw.toLocaleString()}`;
              },
            },
          },
        },
        scales: isPie ? undefined : {
          y: {
            beginAtZero: true,
            ticks: { callback: (v) => (currency ? `Rs ${Number(v).toLocaleString()}` : String(v)) },
          },
        },
      },
    };
    chartRef.current = new Chart(canvas, cfg);
    return () => { chartRef.current?.destroy(); chartRef.current = null; };
  }, [type, labels, datasets, currency]);

  const hasData = datasets.some(d => d.data.some(v => Number(v) > 0));
  if (!hasData) return <div className="flex h-56 items-center justify-center text-sm text-gray-400">No approved data for this period.</div>;

  return <div style={{ height }} className="relative w-full"><canvas ref={canvasRef} /></div>;
}
