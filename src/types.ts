export type FieldType = 
  | 'text' 
  | 'textarea' 
  | 'number' 
  | 'select' 
  | 'multiselect' 
  | 'radio' 
  | 'checkbox' 
  | 'date' 
  | 'datetime' 
  | 'boolean' 
  | 'object' 
  | 'array';

export interface FieldRule {
  required?: boolean;
  maxLength?: number;
  minLength?: number;
  max?: number;
  min?: number;
  pattern?: string;
  message?: string;
  validator?: string;
}

export interface FieldOption {
  value: string | number | boolean;
  label: string;
}

export interface FormField {
  id: string;
  name: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  defaultValue?: unknown;
  rules?: FieldRule[];
  options?: FieldOption[];
  disabled?: boolean;
  hidden?: boolean;
  description?: string;
  fields?: FormField[];
}

export interface FormSchema {
  version: string;
  name: string;
  description?: string;
  fields: FormField[];
  metadata?: Record<string, unknown>;
}

export interface DraftData {
  id: string;
  schemaVersion: string;
  createdAt: string;
  updatedAt: string;
  data: Record<string, unknown>;
}

export type DiffType = 
  | 'added' 
  | 'removed' 
  | 'renamed' 
  | 'type_changed' 
  | 'rule_changed' 
  | 'option_changed' 
  | 'default_changed';

export interface FieldDiff {
  type: DiffType;
  fieldId?: string;
  fieldName?: string;
  oldValue?: unknown;
  newValue?: unknown;
  oldField?: FormField;
  newField?: FormField;
  fromFieldId?: string;
  toFieldId?: string;
  fromFieldName?: string;
  toFieldName?: string;
  description: string;
}

export interface SchemaDiffResult {
  fieldDiffs: FieldDiff[];
  ruleDiffs: FieldDiff[];
  addedFields: FormField[];
  removedFields: FormField[];
  renamedFields: {
    oldField: FormField;
    newField: FormField;
    suggested: boolean;
  }[];
  typeChangedFields: {
    oldField: FormField;
    newField: FormField;
    oldType: FieldType;
    newType: FieldType;
  }[];
  ruleChangedFields: {
    oldField: FormField;
    newField: FormField;
    ruleChanges: FieldDiff[];
  }[];
  optionChangedFields: {
    oldField: FormField;
    newField: FormField;
    oldOptions: FieldOption[] | undefined;
    newOptions: FieldOption[] | undefined;
  }[];
}

export interface FieldMapping {
  fromFieldId: string;
  toFieldId: string;
  fromFieldName: string;
  toFieldName: string;
  isManual: boolean;
}

export interface EnumValueMapping {
  fieldId: string;
  fromValue: string | number | boolean;
  toValue: string | number | boolean;
}

export interface MigrationRule {
  fieldId: string;
  fieldName: string;
  defaultValue?: unknown;
  transformExpression?: string;
  enumMappings?: EnumValueMapping[];
  ignore?: boolean;
  customHandler?: string;
}

export interface MigrationConfig {
  version: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  fieldMappings: FieldMapping[];
  migrationRules: MigrationRule[];
}

export type MigrationStatus = 
  | 'success' 
  | 'dropped' 
  | 'manual_required' 
  | 'error';

export interface MigrationResultItem {
  fieldId: string;
  fieldName: string;
  status: MigrationStatus;
  oldValue?: unknown;
  newValue?: unknown;
  message?: string;
  ruleApplied?: string;
}

export interface MigrationResult {
  sourceVersion: string;
  targetVersion: string;
  migratedAt: string;
  successFields: MigrationResultItem[];
  droppedFields: MigrationResultItem[];
  manualRequiredFields: MigrationResultItem[];
  errorFields: MigrationResultItem[];
  migratedData: Record<string, unknown>;
  statistics: {
    total: number;
    success: number;
    dropped: number;
    manualRequired: number;
    error: number;
  };
}

export interface MigrationReport {
  title: string;
  generatedAt: string;
  sourceVersion: string;
  targetVersion: string;
  summary: {
    totalFields: number;
    migrated: number;
    dropped: number;
    requiresManual: number;
  };
  details: {
    migrated: Array<{
      fieldId: string;
      fieldName: string;
      oldValue: string;
      newValue: string;
      transform: string;
    }>;
    dropped: Array<{
      fieldId: string;
      fieldName: string;
      oldValue: string;
      reason: string;
    }>;
    requiresManual: Array<{
      fieldId: string;
      fieldName: string;
      oldValue: string;
      reason: string;
    }>;
  };
  migrationConfig: MigrationConfig;
}

export interface AppState {
  v1Schema: FormSchema;
  v2Schema: FormSchema;
  v1Draft: DraftData;
  diffResult: SchemaDiffResult | null;
  migrationConfig: MigrationConfig;
  migrationResult: MigrationResult | null;
  activeTab: 'diff' | 'migration' | 'rules' | 'report';
  isLoading: boolean;
}
