import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import type { ChartDataset, ChartType } from 'chart.js';

interface DashboardChartProps {
  type: Extract<ChartType, 'bar' | 'line' | 'doughnut'>;
  labels: string[];
  datasets: Array<ChartDataset<'bar' | 'line' | 'doughnut', number[]>>;
  currency?: string;
}

export function DashboardChart({ type, labels, datasets, currency = 'PKR' }: DashboardChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!Array.isArray(labels) || !Array.isArray(datasets)) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const isDoughnut = type === 'doughnut';
    chartRef.current = new Chart(canvas, {
      type,
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: isDoughnut ? 'bottom' : 'top' },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const raw = isDoughnut ? ctx.parsed : (ctx.parsed?.y ?? ctx.parsed);
                const val = Number(raw ?? 0);
                const lbl = ctx.dataset?.label || ctx.label || '';
                return lbl ? `${lbl}: ${currency} ${val.toLocaleString()}` : `${currency} ${val.toLocaleString()}`;
              },
            },
          },
        },
        scales: isDoughnut
          ? undefined
          : {
              y: {
                beginAtZero: true,
                ticks: {
                  callback: (v) => `${currency} ${Number(v).toLocaleString()}`,
                },
              },
            },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [type, labels, datasets, currency]);

  if (!Array.isArray(labels) || !Array.isArray(datasets)) return null;

  return (
    <div className="relative h-72 w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}
