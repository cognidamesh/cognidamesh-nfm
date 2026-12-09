// SPDX-License-Identifier: Apache-2.0

/**
 * Deterministic JSON serialization conforming to RFC 8785 (JSON Canonicalization Scheme).
 * Keys are sorted recursively by UTF-16 code-unit order without extraneous whitespace.
 */
export function serializeJcs(value) {
  if (value === null || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`RFC 8785 JCS forbids non-finite number: ${value}`);
    }
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => {
      if (item === undefined || typeof item === 'function' || typeof item === 'symbol') {
        return 'null';
      }
      if (typeof item === 'object' && item !== null && typeof item.toJSON === 'function') {
        return serializeJcs(item.toJSON());
      }
      return serializeJcs(item);
    });
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    if (typeof value.toJSON === 'function') {
      return serializeJcs(value.toJSON());
    }
    const keys = Object.keys(value)
      .filter((k) => {
        const v = value[k];
        return v !== undefined && typeof v !== 'function' && typeof v !== 'symbol';
      })
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    const entries = keys.map((k) => `${JSON.stringify(k)}:${serializeJcs(value[k])}`);
    return `{${entries.join(',')}}`;
  }
  throw new TypeError(`Unsupported value type for JCS serialization: ${typeof value}`);
}
