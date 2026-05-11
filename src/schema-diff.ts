import type {
  FormSchema,
  FormField,
  FieldRule,
  FieldOption,
  FieldDiff,
  SchemaDiffResult
} from './types';

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return false;
  
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, index) => deepEqual(item, b[index]));
  }
  
  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    
    if (keysA.length !== keysB.length) return false;
    
    return keysA.every(key => {
      return deepEqual(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key]
      );
    });
  }
  
  return false;
}

interface FieldMatch {
  v1Field: FormField;
  v2Field: FormField;
  matchType: 'exact_id_name' | 'same_name' | 'high_similarity' | 'renamed_suggestion';
  confidence: number;
}

function calculateFieldSimilarity(v1Field: FormField, v2Field: FormField): number {
  let score = 0;
  
  if (v1Field.id === v2Field.id) {
    score += 20;
  }
  
  if (v1Field.name === v2Field.name) {
    score += 40;
  }
  
  if (v1Field.type === v2Field.type) {
    score += 20;
  }
  
  if (v1Field.label === v2Field.label) {
    score += 15;
  }
  
  if (v1Field.description === v2Field.description) {
    score += 5;
  }
  
  return score;
}

function isSameFieldCore(v1Field: FormField, v2Field: FormField): boolean {
  if (v1Field.id === v2Field.id && v1Field.name === v2Field.name) {
    return true;
  }
  
  if (v1Field.name === v2Field.name) {
    return true;
  }
  
  return false;
}

function isHighConfidenceMatch(v1Field: FormField, v2Field: FormField): boolean {
  const score = calculateFieldSimilarity(v1Field, v2Field);
  
  if (score >= 70) {
    return true;
  }
  
  if (v1Field.label === v2Field.label && 
      v1Field.type === v2Field.type && 
      v1Field.name !== v2Field.name) {
    return true;
  }
  
  return false;
}

function compareRules(v1Rules: FieldRule[] | undefined, v2Rules: FieldRule[] | undefined): FieldDiff[] {
  const ruleDiffs: FieldDiff[] = [];
  
  if (!v1Rules && !v2Rules) return ruleDiffs;
  if (!v1Rules && v2Rules) {
    ruleDiffs.push({
      type: 'rule_changed',
      description: `新增验证规则`,
      newValue: v2Rules
    });
    return ruleDiffs;
  }
  if (v1Rules && !v2Rules) {
    ruleDiffs.push({
      type: 'rule_changed',
      description: `移除验证规则`,
      oldValue: v1Rules
    });
    return ruleDiffs;
  }
  
  const v1RulesMap = new Map<string, FieldRule>();
  const v2RulesMap = new Map<string, FieldRule>();
  
  v1Rules.forEach(rule => {
    const key = Object.keys(rule).filter(k => k !== 'message').join('_');
    v1RulesMap.set(key, rule);
  });
  
  v2Rules.forEach(rule => {
    const key = Object.keys(rule).filter(k => k !== 'message').join('_');
    v2RulesMap.set(key, rule);
  });
  
  v1RulesMap.forEach((rule, key) => {
    if (!v2RulesMap.has(key)) {
      ruleDiffs.push({
        type: 'rule_changed',
        description: `移除验证规则: ${key}`,
        oldValue: rule
      });
    } else {
      const v2Rule = v2RulesMap.get(key)!;
      if (!deepEqual(rule, v2Rule)) {
        ruleDiffs.push({
          type: 'rule_changed',
          description: `验证规则变更: ${key}`,
          oldValue: rule,
          newValue: v2Rule
        });
      }
    }
  });
  
  v2RulesMap.forEach((rule, key) => {
    if (!v1RulesMap.has(key)) {
      ruleDiffs.push({
        type: 'rule_changed',
        description: `新增验证规则: ${key}`,
        newValue: rule
      });
    }
  });
  
  return ruleDiffs;
}

function compareOptions(v1Options: FieldOption[] | undefined, v2Options: FieldOption[] | undefined): boolean {
  if (!v1Options && !v2Options) return true;
  if (!v1Options || !v2Options) return false;
  if (v1Options.length !== v2Options.length) return false;
  
  return v1Options.every((opt, index) => {
    const v2Opt = v2Options[index];
    return opt.value === v2Opt.value && opt.label === v2Opt.label;
  });
}

