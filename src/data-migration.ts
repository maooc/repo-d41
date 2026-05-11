import type {
  DraftData,
  FormSchema,
  FormField,
  MigrationConfig,
  MigrationRule,
  MigrationResult,
  MigrationResultItem,
  EnumValueMapping,
  FieldMapping
} from './types';

function getFieldByName(schema: FormSchema, name: string): FormField | undefined {
  return schema.fields.find(f => f.name === name);
}

function getFieldById(schema: FormSchema, id: string): FormField | undefined {
  return schema.fields.find(f => f.id === id);
}

function applyEnumMapping(
  value: unknown,
  enumMappings: EnumValueMapping[] | undefined
): unknown {
  if (!enumMappings || enumMappings.length === 0) return value;
  
  const mapping = enumMappings.find(m => m.fromValue === value);
  return mapping ? mapping.toValue : value;
}

function applyTransformExpression(
  value: unknown,
  expression: string,
  context: Record<string, unknown>
): unknown {
  try {
    const func = new Function('value', 'context', `return ${expression}`);
    return func(value, context);
  } catch (error) {
    console.error('Transform expression error:', error);
    return value;
  }
}

function convertValueByType(
  value: unknown,
  fromType: string,
  toType: string
): { value: unknown; success: boolean; message?: string } {
  if (value === undefined || value === null) {
    return { value, success: true };
  }
  
  if (fromType === toType) {
    return { value, success: true };
  }
  
  try {
    switch (toType) {
      case 'text':
      case 'textarea':
        return { value: String(value), success: true };
        
      case 'number':
        const num = Number(value);
        if (isNaN(num)) {
          return { value, success: false, message: `无法将 "${value}" 转换为数字类型` };
        }
        return { value: num, success: true };
        
      case 'boolean':
        if (typeof value === 'string') {
          const lowerValue = value.toLowerCase();
          if (lowerValue === 'true' || lowerValue === '1' || lowerValue === 'yes') {
            return { value: true, success: true };
          }
          if (lowerValue === 'false' || lowerValue === '0' || lowerValue === 'no') {
            return { value: false, success: true };
          }
        }
        return { value: Boolean(value), success: true };
        
      case 'select':
      case 'radio':
        if (Array.isArray(value)) {
          return { 
            value: value[0], 
            success: true, 
            message: '数组类型已转换为单值，取第一个元素' 
          };
        }
        return { value, success: true };
        
      case 'multiselect':
      case 'checkbox':
        if (!Array.isArray(value)) {
          return { 
            value: [value], 
            success: true, 
            message: '单值已转换为数组类型' 
          };
        }
        return { value, success: true };
        
      case 'date':
      case 'datetime':
        const date = new Date(String(value));
        if (isNaN(date.getTime())) {
          return { 
            value, 
            success: false, 
            message: `无法将 "${value}" 转换为日期类型` 
          };
        }
        return { value: date.toISOString().split('T')[0], success: true };
        
      default:
        return { value, success: true };
    }
  } catch (error) {
    return { 
      value, 
      success: false, 
      message: `类型转换失败: ${error instanceof Error ? error.message : '未知错误'}` 
    };
  }
}

function getFieldMappingByFromId(
  mappings: FieldMapping[],
  fromFieldId: string
): FieldMapping | undefined {
  return mappings.find(m => m.fromFieldId === fromFieldId);
}

function getMigrationRuleByFieldId(
  rules: MigrationRule[],
  fieldId: string
): MigrationRule | undefined {
  return rules.find(r => r.fieldId === fieldId);
}

function validateValueAgainstOptions(
  value: unknown,
  options: Array<{ value: string | number | boolean; label: string }> | undefined
): { valid: boolean; message?: string } {
  if (!options || value === undefined || value === null) {
    return { valid: true };
  }
  
  const validValues = options.map(o => o.value);
  
  if (Array.isArray(value)) {
    const invalidValues = value.filter(v => !validValues.includes(v));
    if (invalidValues.length > 0) {
      return { 
        valid: false, 
        message: `以下值不在允许的选项中: ${invalidValues.join(', ')}` 
      };
    }
  } else {
    if (!validValues.includes(value)) {
      return { 
        valid: false, 
        message: `值 "${value}" 不在允许的选项中` 
      };
    }
  }
  
  return { valid: true };
}

