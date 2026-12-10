import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, ListChecks, RotateCcw, Settings2, Upload } from 'lucide-react';
import {
  HUST_RUBRIC_2026_1,
  RubricConfig,
  createEmptyScores,
  createSampleScores,
} from './data/hustRubric2026';
import {
  HUST_EVENTS_2026_1,
  RawHustEvent,
  resolveEventsWithRubric,
} from './data/events2026';

export interface DbSyncStats {
  provider?: 'supabase' | 'sqlite';
  totalEvents: number;
  highestId: number;
  lowestId: number;
  lastSyncedAt: string | null;
  dbSizeKb: number;
  maxTitleWords: number;
}

export interface SyncStatusMessage {
  tone: 'ok' | 'warn' | 'info';
  text: string;
  needsToken?: boolean;
}
import { OptimizationConstraints, evaluateScores, optimizePlan } from './engine/optimizer';
import { optimizeEventAssignment } from './engine/eventOptimizer';
import { ScoreHeader } from './components/ScoreHeader';
import { CriteriaFilter, CriteriaInput } from './components/CriteriaInput';
import { OptimizerPanel } from './components/OptimizerPanel';
import { EventModeWorkspace } from './components/EventModeWorkspace';
import { RubricEditorModal } from './components/RubricEditorModal';

const STORAGE_KEY_SCORES = 'hust-drl-2026-1-scores-v2';
const STORAGE_KEY_RUBRIC = 'hust-drl-2026-1-rubric-v2';
const STORAGE_KEY_EVENTS = 'hust-drl-2026-1-selected-events-v2';
const STORAGE_KEY_DIRECT = 'hust-drl-2026-1-direct-criteria-v2';

// Realistic demo set of participated 2026-1 events showing multi-criteria routing
const DEMO_EVENT_IDS = [
  16063, // Pháp luật & Quy chế (3 criteria)
  16040, // Career Day 2026 (3 criteria)
  16038, // SHCD
  16070, // Họp lớp
  15999, // Cam kết học tập
  15921, // Portfolio
  15886, // Kế hoạch học tập
  15881, // AI Thực chiến (3 criteria)
  16051, // Chuỗi tọa đàm khoa học (2 criteria)
  15880, // Giải chạy 10000 bước chân (2 criteria)
  16044, // Hiến máu nhân đạo
  16046, // Hội nghị đối thoại SV (2 criteria)
  15882, // Giao thông công cộng (3 criteria)
  15942, // Kết quả học tập xuất sắc kỳ trước
  16059, // Hỗ trợ BTC CareerDay
];

