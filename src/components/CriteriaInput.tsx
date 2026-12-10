import { Check, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { EFFORT_META, RubricConfig } from '../data/hustRubric2026';
import { ScoreEvaluation } from '../engine/optimizer';

export type CriteriaFilter = 'all' | 'incomplete' | 'completed';

interface CriteriaInputProps {
  rubric: RubricConfig;
  scores: Record<string, number>;
  evaluation: ScoreEvaluation;
  simulatedIds: Set<string>;
  expandedGroups: Record<string, boolean>;
  searchQuery: string;
  filterMode: CriteriaFilter;
  onSearchChange: (val: string) => void;
  onFilterChange: (mode: CriteriaFilter) => void;
  onToggleGroup: (groupId: string) => void;
  onScoreChange: (criterionId: string, value: number) => void;
}

export function CriteriaInput({
  rubric,
  scores,
  evaluation,
  simulatedIds,
  expandedGroups,
  searchQuery,
  filterMode,
  onSearchChange,
  onFilterChange,
  onToggleGroup,
  onScoreChange,
}: CriteriaInputProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <div>
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Tick chọn tiêu chí đã đạt (58 tiêu chí)</h2>
          <p className="panel-subtitle">
            Bấm trực tiếp vào từng tiêu chí bạn đã đạt để tính tổng điểm và xem lộ trình tối ưu.
          </p>
        </div>
      </div>

      <div className="criteria-toolbar">
        <div className="search-input-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Tìm tiêu chí (VD: họp lớp, ngoại ngữ, hiến máu, CLB...)"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`pill-btn ${filterMode === 'all' ? 'active' : ''}`}
            onClick={() => onFilterChange('all')}
          >
            Tất cả
          </button>
          <button
            type="button"
            className={`pill-btn ${filterMode === 'incomplete' ? 'active' : ''}`}
            onClick={() => onFilterChange('incomplete')}
          >
            Chưa đạt
          </button>
          <button
            type="button"
            className={`pill-btn ${filterMode === 'completed' ? 'active' : ''}`}
            onClick={() => onFilterChange('completed')}
          >
            Đã đạt
          </button>
        </div>
      </div>

      {rubric.groups.map((group) => {
        const gEval = evaluation.groups[group.id];
        const isOpen = Boolean(expandedGroups[group.id]) || normalizedQuery.length > 0;

        const filteredSubGroups = group.subGroups
          .map((sub) => {
            const visibleCriteria = sub.criteria.filter((item) => {
              const val = scores[item.id] ?? 0;
              if (filterMode === 'incomplete' && val >= item.maxPoints) return false;
              if (filterMode === 'completed' && val <= 0) return false;
              if (normalizedQuery) {
                const hay = `${item.title} ${item.hint} ${sub.title} ${group.title}`.toLowerCase();
                if (!hay.includes(normalizedQuery)) return false;
              }
              return true;
            });
            return { sub, visibleCriteria };
          })
          .filter((entry) => entry.visibleCriteria.length > 0);

        if (filteredSubGroups.length === 0) return null;

        return (
          <div key={group.id} id={`group-${group.id}`} className="group-card">
            <button
              type="button"
              className="group-card-header"
              onClick={() => onToggleGroup(group.id)}
              aria-expanded={isOpen}
            >
              <div className="group-header-left">
                <span className="group-chevron">
                  {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </span>
                <div className="group-header-title">
                  {group.code}: {group.title}
                </div>
              </div>
              <div className="group-header-right">
                <span className={`cap-chip ${gEval.isFull ? 'full' : ''}`}>
                  {gEval.cappedScore} / {group.maxPoints}đ
                </span>
              </div>
            </button>

            {isOpen && (
              <div className="group-card-body">
                {filteredSubGroups.map(({ sub, visibleCriteria }) => {
                  const sEval = gEval.subGroups[sub.id];
                  return (
                    <div key={sub.id} className="subgroup-block">
                      <div className="subgroup-header">
                        <span className="subgroup-title">
                          {sub.code}. {sub.title}
                        </span>
                        <span className="subgroup-cap">
                          {sEval.cappedScore}/{sub.maxPoints}đ
                          {sEval.overflow > 0 && (
                            <span className="overflow-note">(dư {sEval.overflow}đ)</span>
                          )}
                        </span>
                      </div>

                      {visibleCriteria.map((item) => {
                        const val = scores[item.id] ?? 0;
                        const isChecked = val >= item.maxPoints;
                        const isSim = simulatedIds.has(item.id);
                        const effortInfo = EFFORT_META[item.effort];

                        return (
                          <div
                            key={item.id}
                            className={`criterion-row criterion-tick-row ${
                              isSim ? 'simulated' : isChecked ? 'is-checked' : ''
                            }`}
                            role="checkbox"
                            aria-checked={isChecked}
                            tabIndex={0}
                            onClick={() => onScoreChange(item.id, isChecked ? 0 : item.maxPoints)}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault();
                                onScoreChange(item.id, isChecked ? 0 : item.maxPoints);
                              }
                            }}
                          >
                            <div className="criterion-tick-left">
                              <span className={`event-checkbox ${isChecked ? 'checked' : ''}`}>
                                {isChecked && <Check size={13} strokeWidth={3} />}
                              </span>

                              <div className="criterion-main">
                                <div className="criterion-title">{item.title}</div>
                                <div className="criterion-meta">
                                  <span className="meta-tag">{effortInfo.label}</span>
                                  {item.autoEvaluated && (
                                    <span className="meta-tag auto">Hệ thống tự chấm</span>
                                  )}
                                  {isSim && (
                                    <span className="meta-tag sim-badge">Đang mô phỏng tối ưu</span>
                                  )}
                                  <span className="criterion-hint">{item.hint}</span>
                                </div>
                              </div>
                            </div>

                            <div className="criterion-controls">
                              <span
                                className={`criterion-pts-pill mono ${
                                  isChecked ? 'is-earned' : ''
                                }`}
                              >
                                {isChecked ? `+${item.maxPoints}đ` : `0 / ${item.maxPoints}đ`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
