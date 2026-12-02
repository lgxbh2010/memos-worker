import React, { useMemo } from 'react';
import type { Stats, TimelineData } from '../types/memo';

interface OverviewCardProps {
  stats: Stats | null;
  tagsCount: number;
  timeline: TimelineData;
  selectedDate: { year: number; month: number; day: number } | null;
  onSelectDate: (d: { year: number; month: number; day: number } | null) => void;
}

interface HeatCell {
  key: string;
  year: number;
  month: number;
  day: number;
  count: number;
  isFuture: boolean;
}

export const OverviewCard: React.FC<OverviewCardProps> = ({
  stats,
  tagsCount,
  timeline,
  selectedDate,
  onSelectDate,
}) => {
  const heatmapColumns = useMemo(() => {
    const today = new Date();
    const endDow = today.getDay();
    const totalCols = 14;
    const totalDays = (totalCols - 1) * 7 + (endDow + 1);
    const startDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - (totalDays - 1)
    );

    const cols: HeatCell[][] = [];
    for (let c = 0; c < totalCols; c++) {
      const col: HeatCell[] = [];
      for (let r = 0; r < 7; r++) {
        const offset = c * 7 + r;
        const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + offset);
        const y = d.getFullYear();
        const m = d.getMonth() + 1;
        const day = d.getDate();
        const isFuture = d.getTime() > today.getTime();
        const count = timeline?.[String(y)]?.months?.[String(m)]?.days?.[String(day)]?.count || 0;
        col.push({
          key: `${y}-${m}-${day}`,
          year: y,
          month: m,
          day,
          count,
          isFuture,
        });
      }
      cols.push(col);
    }
    return cols;
  }, [timeline]);

  const activeDaysCount = useMemo(
    () => heatmapColumns.flat().filter((c) => !c.isFuture && c.count > 0).length,
    [heatmapColumns]
  );

  return (
    <section className="overview-card" aria-label="记录概览与热力图">
      <div className="overview-metrics">
        <div className="overview-metric">
          <span className="overview-num mono">{stats ? stats.memos : '—'}</span>
          <span className="overview-label">总笔记</span>
        </div>
        <div className="overview-metric">
          <span className="overview-num mono">{tagsCount}</span>
          <span className="overview-label">标签</span>
        </div>
        <div className="overview-metric">
          <span className="overview-num mono">{activeDaysCount}</span>
          <span className="overview-label">活跃天</span>
        </div>
      </div>

      <div className="overview-heatmap-wrap">
        <div className="heatmap-grid cols-14" role="grid" aria-label="近 14 周记录热力图">
          {heatmapColumns.map((col, ci) => (
            <div className="heatmap-col" key={ci}>
              {col.map((cell) => {
                if (cell.isFuture) {
                  return <div key={cell.key} className="heatmap-cell" style={{ opacity: 0.25 }} />;
                }
                const lvl =
                  cell.count === 0
                    ? ''
                    : cell.count === 1
                    ? 'lvl-1'
                    : cell.count <= 3
                    ? 'lvl-2'
                    : cell.count <= 5
                    ? 'lvl-3'
                    : 'lvl-4';
                const isSel =
                  selectedDate &&
                  selectedDate.year === cell.year &&
                  selectedDate.month === cell.month &&
                  selectedDate.day === cell.day;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    className={`heatmap-cell ${lvl} ${cell.count > 0 ? 'clickable' : ''} ${
                      isSel ? 'selected' : ''
                    }`}
                    title={`${cell.year}-${String(cell.month).padStart(2, '0')}-${String(
                      cell.day
                    ).padStart(2, '0')} · ${cell.count} 条笔记`}
                    onClick={() => {
                      if (cell.count === 0) return;
                      if (isSel) {
                        onSelectDate(null);
                      } else {
                        onSelectDate({ year: cell.year, month: cell.month, day: cell.day });
                      }
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>

        <div className="heatmap-legend" aria-hidden="true">
          <span style={{ marginRight: 'auto', fontSize: 11 }}>近 14 周记录</span>
          <span>少</span>
          <span className="heatmap-legend-box" style={{ background: 'var(--heat-0)' }} />
          <span className="heatmap-legend-box" style={{ background: 'var(--heat-1)' }} />
          <span className="heatmap-legend-box" style={{ background: 'var(--heat-2)' }} />
          <span className="heatmap-legend-box" style={{ background: 'var(--heat-3)' }} />
          <span className="heatmap-legend-box" style={{ background: 'var(--heat-4)' }} />
          <span>多</span>
        </div>
      </div>
    </section>
  );
};
