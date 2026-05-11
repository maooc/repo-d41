import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight,
  FileJson,
  FileText,
  Settings,
  Download,
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  RefreshCw,
  Check,
  X,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { v1Schema, v2Schema, v1Draft, initialMigrationConfig } from './sample-data';
import { compareSchemas, getFieldStatus } from './schema-diff';
import { migrateDraft, createMigrationReport, downloadJSON } from './data-migration';
import {
  loadMigrationConfig,
  saveMigrationConfig,
  addFieldMapping,
  removeFieldMapping,
  addMigrationRule,
  clearMigrationConfig
} from './storage';
import type {
  SchemaDiffResult,
  MigrationResult,
  MigrationConfig,
  FormField,
  FieldDiff
} from './types';

function FieldCard({ 
  field, 
  status, 
  version,
  onMap,
  targetFields,
  currentMapping
}: {
  field: FormField;
  status: string | null;
  version: 'v1' | 'v2';
  onMap?: (fromFieldId: string, toFieldId: string) => void;
  targetFields?: FormField[];
  currentMapping?: string;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showMapping, setShowMapping] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState(currentMapping || '');

  const statusColors: Record<string, string> = {
    new: 'new',
    deleted: 'deleted',
    modified: 'modified',
    renamed: 'renamed'
  };

  const statusLabels: Record<string, string> = {
    new: '新增',
    deleted: '已删除',
    modified: '已修改',
    renamed: '已重命名'
  };

  const handleMap = () => {
    if (onMap && selectedTarget) {
      onMap(field.id, selectedTarget);
      setShowMapping(false);
    }
  };

  return (
    <div 
      className={`field-item ${status ? statusColors[status] : ''}`}
      onClick={() => !showMapping && setIsExpanded(!isExpanded)}
      style={{ cursor: 'pointer' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className="field-name">{field.label}</div>
            {status && (
              <span className={`status-badge ${statusColors[status]}`}>
                {statusLabels[status]}
              </span>
            )}
          </div>
          <div className="field-id">{field.name} ({field.id})</div>
          <div>
            <span className="field-type">{field.type}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {version === 'v1' && targetFields && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMapping(!showMapping);
              }}
              style={{ 
                padding: '4px 8px', 
                borderRadius: '4px', 
                background: '#f1f5f9',
                border: 'none',
                cursor: 'pointer'
              }}
              title="建立映射关系"
            >
              <ArrowLeftRight size={14} />
            </button>
          )}
          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </div>
      </div>
      
      {showMapping && version === 'v1' && targetFields && (
        <div style={{ marginTop: '10px', padding: '10px', background: '#f8fafc', borderRadius: '4px' }}>
          <div style={{ marginBottom: '8px', fontSize: '0.85rem', color: '#64748b' }}>
            选择目标字段:
          </div>
          <select
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #e2e8f0' }}
            onClick={(e) => e.stopPropagation()}
          >
            <option value="">-- 请选择 --</option>
            {targetFields.map(f => (
              <option key={f.id} value={f.id}>
                {f.label} ({f.name})
              </option>
            ))}
          </select>
          <div style={{ marginTop: '8px', display: 'flex', gap: '8px' }}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleMap();
              }}
              disabled={!selectedTarget}
              className="btn btn-primary"
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              确认映射
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMapping(false);
              }}
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              取消
            </button>
          </div>
        </div>
      )}
      
      {isExpanded && (
        <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#64748b' }}>
          {field.description && (
            <p style={{ marginBottom: '8px' }}><strong>描述:</strong> {field.description}</p>
          )}
          {field.placeholder && (
            <p style={{ marginBottom: '8px' }}><strong>占位符:</strong> {field.placeholder}</p>
          )}
          {field.defaultValue !== undefined && (
            <p style={{ marginBottom: '8px' }}><strong>默认值:</strong> {String(field.defaultValue)}</p>
          )}
          {field.rules && field.rules.length > 0 && (
            <div style={{ marginBottom: '8px' }}>
              <strong>验证规则:</strong>
              <ul style={{ margin: '4px 0 0 20px', padding: 0 }}>
                {field.rules.map((rule, i) => (
                  <li key={i}>
                    {Object.entries(rule)
                      .filter(([key]) => key !== 'message')
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {field.options && field.options.length > 0 && (
            <div>
              <strong>选项:</strong>
              <ul style={{ margin: '4px 0 0 20px', padding: 0 }}>
                {field.options.map((opt, i) => (
                  <li key={i}>{opt.label} (值: {String(opt.value)})</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DiffItem({ diff }: { diff: FieldDiff }) {
  const iconMap: Record<string, React.ReactNode> = {
    added: <Plus size={16} className="diff-icon" />,
    removed: <Trash2 size={16} className="diff-icon" />,
    renamed: <ArrowLeftRight size={16} className="diff-icon" />,
    type_changed: <RefreshCw size={16} className="diff-icon" />,
    rule_changed: <Settings size={16} className="diff-icon" />,
    option_changed: <Settings size={16} className="diff-icon" />,
    default_changed: <Settings size={16} className="diff-icon" />
  };

  const classMap: Record<string, string> = {
    added: 'added',
    removed: 'removed',
    renamed: 'renamed',
    type_changed: 'type-changed',
    rule_changed: 'rule-changed',
    option_changed: 'type-changed',
    default_changed: 'type-changed'
  };

  return (
    <div className={`diff-item ${classMap[diff.type] || ''}`}>
      {iconMap[diff.type]}
      <span>{diff.description}</span>
    </div>
  );
}

function MigrationResultSection({
  title,
  fields,
  statusClass,
  icon
}: {
  title: string;
  fields: Array<{
    fieldId: string;
    fieldName: string;
    oldValue?: unknown;
    newValue?: unknown;
    message?: string;
    ruleApplied?: string;
  }>;
  statusClass: string;
  icon: React.ReactNode;
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (fields.length === 0) {
    return null;
  }

  return (
    <div className="result-section">
      <div 
        className="result-section-title"
        onClick={() => setIsExpanded(!isExpanded)}
        style={{ cursor: 'pointer' }}
      >
        {icon}
        <span style={{ marginLeft: '8px' }}>{title}</span>
        <span className={`result-count ${statusClass}`}>{fields.length}</span>
        <div style={{ marginLeft: 'auto' }}>
          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </div>
      </div>
      
      {isExpanded && (
        <div>
          {fields.map((field, index) => (
            <div key={index} className="result-field">
              <div>
                <strong>{field.fieldName}</strong>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
                  {field.fieldId}
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                {field.oldValue !== undefined && (
                  <div style={{ marginBottom: '4px' }}>
                    <span style={{ color: '#ef4444' }}>原值: </span>
                    {String(field.oldValue)}
                  </div>
                )}
                {field.newValue !== undefined && (
                  <div style={{ marginBottom: '4px' }}>
                    <span style={{ color: '#10b981' }}>新值: </span>
                    {String(field.newValue)}
                  </div>
                )}
                {field.ruleApplied && (
                  <div style={{ color: '#6366f1' }}>
                    处理: {field.ruleApplied}
                  </div>
                )}
                {field.message && (
                  <div style={{ color: '#f59e0b' }}>
                    备注: {field.message}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'diff' | 'migration' | 'rules' | 'report'>('diff');
  const [diffResult, setDiffResult] = useState<SchemaDiffResult | null>(null);
  const [migrationConfig, setMigrationConfig] = useState<MigrationConfig>(initialMigrationConfig);
  const [migrationResult, setMigrationResult] = useState<MigrationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showDraftPreview, setShowDraftPreview] = useState(false);

  useEffect(() => {
    const savedConfig = loadMigrationConfig();
    if (savedConfig) {
      setMigrationConfig(savedConfig);
    }
    
    const result = compareSchemas(v1Schema, v2Schema);
    setDiffResult(result);
  }, []);

  const handleMigrate = useCallback(() => {
    setIsLoading(true);
    
    setTimeout(() => {
      const result = migrateDraft(v1Draft, v1Schema, v2Schema, migrationConfig);
      setMigrationResult(result);
      setActiveTab('migration');
      setIsLoading(false);
    }, 500);
  }, [migrationConfig]);

  const handleAddFieldMapping = useCallback((fromFieldId: string, toFieldId: string) => {
    const fromField = v1Schema.fields.find(f => f.id === fromFieldId);
    const toField = v2Schema.fields.find(f => f.id === toFieldId);
    
    if (fromField && toField) {
      const updatedConfig = addFieldMapping(
        fromFieldId,
        fromField.name,
        toFieldId,
        toField.name
      );
      setMigrationConfig(updatedConfig);
    }
  }, []);

  const handleRemoveFieldMapping = useCallback((fromFieldId: string) => {
    const updatedConfig = removeFieldMapping(fromFieldId);
    setMigrationConfig(updatedConfig);
  }, []);

  const handleUpdateMigrationRule = useCallback((fieldId: string, updates: Partial<{
    defaultValue: unknown;
    transformExpression: string;
    ignore: boolean;
  }>) => {
    const field = [...v1Schema.fields, ...v2Schema.fields].find(f => f.id === fieldId);
    if (!field) return;

    const existingRule = migrationConfig.migrationRules.find(r => r.fieldId === fieldId);
    const updatedRule = {
      ...existingRule,
      fieldId,
      fieldName: field.name,
      ...updates
    };

    const updatedConfig = addMigrationRule(updatedRule);
    setMigrationConfig(updatedConfig);
  }, [migrationConfig.migrationRules]);

  const handleExportMigratedData = useCallback(() => {
    if (!migrationResult) return;
    
    const exportData = {
      ...v1Draft,
      schemaVersion: v2Schema.version,
      data: migrationResult.migratedData,
      migratedAt: migrationResult.migratedAt
    };
    
    downloadJSON(JSON.stringify(exportData, null, 2), `migrated-draft-${Date.now()}.json`);
  }, [migrationResult]);

  const handleExportReport = useCallback(() => {
    if (!migrationResult) return;
    
    const report = createMigrationReport(migrationResult, migrationConfig);
    downloadJSON(report, `migration-report-${Date.now()}.json`);
  }, [migrationResult, migrationConfig]);

  const handleResetConfig = useCallback(() => {
    if (window.confirm('确定要重置所有迁移规则吗？此操作不可撤销。')) {
      clearMigrationConfig();
      setMigrationConfig(initialMigrationConfig);
      setMigrationResult(null);
    }
  }, []);

  const renderDiffTab = () => {
    if (!diffResult) {
      return (
        <div className="loading">
          <div className="spinner"></div>
        </div>
      );
    }

    const { 
      addedFields, 
      removedFields, 
      fieldDiffs, 
      ruleDiffs,
      renamedFields 
    } = diffResult;

    return (
      <div>
        <div className="stats-container">
          <div className="stat-card">
            <div className="stat-value added">{addedFields.length}</div>
            <div className="stat-label">新增字段</div>
          </div>
          <div className="stat-card">
            <div className="stat-value removed">{removedFields.length}</div>
            <div className="stat-label">删除字段</div>
          </div>
          <div className="stat-card">
            <div className="stat-value renamed">{renamedFields.length}</div>
            <div className="stat-label">可能重命名</div>
          </div>
          <div className="stat-card">
            <div className="stat-value modified">{ruleDiffs.length}</div>
            <div className="stat-label">规则变更</div>
          </div>
        </div>

        <div className="main-content">
          <div className="panel" style={{ minWidth: '350px' }}>
            <div className="panel-header">
              <div className="panel-title">
                v1 Schema ({v1Schema.version})
              </div>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                {v1Schema.fields.length} 个字段
              </span>
            </div>
            <div className="panel-content">
              {v1Schema.fields.map(field => (
                <FieldCard
                  key={field.id}
                  field={field}
                  status={getFieldStatus(field, diffResult, 'v1')}
                  version="v1"
                  onMap={handleAddFieldMapping}
                  targetFields={v2Schema.fields}
                  currentMapping={migrationConfig.fieldMappings.find(m => m.fromFieldId === field.id)?.toFieldId}
                />
              ))}
            </div>
          </div>

          <div className="diff-panel">
            <div className="panel-header">
              <div className="panel-title">差异列表</div>
            </div>
            <div className="panel-content" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              {fieldDiffs.length > 0 && (
                <div className="diff-section">
                  <div className="diff-section-title">字段差异 ({fieldDiffs.length})</div>
                  {fieldDiffs.map((diff, index) => (
                    <DiffItem key={`field-${index}`} diff={diff} />
                  ))}
                </div>
              )}
              
              {ruleDiffs.length > 0 && (
                <div className="diff-section">
                  <div className="diff-section-title">规则差异 ({ruleDiffs.length})</div>
                  {ruleDiffs.map((diff, index) => (
                    <DiffItem key={`rule-${index}`} diff={diff} />
                  ))}
                </div>
              )}

              {migrationConfig.fieldMappings.length > 0 && (
                <div className="mapping-section">
                  <div className="mapping-title">已建立的映射</div>
                  {migrationConfig.fieldMappings.map(mapping => (
                    <div key={mapping.fromFieldId} className="mapping-item">
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.85rem' }}>
                          {mapping.fromFieldName}
                        </span>
                        <ArrowRight size={14} className="mapping-arrow" />
                        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                          {mapping.toFieldName}
                        </span>
                      </div>
                      <button
                        onClick={() => handleRemoveFieldMapping(mapping.fromFieldId)}
                        style={{ 
                          padding: '4px', 
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#ef4444'
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {fieldDiffs.length === 0 && ruleDiffs.length === 0 && (
                <div className="empty-state">
                  <div className="empty-state-icon">✓</div>
                  <p>两个版本完全一致</p>
                </div>
              )}
            </div>
          </div>

          <div className="panel" style={{ minWidth: '350px' }}>
            <div className="panel-header">
              <div className="panel-title">
                v2 Schema ({v2Schema.version})
              </div>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                {v2Schema.fields.length} 个字段
              </span>
            </div>
            <div className="panel-content">
              {v2Schema.fields.map(field => (
                <FieldCard
                  key={field.id}
                  field={field}
                  status={getFieldStatus(field, diffResult, 'v2')}
                  version="v2"
                />
              ))}
            </div>
          </div>
        </div>

        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '12px' }}>
          <button
            onClick={handleMigrate}
            disabled={isLoading}
            className="btn btn-primary"
            style={{ padding: '12px 24px', fontSize: '1rem' }}
          >
            {isLoading ? '迁移中...' : '开始迁移草稿数据'}
          </button>
          <button
            onClick={() => setShowDraftPreview(!showDraftPreview)}
            className="btn btn-secondary"
          >
            {showDraftPreview ? '隐藏草稿预览' : '预览 v1 草稿'}
          </button>
        </div>

        {showDraftPreview && (
          <div style={{ marginTop: '20px' }} className="panel">
            <div className="panel-header">
              <div className="panel-title">v1 草稿数据预览</div>
            </div>
            <div className="panel-content">
              <pre className="json-preview">
                {JSON.stringify(v1Draft, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderMigrationTab = () => {
    if (!migrationResult) {
      return (
        <div className="panel">
          <div className="panel-content" style={{ padding: '60px', textAlign: 'center' }}>
            <div className="empty-state-icon">📋</div>
            <h3 style={{ marginBottom: '10px' }}>暂无迁移结果</h3>
            <p style={{ color: '#64748b', marginBottom: '20px' }}>
              请先在 "差异对比" 标签页配置字段映射，然后点击 "开始迁移草稿数据"
            </p>
            <button
              onClick={() => setActiveTab('diff')}
              className="btn btn-primary"
            >
              前往差异对比
            </button>
          </div>
        </div>
      );
    }

    const { statistics, successFields, droppedFields, manualRequiredFields, errorFields } = migrationResult;

    return (
      <div>
        <div className="stats-container">
          <div className="stat-card">
            <div className="stat-value added">{statistics.success}</div>
            <div className="stat-label">成功迁移</div>
          </div>
          <div className="stat-card">
            <div className="stat-value removed">{statistics.dropped}</div>
            <div className="stat-label">丢弃字段</div>
          </div>
          <div className="stat-card">
            <div className="stat-value modified">{statistics.manualRequired}</div>
            <div className="stat-label">需人工处理</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{statistics.error}</div>
            <div className="stat-label">错误</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '20px' }}>
          <div className="migration-result" style={{ flex: 1 }}>
            <MigrationResultSection
              title="成功迁移的字段"
              fields={successFields}
              statusClass="success"
              icon={<Check size={18} style={{ color: '#10b981' }} />}
            />
            
            <MigrationResultSection
              title="被丢弃的字段"
              fields={droppedFields}
              statusClass="dropped"
              icon={<X size={18} style={{ color: '#ef4444' }} />}
            />
            
            <MigrationResultSection
              title="需要人工处理的字段"
              fields={manualRequiredFields}
              statusClass="manual"
              icon={<AlertTriangle size={18} style={{ color: '#f59e0b' }} />}
            />
            
            {errorFields.length > 0 && (
              <MigrationResultSection
                title="迁移错误"
                fields={errorFields}
                statusClass="dropped"
                icon={<X size={18} style={{ color: '#ef4444' }} />}
              />
            )}
          </div>

          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">
              <div className="panel-title">迁移后的 JSON</div>
              <div className="btn-group" style={{ margin: 0 }}>
                <button
                  onClick={handleExportMigratedData}
                  className="btn btn-primary"
                  style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                >
                  <Download size={14} style={{ display: 'inline', marginRight: '4px' }} />
                  导出 JSON
                </button>
                <button
                  onClick={handleExportReport}
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                >
                  <FileText size={14} style={{ display: 'inline', marginRight: '4px' }} />
                  导出报告
                </button>
              </div>
            </div>
            <div className="panel-content">
              <pre className="json-preview">
                {JSON.stringify(migrationResult.migratedData, null, 2)}
              </pre>
            </div>
          </div>
        </div>

        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '12px' }}>
          <button
            onClick={() => setActiveTab('rules')}
            className="btn btn-secondary"
          >
            编辑迁移规则
          </button>
          <button
            onClick={handleMigrate}
            disabled={isLoading}
            className="btn btn-primary"
          >
            重新迁移
          </button>
        </div>
      </div>
    );
  };

  const renderRulesTab = () => {
    const allFields = [...v1Schema.fields, ...v2Schema.fields];
    const uniqueFields = allFields.filter(
      (field, index, self) => index === self.findIndex(f => f.id === field.id)
    );

    return (
      <div className="panel">
        <div className="panel-header">
          <div className="panel-title">迁移规则配置</div>
          <button
            onClick={handleResetConfig}
            className="btn btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.85rem', color: '#ef4444' }}
          >
            重置所有规则
          </button>
        </div>
        <div className="panel-content">
          <div className="rule-editor-content" style={{ padding: 0 }}>
            <h3 style={{ marginBottom: '15px', fontSize: '1.1rem' }}>字段映射</h3>
            {migrationConfig.fieldMappings.length > 0 ? (
              <div style={{ marginBottom: '25px' }}>
                {migrationConfig.fieldMappings.map(mapping => (
                  <div key={mapping.fromFieldId} className="mapping-item" style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 500 }}>{mapping.fromFieldName}</span>
                      <ArrowRight size={16} style={{ color: '#8b5cf6' }} />
                      <span style={{ fontWeight: 600, color: '#8b5cf6' }}>{mapping.toFieldName}</span>
                      {mapping.isManual && (
                        <span className="status-badge renamed">手动映射</span>
                      )}
                    </div>
                    <button
                      onClick={() => handleRemoveFieldMapping(mapping.fromFieldId)}
                      style={{ 
                        padding: '4px', 
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#ef4444'
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ marginBottom: '25px', padding: '20px', background: '#f8fafc', borderRadius: '6px', textAlign: 'center' }}>
                <Info size={24} style={{ margin: '0 auto 10px', color: '#64748b' }} />
                <p style={{ color: '#64748b' }}>暂无字段映射，请在"差异对比"标签页建立映射关系</p>
              </div>
            )}

            <h3 style={{ marginBottom: '15px', fontSize: '1.1rem' }}>字段转换规则</h3>
            {uniqueFields.map(field => {
              const existingRule = migrationConfig.migrationRules.find(r => r.fieldId === field.id);
              
              return (
                <div key={field.id} className="rule-item">
                  <div className="rule-field-name">
                    {field.label} <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 'normal' }}>({field.name} - {field.type})</span>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
                    <div className="rule-input-group">
                      <label className="rule-label">默认值 (当原值为空时使用)</label>
                      <input
                        type="text"
                        className="rule-input"
                        placeholder={`例如: ${field.defaultValue !== undefined ? String(field.defaultValue) : '无默认值'}`}
                        value={existingRule?.defaultValue !== undefined ? String(existingRule.defaultValue) : ''}
                        onChange={(e) => {
                          let value: unknown = e.target.value;
                          if (e.target.value === '') {
                            value = undefined;
                          } else if (e.target.value === 'true') {
                            value = true;
                          } else if (e.target.value === 'false') {
                            value = false;
                          } else if (!isNaN(Number(e.target.value)) && e.target.value !== '') {
                            value = Number(e.target.value);
                          }
                          handleUpdateMigrationRule(field.id, { defaultValue: value });
                        }}
                      />
                    </div>
                    
                    <div className="rule-input-group">
                      <label className="rule-label">转换表达式 (JavaScript)</label>
                      <input
                        type="text"
                        className="rule-input"
                        placeholder="例如: value.toUpperCase()"
                        value={existingRule?.transformExpression || ''}
                        onChange={(e) => handleUpdateMigrationRule(field.id, { 
                          transformExpression: e.target.value || undefined 
                        })}
                      />
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '2px' }}>
                        可用变量: value, context
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={existingRule?.ignore || false}
                          onChange={(e) => handleUpdateMigrationRule(field.id, { ignore: e.target.checked })}
                        />
                        <span style={{ fontSize: '0.85rem', color: '#ef4444' }}>忽略此字段 (不迁移)</span>
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        
        <div style={{ padding: '20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button
            onClick={() => setActiveTab('diff')}
            className="btn btn-secondary"
          >
            返回差异对比
          </button>
          <button
            onClick={handleMigrate}
            disabled={isLoading}
            className="btn btn-primary"
          >
            应用规则并迁移
          </button>
        </div>
      </div>
    );
  };

  const renderReportTab = () => {
    if (!migrationResult) {
      return (
        <div className="panel">
          <div className="panel-content" style={{ padding: '60px', textAlign: 'center' }}>
            <div className="empty-state-icon">📄</div>
            <h3 style={{ marginBottom: '10px' }}>暂无迁移报告</h3>
            <p style={{ color: '#64748b', marginBottom: '20px' }}>
              请先执行迁移操作，然后再查看迁移报告
            </p>
            <button
              onClick={() => setActiveTab('diff')}
              className="btn btn-primary"
            >
              前往差异对比
            </button>
          </div>
        </div>
      );
    }

    const report = JSON.parse(createMigrationReport(migrationResult, migrationConfig));

    return (
      <div className="panel">
        <div className="panel-header">
          <div className="panel-title">迁移报告</div>
          <button
            onClick={handleExportReport}
            className="btn btn-primary"
          >
            <Download size={14} style={{ display: 'inline', marginRight: '4px' }} />
            导出报告
          </button>
        </div>
        <div className="panel-content">
          <div style={{ marginBottom: '20px', padding: '15px', background: '#f8fafc', borderRadius: '6px' }}>
            <h3 style={{ marginBottom: '10px' }}>{report.title}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '15px', fontSize: '0.85rem' }}>
              <div>
                <strong>生成时间:</strong>
                <div>{new Date(report.generatedAt).toLocaleString('zh-CN')}</div>
              </div>
              <div>
                <strong>源版本:</strong>
                <div>{report.sourceVersion}</div>
              </div>
              <div>
                <strong>目标版本:</strong>
                <div>{report.targetVersion}</div>
              </div>
              <div>
                <strong>总字段数:</strong>
                <div>{report.summary.totalFields}</div>
              </div>
            </div>
          </div>

          <div className="stats-container">
            <div className="stat-card">
              <div className="stat-value added">{report.summary.migrated}</div>
              <div className="stat-label">成功迁移</div>
            </div>
            <div className="stat-card">
              <div className="stat-value removed">{report.summary.dropped}</div>
              <div className="stat-label">丢弃字段</div>
            </div>
            <div className="stat-card">
              <div className="stat-value modified">{report.summary.requiresManual}</div>
              <div className="stat-label">需人工处理</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">
                {Math.round((report.summary.migrated / report.summary.totalFields) * 100) || 0}%
              </div>
              <div className="stat-label">迁移完成率</div>
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ marginBottom: '10px' }}>完整报告 JSON</h3>
            <pre className="json-preview">
              {JSON.stringify(report, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="container">
      <div className="header">
        <h1>表单 Schema 版本迁移工具</h1>
        <p>比较和迁移不同版本的表单配置，支持字段映射、规则编辑和数据迁移</p>
      </div>

      <div className="tabs">
        <div 
          className={`tab ${activeTab === 'diff' ? 'active' : ''}`}
          onClick={() => setActiveTab('diff')}
        >
          <ArrowLeftRight size={16} style={{ display: 'inline', marginRight: '6px' }} />
          差异对比
        </div>
        <div 
          className={`tab ${activeTab === 'migration' ? 'active' : ''}`}
          onClick={() => setActiveTab('migration')}
        >
          <RefreshCw size={16} style={{ display: 'inline', marginRight: '6px' }} />
          迁移结果
          {migrationResult && (
            <span style={{ 
              marginLeft: '8px', 
              padding: '2px 8px', 
              background: migrationResult.statistics.manualRequired > 0 ? '#fef3c7' : '#d1fae5',
              color: migrationResult.statistics.manualRequired > 0 ? '#92400e' : '#065f46',
              borderRadius: '10px',
              fontSize: '0.75rem'
            }}>
              {migrationResult.statistics.manualRequired > 0 ? '需要注意' : '已完成'}
            </span>
          )}
        </div>
        <div 
          className={`tab ${activeTab === 'rules' ? 'active' : ''}`}
          onClick={() => setActiveTab('rules')}
        >
          <Settings size={16} style={{ display: 'inline', marginRight: '6px' }} />
          迁移规则
          {migrationConfig.migrationRules.length > 0 && (
            <span style={{ 
              marginLeft: '8px', 
              padding: '2px 8px', 
              background: '#dbeafe',
              color: '#1e40af',
              borderRadius: '10px',
              fontSize: '0.75rem'
            }}>
              {migrationConfig.migrationRules.length} 条规则
            </span>
          )}
        </div>
        <div 
          className={`tab ${activeTab === 'report' ? 'active' : ''}`}
          onClick={() => setActiveTab('report')}
        >
          <FileText size={16} style={{ display: 'inline', marginRight: '6px' }} />
          迁移报告
        </div>
      </div>

      {activeTab === 'diff' && renderDiffTab()}
      {activeTab === 'migration' && renderMigrationTab()}
      {activeTab === 'rules' && renderRulesTab()}
      {activeTab === 'report' && renderReportTab()}
    </div>
  );
}
