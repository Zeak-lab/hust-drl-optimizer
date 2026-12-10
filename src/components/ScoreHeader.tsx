import { ArrowRight, ExternalLink } from 'lucide-react';
import { RubricConfig } from '../data/hustRubric2026';
import { ScoreEvaluation } from '../engine/optimizer';

interface ScoreHeaderProps {
  rubric: RubricConfig;
  currentEval: ScoreEvaluation;
  projectedEval: ScoreEvaluation;
  activeGroupId: string | null;
  onSelectGroup: (groupId: string) => void;
}

export function ScoreHeader({
  rubric,
  currentEval,
  projectedEval,
  activeGroupId,
  onSelectGroup,
}: ScoreHeaderProps) {
  const gain = projectedEval.totalCapped - currentEval.totalCapped;

  return (
    <section className="scoreboard-section">
      <div className="container">
        <div className="hero-head">
          <div>
            <h1 className="hero-title">Tối ưu Điểm Rèn Luyện Bách khoa</h1>
            <p className="hero-desc">
              Nhập điểm hiện có theo khung kỳ <strong>{rubric.semester}</strong> (5 nhóm, 13 mục con,
              58 tiêu chí). Hệ thống tự động tính trần 2 cấp và xếp ưu tiên hoạt động cho điểm cao nhất.
            </p>
          </div>
          <a
            className="source-pill"
            href="https://ctsv.hust.edu.vn/cham-diem-ren-luyen"
            target="_blank"
            rel="noreferrer"
          >
            <span>Nguồn: ctsv.hust.edu.vn ({rubric.semester})</span>
            <ExternalLink size={13} />
          </a>
        </div>

        <div className="scoreboard-grid">
          <div className="score-hero-card">
            <div>
              <div className="score-row">
                <span className="score-label">Tổng điểm hiện có</span>
                <span className={`rank-badge ${currentEval.rank.tone}`}>
                  {currentEval.rank.label}
                </span>
              </div>
              <div className="score-big">
                <span className="score-number mono">{currentEval.totalCapped}</span>
                <span className="score-denom">/ {currentEval.totalMax}</span>
                {gain > 0 && (
                  <span className="score-arrow mono">
                    <ArrowRight size={13} />
                    {projectedEval.totalCapped} (+{gain})
                  </span>
                )}
              </div>
            </div>

            <div className="score-meta-row">
              <span>Dự kiến sau tối ưu</span>
              <span className={`rank-badge ${projectedEval.rank.tone}`}>
                {projectedEval.totalCapped}đ · {projectedEval.rank.label}
              </span>
            </div>
          </div>

          <div className="groups-overview-card">
            <div className="groups-overview-head">
              <span className="score-label">Phân bổ trần điểm theo 5 nhóm tiêu chí</span>
              <div className="legend">
                <span className="legend-item">
                  <span className="legend-swatch current" />
                  Hiện có
                </span>
                <span className="legend-item">
                  <span className="legend-swatch projected" />
                  Tối ưu thêm
                </span>
                <span className="legend-item">
                  <span className="legend-swatch full" />
                  Đã chạm trần
                </span>
              </div>
            </div>

            <div className="group-bars">
              {rubric.groups.map((group) => {
                const cur = currentEval.groups[group.id];
                const proj = projectedEval.groups[group.id];
                const curPct = Math.min(100, (cur.cappedScore / group.maxPoints) * 100);
                const projPct = Math.min(100, (proj.cappedScore / group.maxPoints) * 100);
                const delta = proj.cappedScore - cur.cappedScore;

                return (
                  <button
                    key={group.id}
                    type="button"
                    className={`group-bar-item ${activeGroupId === group.id ? 'active' : ''}`}
                    onClick={() => onSelectGroup(group.id)}
                    title={group.title}
                  >
                    <div className="group-bar-top">
                      <span className="group-code">{group.code}</span>
                      {cur.isFull && <span className="group-full-tag">Trần</span>}
                    </div>
                    <div className="group-short-name">{group.shortTitle}</div>
                    <div className="group-bar-nums mono">
                      <span>
                        <strong>{cur.cappedScore}</strong>/{group.maxPoints}
                      </span>
                      {delta > 0 && <span className="group-bar-delta">+{delta}</span>}
                    </div>
                    <div className="progress-track">
                      <div className="progress-projected" style={{ width: `${projPct}%` }} />
                      <div
                        className={`progress-current ${cur.isFull ? 'is-full' : ''}`}
                        style={{ width: `${curPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
