import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Lightbulb,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DbSyncStats, SyncStatusMessage } from '../App';
import { HustEvent, buildCriterionLookup } from '../data/events2026';
import { RubricConfig } from '../data/hustRubric2026';
import { EventAssignment, EventOptimizationResult } from '../engine/eventOptimizer';

type EventFilter = 'all' | 'selected' | 'multi';
type EventFlowStep = 'select' | 'result';

interface EventModeWorkspaceProps {
  rubric: RubricConfig;
  allEvents: HustEvent[];
  selectedIds: number[];
  directCheckedIds: Set<string>;
  result: EventOptimizationResult;
  dbStats: DbSyncStats | null;
  isSyncingEvents: boolean;
  syncMessage: SyncStatusMessage | null;
  onSyncNewEvents: (token?: string) => void;
  onToggleEvent: (id: number) => void;
  onToggleDirectCriterion: (criterionId: string) => void;
  onAddBulkIds: (ids: number[]) => void;
  onClearAll: () => void;
  onLoadDemoEvents: () => void;
}

export function EventModeWorkspace({
  rubric,
  allEvents,
  selectedIds,
  directCheckedIds,
  result,
  dbStats,
  isSyncingEvents,
  syncMessage,
  onSyncNewEvents,
  onToggleEvent,
  onToggleDirectCriterion,
  onAddBulkIds,
  onClearAll,
  onLoadDemoEvents,
}: EventModeWorkspaceProps) {
  const [step, setStep] = useState<EventFlowStep>('select');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<EventFilter>('all');
  const [bulkInput, setBulkInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    g1: true,
    g2: true,
    g3: true,
    g4: true,
    g5: true,
  });

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const { byId } = useMemo(() => buildCriterionLookup(rubric), [rubric]);

  const multiCount = useMemo(
    () => allEvents.filter((e) => e.matchedCriterionIds.length > 1).length,
    [allEvents],
  );

  // Map criterionId -> optimally assigned event
  const assignmentByCriterion = useMemo(() => {
    const map = new Map<string, EventAssignment>();
    for (const a of result.assignments) {
      if (a.status === 'assigned' && a.assignedCriterion) {
        map.set(a.assignedCriterion.id, a);
      }
    }
    return map;
  }, [result.assignments]);

  // Map criterionId -> unselected events that can satisfy it (for quick hunt suggestions)
  const availableEventsByCriterion = useMemo(() => {
    const map = new Map<string, HustEvent[]>();
    for (const ev of allEvents) {
      if (selectedSet.has(ev.id)) continue;
      for (const cId of ev.matchedCriterionIds) {
        const list = map.get(cId) ?? [];
        if (list.length < 2) {
          list.push(ev);
          map.set(cId, list);
        }
      }
    }
    return map;
  }, [allEvents, selectedSet]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEvents.filter((ev) => {
      if (filter === 'selected' && !selectedSet.has(ev.id)) return false;
      if (filter === 'multi' && ev.matchedCriterionIds.length < 2) return false;
      if (!q) return true;
      if (String(ev.id).includes(q)) return true;
      if (ev.title.toLowerCase().includes(q)) return true;
      return ev.criteria.some((c) => c.toLowerCase().includes(q));
    });
  }, [allEvents, filter, search, selectedSet]);

  const handleBulkAdd = () => {
    const parsed = bulkInput
      .split(/[\s,;]+/)
      .map((token) => Number(token.replace(/[^0-9]/g, '')))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (parsed.length > 0) {
      onAddBulkIds(parsed);
      setBulkInput('');
    }
  };

  const redundantList = result.assignments.filter((a) => a.status !== 'assigned');

  const scrollToGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: true }));
    requestAnimationFrame(() => {
      const el = document.getElementById(`tc-board-${groupId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // STEP 1: Full-width Event Selection View
  if (step === 'select') {
    return (
      <div className="flow-container">
        <div className="flow-header-bar">
          <div>
            <h2 className="flow-title">
              Bước 1 · Chọn các sự kiện đã tham gia ({selectedIds.length} / {allEvents.length})
            </h2>
            <p className="panel-subtitle">
              Tick chọn hoặc dán mã ID sự kiện kỳ {rubric.semester} (ID 15857–16078), sau đó bấm
              mũi tên để xem bảng điểm tối ưu chi tiết.
            </p>
          </div>

          <div className="flow-header-actions">
            <button
              type="button"
              className="btn"
              onClick={() => onSyncNewEvents(tokenInput)}
              disabled={isSyncingEvents}
              title={`Tải thêm sự kiện mới từ ID #${(dbStats?.highestId ?? 16078) + 1} trở đi và lưu SQLite (10 từ/SK)`}
            >
              <RefreshCw size={14} className={isSyncingEvents ? 'spin-icon' : ''} />
              {isSyncingEvents ? 'Đang tải SK mới...' : 'Reset sự kiện'}
            </button>
            <button type="button" className="btn" onClick={onLoadDemoEvents}>
              <Sparkles size={14} />
              Thử bộ mẫu
            </button>
            {selectedIds.length > 0 && (
              <button type="button" className="btn" onClick={onClearAll}>
                <Trash2 size={14} />
                Bỏ chọn hết
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-cta-arrow"
              onClick={() => setStep('result')}
            >
              <span>Xem bảng điểm tối ưu ({result.evaluation.totalCapped}đ)</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Database Status & Sync Result Banner */}
        <div className="db-status-bar">
          <div className="db-status-left">
            <Database size={14} />
            <span>
              <strong>
                {dbStats?.provider === 'supabase' ? 'Supabase Cloud DB:' : 'Database SQLite:'}
              </strong>{' '}
              {dbStats ? dbStats.totalEvents : allEvents.length} sự kiện · ID mới nhất{' '}
              <span className="mono">#{dbStats?.highestId ?? allEvents[0]?.id ?? 16078}</span> · Tối
              đa <strong>10 từ/tên</strong>
              {dbStats && dbStats.dbSizeKb > 0 ? ` · ${dbStats.dbSizeKb} KB` : ''}
            </span>
          </div>
          {dbStats?.lastSyncedAt && (
            <span className="db-status-time">
              Cập nhật gần nhất: {new Date(dbStats.lastSyncedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        {syncMessage && (
          <div className={`sync-banner tone-${syncMessage.tone}`}>
            <div>{syncMessage.text}</div>
            {syncMessage.needsToken && (
              <div className="sync-token-row">
                <input
                  type="password"
                  className="search-input"
                  style={{ paddingLeft: '12px', height: '32px' }}
                  placeholder="Dán TokenCode từ CTSV (nếu cần xác thực) rồi bấm Thử lại..."
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onSyncNewEvents(tokenInput)}
                  disabled={isSyncingEvents || !tokenInput.trim()}
                >
                  Thử lại với Token
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bulk ID paste bar */}
        <div className="bulk-id-bar">
          <input
            type="text"
            className="search-input"
            style={{ paddingLeft: '12px' }}
            placeholder="Dán nhanh danh sách mã ID sự kiện (VD: 16040, 16063, 15999, 15880)"
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleBulkAdd();
            }}
          />
          <button type="button" className="btn btn-primary" onClick={handleBulkAdd}>
            <Plus size={14} />
            Thêm ID
          </button>
        </div>

        {/* Search + Filter */}
        <div className="criteria-toolbar">
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Tìm tên sự kiện, mã ID hoặc tên tiêu chí..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-pills">
            <button
              type="button"
              className={`pill-btn ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              Tất cả ({allEvents.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${filter === 'selected' ? 'active' : ''}`}
              onClick={() => setFilter('selected')}
            >
              Đã chọn ({selectedIds.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${filter === 'multi' ? 'active' : ''}`}
              onClick={() => setFilter('multi')}
            >
              Đa tiêu chí ({multiCount})
            </button>
          </div>
        </div>

        {/* Full-width Event List */}
        <div className="event-list-card event-list-full">
          {filteredEvents.length === 0 ? (
            <div className="event-empty">
              Không tìm thấy sự kiện phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const isSelected = selectedSet.has(ev.id);
              const isMulti = ev.matchedCriterionIds.length > 1;
              return (
                <div
                  key={ev.id}
                  className={`event-row ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onToggleEvent(ev.id)}
                  role="checkbox"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      onToggleEvent(ev.id);
                    }
                  }}
                >
                  <div className={`event-checkbox ${isSelected ? 'checked' : ''}`}>
                    {isSelected && <Check size={13} strokeWidth={3} />}
                  </div>

                  <div className="event-main">
                    <div className="event-title-line">
                      <span className="event-id-badge mono">#{ev.id}</span>
                      {isMulti && (
                        <span className="event-multi-badge">
                          {ev.matchedCriterionIds.length} tiêu chí
                        </span>
                      )}
                      <span className="event-title">{ev.title}</span>
                    </div>

                    <div className="event-criteria-tags">
                      {ev.matchedCriterionIds.map((cId) => {
                        const entry = byId[cId];
                        if (!entry) return null;
                        return (
                          <span key={cId} className="event-crit-chip">
                            <strong className="mono">
                              {entry.subGroup.code} (+{entry.criterion.maxPoints}đ)
                            </strong>{' '}
                            {entry.criterion.title}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Bottom CTA Bar with Arrow */}
        <div className="sticky-next-bar">
          <div className="sticky-next-info">
            <span>
              Đã chọn <strong>{selectedIds.length}</strong> sự kiện · Điểm tối ưu hiện tại:{' '}
              <strong className="mono">{result.evaluation.totalCapped} / 100 điểm</strong> (
              {result.evaluation.rank.label})
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-cta-arrow"
            onClick={() => setStep('result')}
          >
            <span>Tối ưu &amp; Xem bảng điểm từng mục</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  // STEP 2: Full-width TC1-TC5 Optimal Scoreboard View (Image 2 style)
  return (
    <div className="flow-container">
      {/* Top Action Row */}
      <div className="result-top-nav">
        <button type="button" className="btn" onClick={() => setStep('select')}>
          <ArrowLeft size={15} />
          <span>Quay lại chọn sự kiện ({selectedIds.length} đã chọn)</span>
        </button>

        <div className="result-top-meta">
          <div className="tick-color-legend">
            <span className="tick-legend-item">
              <span className="tick-legend-dot is-event" />
              Đạt từ sự kiện
            </span>
            <span className="tick-legend-item">
              <span className="tick-legend-dot is-manual" />
              Tick tay / Dự kiến đạt
            </span>
          </div>
          {result.isExactOptimal && (
            <span className="rank-badge excellent">Ghép cặp tối ưu tuyệt đối</span>
          )}
        </div>
      </div>

      {/* Sticky Summary Strip (matching Image 2) */}
      <div className="board-summary-strip">
        <div className="board-total-box">
          <div className="board-total-left">
            <div className="board-total-label">
              <span>TỔNG ĐIỂM TỐI ƯU</span>
              <span className={`board-rank-pill ${result.evaluation.rank.tone}`}>
                {result.evaluation.rank.label}
              </span>
            </div>
            <div className="board-total-score">
              <span className="board-total-num mono">{result.evaluation.totalCapped}</span>
              <span className="board-total-denom">/ {result.evaluation.totalMax} điểm</span>
            </div>
          </div>

          <div className="board-total-divider" />

          <div className="board-total-stats">
            <div className="board-stat-ok">
              <CheckCircle2 size={14} />
              <span>{result.usedCount} HĐ hiệu quả</span>
            </div>
            <div className="board-stat-warn">
              <AlertTriangle size={14} />
              <span>{result.redundantCount} HĐ thừa</span>
            </div>
          </div>
        </div>

        <div className="board-tc-pills">
          {rubric.groups.map((group, idx) => {
            const gEval = result.evaluation.groups[group.id];
            const pct = Math.min(100, (gEval.cappedScore / group.maxPoints) * 100);
            return (
              <button
                key={group.id}
                type="button"
                className="board-tc-chip"
                onClick={() => scrollToGroup(group.id)}
              >
                <div className="board-tc-chip-top">
                  <strong>TC{idx + 1}</strong>
                  <span className="mono">
                    {gEval.cappedScore}/{group.maxPoints}đ
                  </span>
                </div>
                <div className="board-tc-bar">
                  <div
                    className={`board-tc-fill ${gEval.isFull ? 'is-full' : ''}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-width TC1-TC5 Detailed Cards */}
      <div className="tc-board-list">
        {rubric.groups.map((group, groupIdx) => {
          const gEval = result.evaluation.groups[group.id];
          const isOpen = Boolean(openGroups[group.id]);

          return (
            <section key={group.id} id={`tc-board-${group.id}`} className="tc-board-card">
              {/* Dark Navy Header Bar */}
              <button
                type="button"
                className="tc-board-header"
                onClick={() =>
                  setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                }
                aria-expanded={isOpen}
              >
                <div className="tc-board-header-left">
                  <span className="tc-code-badge">TC{groupIdx + 1}</span>
                  <div>
                    <div className="tc-board-title">{group.title}</div>
                    <div className="tc-board-sub">
                      Tổng điểm các đề mục: {gEval.rawSubSum}đ · Trần tối đa phần TC{groupIdx + 1}:{' '}
                      {group.maxPoints} điểm
                    </div>
                  </div>
                </div>

                <div className="tc-board-header-right">
                  <div className="tc-board-score-wrap">
                    <div className="tc-board-score mono">
                      {gEval.cappedScore} / {group.maxPoints} điểm
                    </div>
                    <div className="tc-board-room">
                      {gEval.isFull ? 'Đã đạt trần tối đa' : `Còn thiếu ${gEval.remainingRoom}đ`}
                    </div>
                  </div>
                  {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </div>
              </button>

              {isOpen && (
                <div className="tc-board-body">
                  {group.subGroups.map((sub) => {
                    const sEval = gEval.subGroups[sub.id];
                    const effectiveSubRoom = Math.min(sEval.remainingRoom, gEval.remainingRoom);

                    return (
                      <div key={sub.id} className="tc-sub-section">
                        <div className="tc-sub-header">
                          <div className="tc-sub-title-wrap">
                            <span className="tc-sub-code">Mục {sub.code}</span>
                            <span className="tc-sub-title">{sub.title}</span>
                          </div>
                          <div className="tc-sub-status mono">
                            Điểm đề mục: <strong>{sEval.cappedScore}/{sub.maxPoints}đ</strong>{' '}
                            {effectiveSubRoom > 0 ? (
                              <span className="tc-sub-room-accent">
                                (Còn nhận tối đa +{effectiveSubRoom}đ)
                              </span>
                            ) : (
                              <span className="tc-sub-room-full">(Đã chạm trần)</span>
                            )}
                          </div>
                        </div>

                        <div className="tc-criteria-stack">
                          {sub.criteria.map((crit, cIdx) => {
                            const earned = result.scoresByCriterion[crit.id] ?? 0;
                            const isScored = earned > 0;
                            const assigned = assignmentByCriterion.get(crit.id);
                            const isDirect = directCheckedIds.has(crit.id);
                            const isManualTick = isScored && !assigned;

                            const huntableGain = isScored
                              ? 0
                              : Math.min(crit.maxPoints, sEval.remainingRoom, gEval.remainingRoom);
                            const suggestedEvents = availableEventsByCriterion.get(crit.id) ?? [];

                            return (
                              <div
                                key={crit.id}
                                className={`tc-crit-card ${
                                  assigned
                                    ? 'is-achieved'
                                    : isManualTick
                                      ? 'is-manual-achieved'
                                      : 'is-pending'
                                }`}
                              >
                                <button
                                  type="button"
                                  className={`tc-crit-check ${
                                    assigned
                                      ? 'checked'
                                      : isManualTick
                                        ? 'checked-manual'
                                        : ''
                                  }`}
                                  onClick={() => {
                                    if (assigned) {
                                      onToggleEvent(assigned.event.id);
                                    } else {
                                      onToggleDirectCriterion(crit.id);
                                    }
                                  }}
                                  title={
                                    assigned
                                      ? 'Bỏ chọn sự kiện đang gắn vào mục này'
                                      : isDirect
                                        ? 'Bỏ tick dự kiến đạt'
                                        : 'Tick đánh dấu dự kiến đạt / nhập tay'
                                  }
                                  aria-pressed={isScored}
                                >
                                  {isScored && <Check size={14} strokeWidth={3} />}
                                </button>

                                <div className="tc-crit-content">
                                  <div className="tc-crit-badges">
                                    <span className="tc-crit-code mono">
                                      {sub.code}.{cIdx + 1}
                                    </span>
                                    <span className="tc-crit-pts-badge mono">
                                      {crit.maxPoints} điểm
                                    </span>
                                    <span className="tc-crit-mc">
                                      {crit.autoEvaluated ? 'Tự động (GPA)' : 'Minh chứng: MC'}
                                    </span>
                                    {assigned && (
                                      <span className="tc-crit-event-pill">
                                        Gắn từ SK #{assigned.event.id}
                                      </span>
                                    )}
                                  </div>

                                  <div className="tc-crit-title">{crit.title}</div>

                                  {assigned ? (
                                    <div className="tc-crit-assigned-line">
                                      <CheckCircle2 size={13} />
                                      <span>
                                        <strong>#{assigned.event.id}</strong> —{' '}
                                        {assigned.event.title}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="tc-crit-hint-line">
                                      <Lightbulb size={13} />
                                      <span>{crit.hint}</span>
                                    </div>
                                  )}

                                  {!isScored && huntableGain > 0 && suggestedEvents.length > 0 && (
                                    <div className="tc-crit-quick-events">
                                      <span className="tc-quick-label">SK kỳ 2026-1 phù hợp:</span>
                                      {suggestedEvents.map((ev) => (
                                        <button
                                          key={ev.id}
                                          type="button"
                                          className="tc-quick-ev-btn"
                                          onClick={() => onToggleEvent(ev.id)}
                                        >
                                          <Plus size={12} />
                                          <span className="mono">#{ev.id}</span>
                                          <span className="tc-quick-ev-title">{ev.title}</span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="tc-crit-right">
                                  {assigned ? (
                                    <span className="tc-status-achieved">
                                      <Check size={14} />
                                      Đạt +{earned}đ (SK #{assigned.event.id})
                                    </span>
                                  ) : isManualTick ? (
                                    <button
                                      type="button"
                                      className="tc-status-manual"
                                      onClick={() => onToggleDirectCriterion(crit.id)}
                                      title="Bấm để bỏ tick tay"
                                    >
                                      <Check size={14} />
                                      Dự kiến đạt (+{earned}đ)
                                    </button>
                                  ) : huntableGain > 0 ? (
                                    <button
                                      type="button"
                                      className="tc-status-hunt"
                                      onClick={() => onToggleDirectCriterion(crit.id)}
                                    >
                                      Săn mục này: <strong>+{huntableGain}đ thực tế</strong>
                                    </button>
                                  ) : (
                                    <span className="tc-status-capped">Đã chạm trần (+0đ)</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Redundant Events Footer Box (if any) */}
      {redundantList.length > 0 && (
        <div className="redundant-board-box">
          <div className="redundant-head" style={{ fontSize: '0.86rem' }}>
            <AlertTriangle size={15} style={{ verticalAlign: 'text-bottom', marginRight: '6px' }} />
            Có {redundantList.length} sự kiện dư minh chứng (không cần nộp lên CTSV vì tiêu chí đã
            đủ hoặc chạm trần):
          </div>
          <div className="redundant-board-grid">
            {redundantList.map((item) => (
              <div key={item.event.id} className="redundant-row">
                <div>
                  <span className="mono" style={{ fontWeight: 600, marginRight: '6px' }}>
                    #{item.event.id}
                  </span>
                  <span>{item.event.title}</span>
                  <div className="step-effort">{item.note}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => onToggleEvent(item.event.id)}
                >
                  Bỏ
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