export function App() {
  const [appMode, setAppMode] = useState<'events' | 'manual'>('events');

  const [rubric, setRubric] = useState<RubricConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_RUBRIC);
      if (saved) return JSON.parse(saved) as RubricConfig;
    } catch {
      // ignore corrupted local storage
    }
    return HUST_RUBRIC_2026_1;
  });

  const [selectedEventIds, setSelectedEventIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_EVENTS);
      if (saved) return JSON.parse(saved) as number[];
    } catch {
      // ignore corrupted local storage
    }
    return [];
  });

  const [directCheckedIds, setDirectCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DIRECT);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // ignore
    }
    return [];
  });

  const [baseScores, setBaseScores] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SCORES);
      if (saved) return JSON.parse(saved) as Record<string, number>;
    } catch {
      // ignore corrupted local storage
    }
    return createEmptyScores(HUST_RUBRIC_2026_1);
  });

  const [simulatedOverrides, setSimulatedOverrides] = useState<Record<string, number>>({});
  const [constraints, setConstraints] = useState<OptimizationConstraints>({
    targetScore: 100,
    excludeGpaDependent: false,
    maxEffort: 'hard',
  });

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    g1: true,
    g2: true,
    g3: false,
    g4: true,
    g5: false,
  });
  const [activeGroupId, setActiveGroupId] = useState<string | null>('g1');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<CriteriaFilter>('all');
  const [mobileTab, setMobileTab] = useState<'input' | 'plan'>('input');
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(baseScores));
    } catch {
      // ignore
    }
  }, [baseScores]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RUBRIC, JSON.stringify(rubric));
    } catch {
      // ignore
    }
  }, [rubric]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_EVENTS, JSON.stringify(selectedEventIds));
    } catch {
      // ignore
    }
  }, [selectedEventIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DIRECT, JSON.stringify(directCheckedIds));
    } catch {
      // ignore
    }
  }, [directCheckedIds]);

  const directCheckedSet = useMemo(() => new Set(directCheckedIds), [directCheckedIds]);

  const directManualScores = useMemo(() => {
    const map: Record<string, number> = {};
    for (const group of rubric.groups) {
      for (const sub of group.subGroups) {
        for (const item of sub.criteria) {
          if (directCheckedSet.has(item.id)) {
            map[item.id] = item.maxPoints;
          }
        }
      }
    }
    return map;
  }, [rubric, directCheckedSet]);

  const [rawEvents, setRawEvents] = useState<RawHustEvent[]>(HUST_EVENTS_2026_1);
  const [dbStats, setDbStats] = useState<DbSyncStats | null>(null);
  const [isSyncingEvents, setIsSyncingEvents] = useState(false);
  const [syncMessage, setSyncMessage] = useState<SyncStatusMessage | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/events')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.events)) return;
        setRawEvents(data.events as RawHustEvent[]);
        if (data.stats) setDbStats(data.stats as DbSyncStats);
      })
      .catch(() => {
        // Fallback silently to bundled events if local DB server isn't running
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSyncNewEvents = async (token?: string) => {
    if (isSyncingEvents) return;
    setIsSyncingEvents(true);
    setSyncMessage({
      tone: 'info',
      text: `Đang quét thêm sự kiện mới từ ID #${(dbStats?.highestId ?? 16078) + 1} trở đi (giới hạn 10 từ/sự kiện)...`,
    });

    try {
      const resp = await fetch('/api/events/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token?.trim() || undefined }),
      });

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const data = await resp.json();
      if (Array.isArray(data.events)) {
        setRawEvents(data.events as RawHustEvent[]);
      }
      if (data.stats) {
        setDbStats(data.stats as DbSyncStats);
      }

      if (data.warning) {
        setSyncMessage({
          tone: 'warn',
          text: `${data.warning} (Đã thêm ${data.addedCount ?? 0} sự kiện mới, đã lưu DB SQLite).`,
          needsToken: data.stoppedReason === 'AUTH_REQUIRED',
        });
      } else if (data.addedCount > 0) {
        setSyncMessage({
          tone: 'ok',
          text: `Đã tải thêm ${data.addedCount} sự kiện mới (quét ${data.checkedCount} ID từ #${data.startId}) và lưu vào SQLite (mỗi tên tối đa 10 từ).`,
        });
      } else {
        setSyncMessage({
          tone: 'ok',
          text: `Đã quét ${data.checkedCount} ID từ #${data.startId} — chưa có sự kiện mới nào trên CTSV (DB hiện có ${data.stats?.totalEvents ?? rawEvents.length} sự kiện tới #${data.stats?.highestId ?? 16078}).`,
        });
      }
    } catch {
      setSyncMessage({
        tone: 'warn',
        text: 'Không kết nối được API Database cục bộ (cổng 3001). Hãy chạy "npm run server" để bật đồng bộ SQLite.',
      });
    } finally {
      setIsSyncingEvents(false);
    }
  };

  const resolvedEvents = useMemo(
    () => resolveEventsWithRubric(rawEvents, rubric),
    [rawEvents, rubric],
  );

  // Event-first optimal assignment (with optional directly ticked criteria)
  const eventOptimization = useMemo(
    () => optimizeEventAssignment(rubric, resolvedEvents, selectedEventIds, directManualScores),
    [rubric, resolvedEvents, selectedEventIds, directManualScores],
  );

  // Manual mode evaluation
  const effectiveScores = useMemo(
    () => ({ ...baseScores, ...simulatedOverrides }),
    [baseScores, simulatedOverrides],
  );
  const simulatedIds = useMemo(
    () => new Set(Object.keys(simulatedOverrides)),
    [simulatedOverrides],
  );
  const manualEval = useMemo(
    () => evaluateScores(rubric, effectiveScores),
    [rubric, effectiveScores],
  );
  const manualOptimization = useMemo(
    () => optimizePlan(rubric, baseScores, constraints),
    [rubric, baseScores, constraints],
  );

  const handleToggleEvent = (id: number) => {
    setSelectedEventIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleDirectCriterion = (criterionId: string) => {
    setDirectCheckedIds((prev) =>
      prev.includes(criterionId)
        ? prev.filter((id) => id !== criterionId)
        : [...prev, criterionId],
    );
  };

  const handleAddBulkIds = (ids: number[]) => {
    const validSet = new Set(resolvedEvents.map((e) => e.id));
    setSelectedEventIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (validSet.has(id)) next.add(id);
      }
      return Array.from(next);
    });
  };

  const handleScoreChange = (criterionId: string, value: number) => {
    setSimulatedOverrides((prev) => {
      if (!(criterionId in prev)) return prev;
      const next = { ...prev };
      delete next[criterionId];
      return next;
    });
    setBaseScores((prev) => ({ ...prev, [criterionId]: value }));
  };

  const handleToggleSimulateStep = (criterionId: string, targetScore: number) => {
    setSimulatedOverrides((prev) => {
      const next = { ...prev };
      if (criterionId in next) {
        delete next[criterionId];
      } else {
        next[criterionId] = targetScore;
      }
      return next;
    });
  };

  const handleApplyAllPlan = () => {
    const nextOverrides: Record<string, number> = {};
    for (const step of manualOptimization.steps) {
      nextOverrides[step.criterion.id] = step.suggestedTargetScore;
    }
    setSimulatedOverrides(nextOverrides);
  };

  const handleSelectGroup = (groupId: string) => {
    setActiveGroupId(groupId);
    if (appMode === 'manual') {
      setExpandedGroups((prev) => ({ ...prev, [groupId]: true }));
      setMobileTab('input');
      requestAnimationFrame(() => {
        const el = document.getElementById(`group-${groupId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else {
      setMobileTab('plan');
      requestAnimationFrame(() => {
        const el = document.getElementById(`breakdown-${groupId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const headerCurrentEval = appMode === 'events' ? eventOptimization.evaluation : manualEval;
  const headerProjectedEval =
    appMode === 'events'
      ? eventOptimization.evaluation
      : simulatedIds.size > 0
        ? manualEval
        : manualOptimization.projectedEvaluation;

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <span className="brand-mark">BK</span>
            <div className="brand-text">
              <span className="brand-name">HUST ĐRL Optimizer</span>
              <span className="brand-sub">
                Kỳ {rubric.semester} · {resolvedEvents.length} sự kiện &amp; 58 tiêu chí
              </span>
            </div>
          </div>

          <div className="mode-switch" role="tablist" aria-label="Chế độ tối ưu">
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'events'}
              className={`mode-switch-btn ${appMode === 'events' ? 'active' : ''}`}
              onClick={() => setAppMode('events')}
            >
              <CalendarCheck size={14} />
              Tối ưu từ Sự kiện
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'manual'}
              className={`mode-switch-btn ${appMode === 'manual' ? 'active' : ''}`}
              onClick={() => setAppMode('manual')}
            >
              <ListChecks size={14} />
              Nhập điểm thủ công
            </button>
          </div>

          <div className="topbar-actions">
            {appMode === 'manual' && (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSimulatedOverrides({});
                    setBaseScores(createSampleScores(rubric));
                  }}
                >
                  <Upload size={14} />
                  Nạp mẫu (83đ)
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSimulatedOverrides({});
                    setBaseScores(createEmptyScores(rubric));
                  }}
                >
                  <RotateCcw size={14} />
                  Đặt lại 0đ
                </button>
              </>
            )}
            <button type="button" className="btn" onClick={() => setEditorOpen(true)}>
              <Settings2 size={14} />
              Khung điểm
            </button>
          </div>
        </div>
      </header>

      <main>
        {appMode === 'manual' && (
          <ScoreHeader
            rubric={rubric}
            currentEval={headerCurrentEval}
            projectedEval={headerProjectedEval}
            activeGroupId={activeGroupId}
            onSelectGroup={handleSelectGroup}
          />
        )}

        <section className="workspace-section">
          <div className="container">
            {appMode === 'manual' && (
              <div className="mobile-tabs">
                <button
                  type="button"
                  className={`btn ${mobileTab === 'input' ? 'btn-primary' : ''}`}
                  onClick={() => setMobileTab('input')}
                >
                  Nhập điểm ({manualEval.totalCapped}đ)
                </button>
                <button
                  type="button"
                  className={`btn ${mobileTab === 'plan' ? 'btn-primary' : ''}`}
                  onClick={() => setMobileTab('plan')}
                >
                  Lộ trình ({manualOptimization.steps.length})
                </button>
              </div>
            )}

            {appMode === 'events' ? (
              <EventModeWorkspace
                rubric={rubric}
                allEvents={resolvedEvents}
                selectedIds={selectedEventIds}
                directCheckedIds={directCheckedSet}
                result={eventOptimization}
                dbStats={dbStats}
                isSyncingEvents={isSyncingEvents}
                syncMessage={syncMessage}
                onSyncNewEvents={handleSyncNewEvents}
                onToggleEvent={handleToggleEvent}
                onToggleDirectCriterion={handleToggleDirectCriterion}
                onAddBulkIds={handleAddBulkIds}
                onClearAll={() => {
                  setSelectedEventIds([]);
                  setDirectCheckedIds([]);
                }}
                onLoadDemoEvents={() => setSelectedEventIds(DEMO_EVENT_IDS)}
              />
            ) : (
              <div className="workspace-grid">
                <div className={mobileTab === 'plan' ? 'hide-on-mobile' : ''}>
                  <CriteriaInput
                    rubric={rubric}
                    scores={effectiveScores}
                    evaluation={manualEval}
                    simulatedIds={simulatedIds}
                    expandedGroups={expandedGroups}
                    searchQuery={searchQuery}
                    filterMode={filterMode}
                    onSearchChange={setSearchQuery}
                    onFilterChange={setFilterMode}
                    onToggleGroup={(id) =>
                      setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }))
                    }
                    onScoreChange={handleScoreChange}
                  />
                </div>

                <div className={mobileTab === 'input' ? 'hide-on-mobile' : ''}>
                  <OptimizerPanel
                    result={manualOptimization}
                    constraints={constraints}
                    simulatedIds={simulatedIds}
                    onChangeConstraints={setConstraints}
                    onToggleSimulateStep={handleToggleSimulateStep}
                    onApplyAllPlan={handleApplyAllPlan}
                    onClearSimulation={() => setSimulatedOverrides({})}
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            Dữ liệu {resolvedEvents.length} sự kiện &amp; 58 tiêu chí cào trực tiếp từ
            ctsv.hust.edu.vn (kỳ {rubric.semester}).
          </span>
          <span>Mọi dữ liệu được lưu cục bộ trên trình duyệt (localStorage).</span>
        </div>
      </footer>

      {editorOpen && (
        <RubricEditorModal
          rubric={rubric}
          scores={baseScores}
          onSaveRubric={setRubric}
          onImportScores={(next) => {
            setSimulatedOverrides({});
            setBaseScores(next);
          }}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </>
  );
}

export default App;
