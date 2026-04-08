/**
 * @notice Converts a Date or ISO string into a uint256 unix timestamp.
 */
export function toUnixTimestamp(input: Date | string): bigint {
  const ms = typeof input === 'string' ? Date.parse(input) : input.getTime();
  if (Number.isNaN(ms)) {
    throw new Error(`Invalid date input: ${String(input)}`);
  }
  return BigInt(Math.floor(ms / 1000));
}

/**
 * @notice Converts a uint256 unix timestamp to an ISO date string.
 */
export function fromUnixTimestamp(value: bigint | number): string {
  const seconds = typeof value === 'bigint' ? Number(value) : value;
  return new Date(seconds * 1000).toISOString();
}

/**
 * @notice Recursively serialises any bigint values inside an object/array
 *         tree into strings, so the result is JSON-safe.
 */
export function serialiseBigints<T>(value: T): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return value.map(serialiseBigints);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serialiseBigints(v);
    }
    return out;
  }
  return value;
}
