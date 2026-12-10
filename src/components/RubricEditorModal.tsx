import { useState } from 'react';
import { X } from 'lucide-react';
import { HUST_RUBRIC_2026_1, RubricConfig } from '../data/hustRubric2026';

interface RubricEditorModalProps {
  rubric: RubricConfig;
  scores: Record<string, number>;
  onSaveRubric: (next: RubricConfig) => void;
  onImportScores: (nextScores: Record<string, number>) => void;
  onClose: () => void;
}

export function RubricEditorModal({
  rubric,
  scores,
  onSaveRubric,
  onImportScores,
  onClose,
}: RubricEditorModalProps) {
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify({ rubric, scores }, null, 2),
  );
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    try {
      const parsed = JSON.parse(jsonText);
      if (parsed.rubric && Array.isArray(parsed.rubric.groups)) {
        onSaveRubric(parsed.rubric as RubricConfig);
      }
      if (parsed.scores && typeof parsed.scores === 'object') {
        onImportScores(parsed.scores as Record<string, number>);
      }
      setError(null);
      onClose();
    } catch {
      setError('JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp trước khi lưu.');
    }
  };

  const handleResetDefault = () => {
    setJsonText(JSON.stringify({ rubric: HUST_RUBRIC_2026_1, scores }, null, 2));
    setError(null);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Chỉnh sửa khung tiêu chí">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h3 className="panel-title">Cấu hình Khung tiêu chí &amp; Sao lưu JSON</h3>
            <p className="panel-subtitle">
              Chỉnh sửa điểm trần, tên tiêu chí cho các kỳ sau hoặc sao lưu dữ liệu điểm hiện tại.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <textarea
            className="json-textarea"
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
          />
          {error && (
            <div style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 500 }}>
              {error}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={handleResetDefault}>
            Khôi phục khung 2026-1
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Hủy
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            Lưu thay đổi
          </button>
        </div>
      </div>
    </div>
  );
}