export function migrateDraft(
  v1Draft: DraftData,
  v1Schema: FormSchema,
  v2Schema: FormSchema,
  migrationConfig: MigrationConfig
): MigrationResult {
  const migratedData: Record<string, unknown> = {};
  const successFields: MigrationResultItem[] = [];
  const droppedFields: MigrationResultItem[] = [];
  const manualRequiredFields: MigrationResultItem[] = [];
  const errorFields: MigrationResultItem[] = [];
  
  const v1Data = v1Draft.data;
  const processedFieldIds = new Set<string>();
  
  for (const [fieldName, value] of Object.entries(v1Data)) {
    const v1Field = getFieldByName(v1Schema, fieldName);
    
    if (!v1Field) {
      continue;
    }
    
    processedFieldIds.add(v1Field.id);
    
    const fieldMapping = getFieldMappingByFromId(
      migrationConfig.fieldMappings,
      v1Field.id
    );
    
    const migrationRule = getMigrationRuleByFieldId(
      migrationConfig.migrationRules,
      v1Field.id
    );
    
    if (migrationRule?.ignore) {
      droppedFields.push({
        fieldId: v1Field.id,
        fieldName: v1Field.name,
        status: 'dropped',
        oldValue: value,
        message: '根据迁移规则忽略此字段'
      });
      continue;
    }
    
    let targetFieldName = fieldName;
    let targetField = getFieldByName(v2Schema, fieldName);
    
    if (fieldMapping) {
      targetField = getFieldById(v2Schema, fieldMapping.toFieldId);
      if (targetField) {
        targetFieldName = targetField.name;
      }
    }
    
    if (!targetField) {
      droppedFields.push({
        fieldId: v1Field.id,
        fieldName: v1Field.name,
        status: 'dropped',
        oldValue: value,
        message: '目标 schema 中不存在对应字段，此字段已被删除'
      });
      continue;
    }
    
    let processedValue = value;
    let ruleApplied: string | undefined;
    
    if (migrationRule?.enumMappings) {
      processedValue = applyEnumMapping(processedValue, migrationRule.enumMappings);
      ruleApplied = '应用枚举值映射';
    }
    
    if (migrationRule?.transformExpression) {
      try {
        processedValue = applyTransformExpression(
          processedValue,
          migrationRule.transformExpression,
          { sourceField: v1Field, targetField }
        );
        ruleApplied = ruleApplied 
          ? `${ruleApplied}; 应用自定义转换表达式` 
          : '应用自定义转换表达式';
      } catch (error) {
        errorFields.push({
          fieldId: v1Field.id,
          fieldName: v1Field.name,
          status: 'error',
          oldValue: value,
          message: `转换表达式执行失败: ${error instanceof Error ? error.message : '未知错误'}`
        });
        continue;
      }
    }
    
    if (migrationRule?.defaultValue !== undefined && processedValue === undefined) {
      processedValue = migrationRule.defaultValue;
      ruleApplied = ruleApplied 
        ? `${ruleApplied}; 使用默认值` 
        : '使用默认值';
    }
    
    const convertResult = convertValueByType(
      processedValue,
      v1Field.type,
      targetField.type
    );
    
    if (!convertResult.success) {
      manualRequiredFields.push({
        fieldId: v1Field.id,
        fieldName: targetFieldName,
        status: 'manual_required',
        oldValue: value,
        message: `类型转换失败: ${convertResult.message} (原类型: ${v1Field.type}, 目标类型: ${targetField.type})`
      });
      continue;
    }
    
    processedValue = convertResult.value;
    if (convertResult.message) {
      ruleApplied = ruleApplied 
        ? `${ruleApplied}; ${convertResult.message}` 
        : convertResult.message;
    }
    
    const optionValidation = validateValueAgainstOptions(
      processedValue,
      targetField.options
    );
    
    if (!optionValidation.valid) {
      manualRequiredFields.push({
        fieldId: v1Field.id,
        fieldName: targetFieldName,
        status: 'manual_required',
        oldValue: value,
        newValue: processedValue,
        message: optionValidation.message
      });
      continue;
    }
    
    migratedData[targetFieldName] = processedValue;
    
    const item: MigrationResultItem = {
      fieldId: targetField.id,
      fieldName: targetFieldName,
      status: 'success',
      oldValue: value,
      newValue: processedValue,
      ruleApplied
    };
    
    if (convertResult.message) {
      item.message = convertResult.message;
    }
    
    successFields.push(item);
  }
  
  const v2FieldsNotInV1 = v2Schema.fields.filter(
    f => !processedFieldIds.has(f.id) && 
         !migrationConfig.fieldMappings.some(m => m.toFieldId === f.id)
  );
  
  v2FieldsNotInV1.forEach(field => {
    const migrationRule = getMigrationRuleByFieldId(
      migrationConfig.migrationRules,
      field.id
    );
    
    if (migrationRule?.defaultValue !== undefined) {
      migratedData[field.name] = migrationRule.defaultValue;
      successFields.push({
        fieldId: field.id,
        fieldName: field.name,
        status: 'success',
        newValue: migrationRule.defaultValue,
        ruleApplied: '使用默认值'
      });
    } else if (field.defaultValue !== undefined) {
      migratedData[field.name] = field.defaultValue;
      successFields.push({
        fieldId: field.id,
        fieldName: field.name,
        status: 'success',
        newValue: field.defaultValue,
        ruleApplied: '使用字段默认值'
      });
    }
    
    if (field.rules?.some(r => r.required)) {
      manualRequiredFields.push({
        fieldId: field.id,
        fieldName: field.name,
        status: 'manual_required',
        message: '此字段为必填字段，无默认值，需要人工处理'
      });
    }
  });
  
  const total = 
    successFields.length + 
    droppedFields.length + 
    manualRequiredFields.length + 
    errorFields.length;
  
  return {
    sourceVersion: v1Schema.version,
    targetVersion: v2Schema.version,
    migratedAt: new Date().toISOString(),
    successFields,
    droppedFields,
    manualRequiredFields,
    errorFields,
    migratedData,
    statistics: {
      total,
      success: successFields.length,
      dropped: droppedFields.length,
      manualRequired: manualRequiredFields.length,
      error: errorFields.length
    }
  };
}

