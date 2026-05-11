import type { MigrationConfig } from './types';

const STORAGE_KEY = 'form_schema_migration_config';

export function saveMigrationConfig(config: MigrationConfig): void {
  try {
    const serialized = JSON.stringify(config);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (error) {
    console.error('Failed to save migration config:', error);
    throw new Error('无法保存迁移配置到 localStorage');
  }
}

export function loadMigrationConfig(): MigrationConfig | null {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return null;
    }
    return JSON.parse(serialized) as MigrationConfig;
  } catch (error) {
    console.error('Failed to load migration config:', error);
    return null;
  }
}

export function clearMigrationConfig(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear migration config:', error);
  }
}

export function updateMigrationConfig(
  updater: (config: MigrationConfig) => MigrationConfig
): MigrationConfig {
  const existing = loadMigrationConfig();
  const defaultConfig: MigrationConfig = {
    version: '1.0.0',
    createdBy: 'system',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    fieldMappings: [],
    migrationRules: []
  };
  
  const config = existing || defaultConfig;
  const updatedConfig = updater(config);
  updatedConfig.updatedAt = new Date().toISOString();
  
  saveMigrationConfig(updatedConfig);
  return updatedConfig;
}

export function addFieldMapping(
  fromFieldId: string,
  fromFieldName: string,
  toFieldId: string,
  toFieldName: string
): MigrationConfig {
  return updateMigrationConfig(config => {
    const existingIndex = config.fieldMappings.findIndex(
      m => m.fromFieldId === fromFieldId
    );
    
    const mapping = {
      fromFieldId,
      fromFieldName,
      toFieldId,
      toFieldName,
      isManual: true
    };
    
    if (existingIndex >= 0) {
      config.fieldMappings[existingIndex] = mapping;
    } else {
      config.fieldMappings.push(mapping);
    }
    
    return config;
  });
}

export function removeFieldMapping(fromFieldId: string): MigrationConfig {
  return updateMigrationConfig(config => {
    config.fieldMappings = config.fieldMappings.filter(
      m => m.fromFieldId !== fromFieldId
    );
    return config;
  });
}

export function addMigrationRule(rule: {
  fieldId: string;
  fieldName: string;
  defaultValue?: unknown;
  transformExpression?: string;
  enumMappings?: Array<{
    fieldId: string;
    fromValue: string | number | boolean;
    toValue: string | number | boolean;
  }>;
  ignore?: boolean;
}): MigrationConfig {
  return updateMigrationConfig(config => {
    const existingIndex = config.migrationRules.findIndex(
      r => r.fieldId === rule.fieldId
    );
    
    if (existingIndex >= 0) {
      config.migrationRules[existingIndex] = {
        ...config.migrationRules[existingIndex],
        ...rule
      };
    } else {
      config.migrationRules.push(rule);
    }
    
    return config;
  });
}

export function removeMigrationRule(fieldId: string): MigrationConfig {
  return updateMigrationConfig(config => {
    config.migrationRules = config.migrationRules.filter(
      r => r.fieldId !== fieldId
    );
    return config;
  });
}

export function mergeSuggestedMappings(
  suggestedMappings: Array<{
    oldFieldId: string;
    oldFieldName: string;
    newFieldId: string;
    newFieldName: string;
  }>
): MigrationConfig {
  return updateMigrationConfig(config => {
    const existingFromIds = new Set(config.fieldMappings.map(m => m.fromFieldId));
    
    suggestedMappings.forEach(suggested => {
      if (!existingFromIds.has(suggested.oldFieldId)) {
        config.fieldMappings.push({
          fromFieldId: suggested.oldFieldId,
          fromFieldName: suggested.oldFieldName,
          toFieldId: suggested.newFieldId,
          toFieldName: suggested.newFieldName,
          isManual: false
        });
      }
    });
    
    return config;
  });
}
