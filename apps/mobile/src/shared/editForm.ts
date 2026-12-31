import { FormSpec } from './forms';
export function editForm(spec: FormSpec, record: object, path: string, title: string): FormSpec {
  const values = record as Record<string, unknown>;
  return { ...spec, path, title, method: 'PUT', fields: spec.fields.map(field => {
    const value = values[field.key];
    const initial = field.kind === 'money' ? (Number(value) / 100).toFixed(2) :
      Array.isArray(value) ? value.join(', ') : typeof value === 'boolean' ? value ? 'yes' : 'no' : String(value ?? '');
    return { ...field, initial };
  }) };
}
