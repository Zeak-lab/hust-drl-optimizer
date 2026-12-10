import { AlertTriangle, Check, CheckCircle2, Sparkles, Undo2 } from 'lucide-react';
import { EFFORT_META, EffortLevel } from '../data/hustRubric2026';
import { OptimizationConstraints, OptimizationResult } from '../engine/optimizer';

interface OptimizerPanelProps {
  result: OptimizationResult;
  constraints: OptimizationConstraints;
  simulatedIds: Set<string>;
  onChangeConstraints: (next: OptimizationConstraints) => void;
  onToggleSimulateStep: (criterionId: string, targetScore: number) => void;
  onApplyAllPlan: () => void;
  onClearSimulation: () => void;
}

const TARGET_PRESETS = [
  { score: 80, label: 'Loại Tốt' },
  { score: 90, label: 'Xuất sắc' },
  { score: 100, label: 'Tối đa' },
];

export function OptimizerPanel({
  result,
  constraints,
  simulatedIds,
  onChangeConstraints,
  onToggleSimulateStep,
  onApplyAllPlan,
  onClearSimulation,
}: OptimizerPanelProps) {
  const { currentEvaluation, projectedEvaluation, steps, saturatedGroups, saturatedSubGroups } =
    result;

  const hasSaturation = saturatedGroups.length > 0 || saturatedSubGroups.length > 0;

  return (
    <aside className="optimizer-column">
      <div className="optimizer-card">
        <div className="optimizer-head">
          <div className="panel-title">Lộ trình tối ưu điểm tối đa</div>
          <p className="panel-subtitle">
            Xếp hạng theo tỷ suất điểm thực nhận / công sức, bỏ qua các nhóm đã chạm trần.
          </p>

          <div className="target-pills">
            {TARGET_PRESETS.map((preset) => (
              <button
                key={preset.score}
                type="button"
                className={`target-btn ${constraints.targetScore === preset.score ? 'active' : ''}`}
                onClick={() =>
                  onChangeConstraints({ ...constraints, targetScore: preset.score })
                }
              >
                <span className="target-btn-val">{preset.score}đ</span>
                <span className="target-btn-lbl">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="constraints-box">
          <div className="constraint-row">
            <label htmlFor="effort-select">Giới hạn công sức</label>
            <select
              id="effort-select"
              className="constraint-select"
              value={constraints.maxEffort}
              onChange={(e) =>
                onChangeConstraints({
                  ...constraints,
                  maxEffort: e.target.value as EffortLevel,
                })
              }
            >
              <option value="quick">Chỉ việc rất nhanh (online / 15–60p)</option>
              <option value="medium">Nhanh &amp; Dễ làm (sự kiện 1 buổi)</option>
              <option value="hard">Bao gồm việc cần đầu tư</option>
              <option value="longterm">Tất cả (kể cả chứng chỉ / giải)</option>
            </select>
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={constraints.excludeGpaDependent}
              onChange={(e) =>
                onChangeConstraints({
                  ...constraints,
                  excludeGpaDependent: e.target.checked,
                })
              }
            />
            <span>Khóa GPA (không gợi ý tiêu chí phụ thuộc điểm học tập)</span>
          </label>
        </div>

        {hasSaturation && (
          <div className="cap-alert">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Tránh lãng phí công sức:</strong>{' '}
                {saturatedGroups.length > 0 && (
                  <span>
                    {saturatedGroups.map((g) => g.code).join(', ')} đã chạm trần điểm tối đa.{' '}
                  </span>
                )}
                {saturatedSubGroups.length > 0 && (
                  <span>
                    Mục {saturatedSubGroups.map((s) => s.subGroup.code).join(', ')} đã đủ trần mục
                    con — làm thêm không tăng điểm.
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="plan-body">
          <div className="plan-summary-bar">
            <span>
              {steps.length > 0
                ? `${steps.length} việc ưu tiên · +${
                    projectedEvaluation.totalCapped - currentEvaluation.totalCapped
                  }đ`
                : 'Không cần bổ sung thêm'}
            </span>
            <span className="mono">
              Tối đa theo bộ lọc: <strong>{result.maxPossibleWithFilters}đ</strong>
            </span>
          </div>

          {currentEvaluation.totalCapped >= constraints.targetScore ? (
            <div className="plan-empty">
              <CheckCircle2 size={20} style={{ marginBottom: '6px' }} />
              <div>
                Bạn đã đạt {currentEvaluation.totalCapped}đ (vượt mục tiêu {constraints.targetScore}
                đ). Hãy thử chọn mục tiêu cao hơn để tối đa hóa điểm.
              </div>
            </div>
          ) : steps.length === 0 ? (
            <div className="plan-empty" style={{ background: 'var(--warn-soft)', color: 'var(--warn)', borderColor: 'var(--warn-border)' }}>
              Không tìm thấy hoạt động phù hợp với bộ lọc hiện tại. Hãy nới rộng mức công sức hoặc
              bỏ khóa GPA.
            </div>
          ) : (
            <>
              <div className="plan-steps">
                {steps.map((step, idx) => {
                  const isSim = simulatedIds.has(step.criterion.id);
                  const effortMeta = EFFORT_META[step.criterion.effort];

                  return (
                    <div
                      key={step.criterion.id}
                      className={`plan-step-card ${isSim ? 'is-simulated' : ''}`}
                    >
                      <div className="step-top">
                        <span className="step-group-tag">
                          #{idx + 1} · {step.groupCode} ({step.subGroupCode})
                        </span>
                        <span className="step-gain-badge">+{step.effectiveGain}đ thực tế</span>
                      </div>

                      <div className="step-title">{step.criterion.title}</div>
                      <div className="step-hint">{step.criterion.hint}</div>

                      <div className="step-footer">
                        <span className="step-effort">
                          {effortMeta.label} · {effortMeta.timeHint}
                        </span>
                        <button
                          type="button"
                          className={`btn btn-sm ${isSim ? 'btn-primary' : ''}`}
                          onClick={() =>
                            onToggleSimulateStep(step.criterion.id, step.suggestedTargetScore)
                          }
                        >
                          {isSim ? (
                            <>
                              <Check size={13} /> Đã mô phỏng
                            </>
                          ) : (
                            'Mô phỏng'
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!result.isTargetReachable && (
                <div className="cap-alert" style={{ margin: '12px 0 0' }}>
                  Với bộ lọc hiện tại, điểm cao nhất đạt được là{' '}
                  <strong>{projectedEvaluation.totalCapped}đ</strong> (còn thiếu{' '}
                  {constraints.targetScore - projectedEvaluation.totalCapped}đ so với mục tiêu{' '}
                  {constraints.targetScore}đ).
                </div>
              )}

              <div className="plan-actions-footer">
                <button type="button" className="btn btn-primary" onClick={onApplyAllPlan}>
                  <Sparkles size={14} />
                  Áp dụng toàn bộ lộ trình
                </button>
                {simulatedIds.size > 0 && (
                  <button type="button" className="btn" onClick={onClearSimulation}>
                    <Undo2 size={14} />
                    Hoàn tác
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
