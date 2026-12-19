import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';

export interface EChartBoxHandle {
  getDataURL: (opts?: { backgroundColor?: string; pixelRatio?: number }) => string | null;
  getInstance: () => echarts.ECharts | null;
}

interface EChartBoxProps {
  option: EChartsOption;
  className?: string;
  style?: React.CSSProperties;
  loading?: boolean;
}

export const EChartBox = forwardRef<EChartBoxHandle, EChartBoxProps>(
  ({ option, className = 'w-full h-80', style, loading = false }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const chartRef = useRef<echarts.ECharts | null>(null);

    useImperativeHandle(ref, () => ({
      getDataURL: (opts) => {
        if (!chartRef.current) return null;
        return chartRef.current.getDataURL({
          type: 'png',
          pixelRatio: opts?.pixelRatio ?? 2,
          backgroundColor: opts?.backgroundColor ?? '#ffffff',
        });
      },
      getInstance: () => chartRef.current,
    }));

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const chart = echarts.init(el);
      chartRef.current = chart;

      const observer = new ResizeObserver(() => {
        if (el.clientWidth > 0 && el.clientHeight > 0) {
          chart.resize();
        }
      });
      observer.observe(el);

      return () => {
        observer.disconnect();
        chart.dispose();
        chartRef.current = null;
      };
    }, []);

    useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;
      if (loading) {
        chart.showLoading('default', {
          text: '数据加载中...',
          color: '#138548',
          textColor: '#514d48',
          maskColor: 'rgba(255,255,255,0.82)',
        });
      } else {
        chart.hideLoading();
        chart.setOption(option, { notMerge: true });
      }
    }, [option, loading]);

    return <div ref={containerRef} className={className} style={style} />;
  }
);

EChartBox.displayName = 'EChartBox';
