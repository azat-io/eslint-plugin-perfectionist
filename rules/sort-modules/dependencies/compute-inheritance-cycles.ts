import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { SortModulesSortingNode } from '../types'

/**
 * A decorator can capture a subclass before it is initialized, but extends
 * needs its base immediately. Keep the source order within such a cycle and
 * resolve dependencies on the cycle only after its last member is ready. Remove
 * internal edges from each member's dependencies so diagnostics still name the
 * original declarations for external references.
 *
 * @param nodes - Declarations in source order.
 * @returns Each cycle member mapped to its entire cycle in source order.
 */
export function computeInheritanceCycles(
  nodes: SortModulesSortingNode[],
): Map<SortModulesSortingNode, SortModulesSortingNode[]> {
  let cycles = new Map<SortModulesSortingNode, SortModulesSortingNode[]>()
  let bases = new Map<string, string>()
  for (let { name, node } of nodes) {
    let declaration = 'declaration' in node ? node.declaration : node
    if (
      declaration?.type === AST_NODE_TYPES.ClassDeclaration &&
      declaration.superClass?.type === AST_NODE_TYPES.Identifier
    ) {
      bases.set(name, declaration.superClass.name)
    }
  }
  if (bases.size === 0) {
    return cycles
  }

  let providers = new Map<string, SortModulesSortingNode[]>()
  for (let node of nodes) {
    let entries = providers.get(node.name) ?? []
    entries.push(node)
    providers.set(node.name, entries)
  }
  let components = new Map<string, Set<string>>()
  let indices = new Map<string, number>()
  let active = new Set<string>()
  let stack: string[] = []
  for (let name of providers.keys()) {
    if (!indices.has(name)) {
      visit(name)
    }
  }
  if (components.size > 0) {
    let units = new Map<Set<string>, SortModulesSortingNode[]>()
    for (let node of nodes) {
      let component = components.get(node.name)
      if (component) {
        let unit = units.get(component) ?? []
        unit.push(node)
        units.set(component, unit)
        cycles.set(node, unit)
        node.dependencies = node.dependencies.filter(
          name => !component.has(name),
        )
      }
    }
  }
  return cycles

  function visit(name: string): number {
    let index = indices.size
    indices.set(name, index)
    active.add(name)
    stack.push(name)
    let low = index
    for (let node of providers.get(name)!) {
      for (let dependency of node.dependencies) {
        if (!providers.has(dependency)) {
          continue
        }
        let seen = indices.get(dependency)
        if (seen === undefined) {
          low = Math.min(low, visit(dependency))
        } else if (active.has(dependency)) {
          low = Math.min(low, seen)
        }
      }
    }
    if (low === index) {
      let members = new Set<string>()
      let member: string
      do {
        member = stack.pop()!
        active.delete(member)
        members.add(member)
      } while (member !== name)
      if (
        members.size > 1 &&
        [...members].some(item => {
          let base = bases.get(item)
          return base !== undefined && members.has(base)
        })
      ) {
        for (let item of members) {
          components.set(item, members)
        }
      }
    }
    return low
  }
}
