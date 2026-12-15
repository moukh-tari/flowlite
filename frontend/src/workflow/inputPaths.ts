/**
 * Every field path in a JSON object, e.g. order.id, order.customer.tier.
 * Used to suggest fields while setting up conditions and messages.
 */
export function inputPaths(input: unknown, limit = 50): string[] {
  const paths: string[] = [];
  const walk = (value: unknown, prefix: string, depth: number) => {
    if (paths.length >= limit || depth > 6) return;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (child && typeof child === 'object' && !Array.isArray(child)) {
          walk(child, path, depth + 1);
        } else {
          paths.push(path);
        }
        if (paths.length >= limit) return;
      }
    }
  };
  walk(input, '', 0);
  return paths;
}
