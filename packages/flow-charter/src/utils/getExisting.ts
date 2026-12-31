/** For references that validation has checked. */
export function getExisting<Value>(map: ReadonlyMap<string, Value>, id: string): Value {
  const value = map.get(id);
  if (value === undefined) throw new Error(`Unknown id ${JSON.stringify(id)}`);

  return value;
}
