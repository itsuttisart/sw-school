export const DEFAULT_TEACHER_PREFIXES = ['นาย', 'นาง', 'นางสาว'];
export const DEFAULT_STUDENT_PREFIXES = ['Mr.', 'Mrs.', 'Ms.', 'นาย', 'นาง', 'นางสาว', 'เด็กชาย', 'เด็กหญิง', 'Master', 'ด.ช.', 'ด.ญ.'];

export function getPersonPrefixes(value: unknown, fallback: readonly string[]) {
  if (!Array.isArray(value)) return [...fallback];
  const prefixes = value
    .filter((prefix): prefix is string => typeof prefix === 'string')
    .map(prefix => prefix.trim())
    .filter(Boolean);
  return prefixes.length ? [...new Set(prefixes)] : [...fallback];
}

function normalizePrefix(value: string) {
  const normalized = value.normalize('NFC').replace(/[\s.]/g, '').toLocaleLowerCase();
  return normalized === 'นส' ? 'นางสาว' : normalized;
}

function prefixVariants(prefix: string) {
  return normalizePrefix(prefix) === 'นางสาว'
    ? [prefix, 'นางสาว', 'น.ส.', 'น.ส', 'นส']
    : [prefix];
}

export function resolvePersonName(firstName: string, prefix: string, prefixes: readonly string[]) {
  const cleanFirstName = firstName.trim();
  const cleanPrefix = prefix.trim();
  const configuredPrefix = prefixes.find(option => normalizePrefix(option) === normalizePrefix(cleanPrefix));
  const leadingPrefix = prefixes
    .flatMap(option => prefixVariants(option).map(variant => ({ option, variant })))
    .sort((left, right) => right.variant.length - left.variant.length)
    .find(({ variant }) => cleanFirstName.toLocaleLowerCase().startsWith(variant.toLocaleLowerCase()));
  let resolvedPrefix = configuredPrefix || cleanPrefix;
  let resolvedFirstName = cleanFirstName;

  if (leadingPrefix && (!resolvedPrefix || normalizePrefix(resolvedPrefix) === normalizePrefix(leadingPrefix.option))) {
    resolvedPrefix = leadingPrefix.option;
    resolvedFirstName = cleanFirstName.slice(leadingPrefix.variant.length).trim();
  }

  return { prefix: resolvedPrefix, firstName: resolvedFirstName };
}
