export function combineVisitNotes(templates: string[], freeText: string): string {
  return [...templates, freeText.trim()].filter(Boolean).join('\n');
}