export function compareSchemas(v1Schema: FormSchema, v2Schema: FormSchema): SchemaDiffResult {
  const v1Fields = v1Schema.fields;
  const v2Fields = v2Schema.fields;
  
  const matchedPairs: FieldMatch[] = [];
  const matchedV1Ids = new Set<string>();
  const matchedV2Ids = new Set<string>();
  
  const v1FieldsByName = new Map(v1Fields.map(f => [f.name, f]));
  const v2FieldsByName = new Map(v2Fields.map(f => [f.name, f]));
  
  const v1FieldsById = new Map(v1Fields.map(f => [f.id, f]));
  const v2FieldsById = new Map(v2Fields.map(f => [f.id, f]));
  
  console.log('=== Starting Schema Diff ===');
  console.log('v1 fields:', v1Fields.map(f => `${f.id}:${f.name}`));
  console.log('v2 fields:', v2Fields.map(f => `${f.id}:${f.name}`));
  
  v1Fields.forEach(v1Field => {
    const v2FieldSameName = v2FieldsByName.get(v1Field.name);
    const v2FieldSameId = v2FieldsById.get(v1Field.id);
    
    if (v2FieldSameName) {
      if (!matchedV2Ids.has(v2FieldSameName.id)) {
        console.log(`Exact match by NAME: v1 ${v1Field.name} → v2 ${v2FieldSameName.name}`);
        matchedPairs.push({
          v1Field,
          v2Field: v2FieldSameName,
          matchType: 'same_name',
          confidence: 100
        });
        matchedV1Ids.add(v1Field.id);
        matchedV2Ids.add(v2FieldSameName.id);
        return;
      }
    }
    
    if (v2FieldSameId && v2FieldSameId.name === v1Field.name) {
      if (!matchedV2Ids.has(v2FieldSameId.id)) {
        console.log(`Exact match by ID+NAME: v1 ${v1Field.name} → v2 ${v2FieldSameId.name}`);
        matchedPairs.push({
          v1Field,
          v2Field: v2FieldSameId,
          matchType: 'exact_id_name',
          confidence: 100
        });
        matchedV1Ids.add(v1Field.id);
        matchedV2Ids.add(v2FieldSameId.id);
        return;
      }
    }
  });
  
  const unmatchedV1 = v1Fields.filter(f => !matchedV1Ids.has(f.id));
  const unmatchedV2 = v2Fields.filter(f => !matchedV2Ids.has(f.id));
  
  console.log('Unmatched v1:', unmatchedV1.map(f => `${f.id}:${f.name}`));
  console.log('Unmatched v2:', unmatchedV2.map(f => `${f.id}:${f.name}`));
  
  const potentialRenames: Array<{ oldField: FormField; newField: FormField; suggested: boolean }> = [];
  const usedInRename = new Set<string>();
  
  unmatchedV1.forEach(v1Field => {
    let bestMatch: FormField | null = null;
    let bestScore = 0;
    
    unmatchedV2.forEach(v2Field => {
      if (usedInRename.has(v2Field.id)) return;
      
      const score = calculateFieldSimilarity(v1Field, v2Field);
      
      if (score >= 50 && score > bestScore) {
        bestScore = score;
        bestMatch = v2Field;
      }
    });
    
    if (bestMatch && bestScore >= 50) {
      console.log(`Potential RENAME: v1 ${v1Field.name} → v2 ${bestMatch.name} (score: ${bestScore})`);
      potentialRenames.push({
        oldField: v1Field,
        newField: bestMatch,
        suggested: true
      });
      usedInRename.add(bestMatch.id);
      
      matchedPairs.push({
        v1Field,
        v2Field: bestMatch,
        matchType: 'renamed_suggestion',
        confidence: bestScore
      });
      matchedV1Ids.add(v1Field.id);
      matchedV2Ids.add(bestMatch.id);
    }
  });
  
  const addedFields = v2Fields.filter(f => !matchedV2Ids.has(f.id));
  const removedFields = v1Fields.filter(f => !matchedV1Ids.has(f.id));
  
  console.log('Final added:', addedFields.map(f => `${f.id}:${f.name}`));
  console.log('Final removed:', removedFields.map(f => `${f.id}:${f.name}`));
  
  const typeChangedFields: Array<{
    oldField: FormField;
    newField: FormField;
    oldType: string;
    newType: string;
  }> = [];
  
  const ruleChangedFields: Array<{
    oldField: FormField;
    newField: FormField;
    ruleChanges: FieldDiff[];
  }> = [];
  
  const optionChangedFields: Array<{
    oldField: FormField;
    newField: FormField;
    oldOptions: FieldOption[] | undefined;
    newOptions: FieldOption[] | undefined;
  }> = [];
  
  matchedPairs.forEach(({ v1Field, v2Field }) => {
    if (v1Field.type !== v2Field.type) {
      typeChangedFields.push({
        oldField: v1Field,
        newField: v2Field,
        oldType: v1Field.type,
        newType: v2Field.type
      });
    }
    
    const ruleChanges = compareRules(v1Field.rules, v2Field.rules);
    if (ruleChanges.length > 0) {
      ruleChangedFields.push({
        oldField: v1Field,
        newField: v2Field,
        ruleChanges
      });
    }
    
    if (!compareOptions(v1Field.options, v2Field.options)) {
      optionChangedFields.push({
        oldField: v1Field,
        newField: v2Field,
        oldOptions: v1Field.options,
        newOptions: v2Field.options
      });
    }
  });
  
  const fieldDiffs: FieldDiff[] = [];
  const ruleDiffs: FieldDiff[] = [];
  
  addedFields.forEach(field => {
    fieldDiffs.push({
      type: 'added',
      fieldId: field.id,
      fieldName: field.name,
      newField: field,
      description: `新增字段: ${field.name} (${field.label})`
    });
  });
  
  removedFields.forEach(field => {
    fieldDiffs.push({
      type: 'removed',
      fieldId: field.id,
      fieldName: field.name,
      oldField: field,
      description: `删除字段: ${field.name} (${field.label})`
    });
  });
  
  potentialRenames.forEach(({ oldField, newField }) => {
    fieldDiffs.push({
      type: 'renamed',
      fromFieldId: oldField.id,
      toFieldId: newField.id,
      fromFieldName: oldField.name,
      toFieldName: newField.name,
      oldField: oldField,
      newField: newField,
      description: `字段可能重命名: ${oldField.name} → ${newField.name}`
    });
  });
  
  typeChangedFields.forEach(({ oldField, newField, oldType, newType }) => {
    fieldDiffs.push({
      type: 'type_changed',
      fieldId: oldField.id,
      fieldName: oldField.name,
      oldField,
      newField,
      oldValue: oldType,
      newValue: newType,
      description: `字段类型变更: ${oldField.name} 从 ${oldType} 变为 ${newType}`
    });
  });
  
  optionChangedFields.forEach(({ oldField, newField }) => {
    fieldDiffs.push({
      type: 'option_changed',
      fieldId: oldField.id,
      fieldName: oldField.name,
      oldField,
      newField,
      description: `字段选项变更: ${oldField.name}`
    });
  });
  
  ruleChangedFields.forEach(({ oldField, newField, ruleChanges }) => {
    ruleChanges.forEach(change => {
      ruleDiffs.push({
        ...change,
        fieldId: oldField.id,
        fieldName: oldField.name,
        oldField,
        newField
      });
    });
  });
  
  console.log('=== Diff Complete ===');
  console.log('Matched pairs:', matchedPairs.map(p => `${p.v1Field.name} → ${p.v2Field.name} (${p.matchType})`));
  console.log('Added:', addedFields.length, '| Removed:', removedFields.length);
  console.log('Type changes:', typeChangedFields.length);
  
  return {
    fieldDiffs,
    ruleDiffs,
    addedFields,
    removedFields,
    renamedFields: potentialRenames,
    typeChangedFields,
    ruleChangedFields,
    optionChangedFields
  };
}

export function getFieldStatus(
  field: FormField,
  diffResult: SchemaDiffResult,
  version: 'v1' | 'v2'
): string | null {
  const isAdded = diffResult.addedFields.some(f => f.id === field.id);
  const isRemoved = diffResult.removedFields.some(f => f.id === field.id);
  
  const isInRename = diffResult.renamedFields.some(
    r => (version === 'v1' ? r.oldField.id : r.newField.id) === field.id
  );
  
  const isInTypeChange = diffResult.typeChangedFields.some(
    r => (version === 'v1' ? r.oldField.id : r.newField.id) === field.id
  );
  
  const isInRuleChange = diffResult.ruleChangedFields.some(
    r => (version === 'v1' ? r.oldField.id : r.newField.id) === field.id
  );
  
  const isInOptionChange = diffResult.optionChangedFields.some(
    r => (version === 'v1' ? r.oldField.id : r.newField.id) === field.id
  );
  
  if (version === 'v2' && isAdded) return 'new';
  if (version === 'v1' && isRemoved) return 'deleted';
  if (isInRename) return 'renamed';
  if (isInTypeChange || isInRuleChange || isInOptionChange) return 'modified';
  
  return null;
}