export function createMigrationReport(
  migrationResult: MigrationResult,
  migrationConfig: MigrationConfig
): string {
  const { statistics, successFields, droppedFields, manualRequiredFields } = migrationResult;
  
  const report = {
    title: '表单 Schema 迁移报告',
    generatedAt: new Date().toISOString(),
    sourceVersion: migrationResult.sourceVersion,
    targetVersion: migrationResult.targetVersion,
    summary: {
      totalFields: statistics.total,
      migrated: statistics.success,
      dropped: statistics.dropped,
      requiresManual: statistics.manualRequired
    },
    details: {
      migrated: successFields.map(f => ({
        fieldId: f.fieldId,
        fieldName: f.fieldName,
        oldValue: f.oldValue,
        newValue: f.newValue,
        transform: f.ruleApplied || '直接迁移'
      })),
      dropped: droppedFields.map(f => ({
        fieldId: f.fieldId,
        fieldName: f.fieldName,
        oldValue: f.oldValue,
        reason: f.message || '字段已删除'
      })),
      requiresManual: manualRequiredFields.map(f => ({
        fieldId: f.fieldId,
        fieldName: f.fieldName,
        oldValue: f.oldValue,
        reason: f.message || '需要人工确认'
      }))
    },
    migrationConfig
  };
  
  return JSON.stringify(report, null, 2);
}

export function downloadJSON(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
