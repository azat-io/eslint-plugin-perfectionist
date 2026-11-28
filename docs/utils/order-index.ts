export function orderIndex(order: readonly string[], id: string): number {
  let index = order.indexOf(id)
  return index === -1 ? order.length : index
}
