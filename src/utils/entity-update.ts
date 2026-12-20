import type * as Types from '@/types';

export type EntityUpdateOf<T> = T extends { properties: object } ? Types.EntityUpdate<T> : Partial<T>;

// Every <entity>Update goes through here: outer keys replace the whole value, properties merge key by key.
export function applyEntityUpdate<T extends object>(entity: T, update: NoInfer<EntityUpdateOf<T>>): T {
  const { properties, ...outer } = update as { properties?: object };
  const merged = { ...entity, ...outer };
  if (!properties) return merged;

  const currentProperties = (entity as { properties?: object }).properties;
  return { ...merged, properties: { ...currentProperties, ...properties } };
}
