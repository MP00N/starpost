/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { EXCLUDED_GROUPS, FILTER_ALL, QUOTA_TYPE_VALUES } from '../constants'
import type { PricingModel } from '../types'

// ----------------------------------------------------------------------------
// Model Helper Utilities
// ----------------------------------------------------------------------------

/**
 * Pick the description for one group out of `usable_group`.
 *
 * `/api/pricing` sends `{group: "description"}` — the value is the string
 * itself. `/api/user/groups`, which the API-key drawer reads, sends
 * `{desc, ratio}` instead. Both are accepted here so a page cannot go blank by
 * reading the wrong one; that mistake is silent, because `"text".desc` is
 * simply `undefined` and no type check catches it.
 *
 * Returns '' for the "all" pseudo-group and for groups with no description, so
 * callers can render nothing rather than an empty box.
 */
export function getGroupDescription(
  usableGroup: Record<string, unknown> | undefined,
  group: string
): string {
  if (!group || group === FILTER_ALL) return ''
  const value = usableGroup?.[group]
  const raw =
    typeof value === 'string'
      ? value
      : typeof value === 'object' && value !== null
        ? (value as { desc?: unknown }).desc
        : undefined
  return typeof raw === 'string' ? raw.trim() : ''
}

/**
 * Get available groups for a model
 *
 * Only the keys matter here, so the value type is left open: `/api/pricing`
 * sends a plain description string while `/api/user/groups` sends
 * `{desc, ratio}`. Narrowing this to one of them made the other fail to type
 * check without saying anything useful.
 */
export function getAvailableGroups(
  model: PricingModel,
  usableGroup: Record<string, unknown>,
  visibleGroups: readonly string[] = []
): string[] {
  const modelEnableGroups = Array.isArray(model.enable_groups)
    ? model.enable_groups
    : []
  const groups = new Set([...Object.keys(usableGroup), ...visibleGroups])

  return [...groups]
    .filter((g) => !EXCLUDED_GROUPS.includes(g))
    .filter((g) => modelEnableGroups.includes(g))
}

/**
 * Read a configured group ratio while preserving valid zero ratios.
 */
export function getConfiguredGroupRatio(
  groupRatio: Record<string, number>,
  group: string
): number {
  const ratio = groupRatio[group]
  return typeof ratio === 'number' && Number.isFinite(ratio) ? ratio : 1
}

/**
 * Effective ratio of a model in a group: the group ratio times the group
 * model ratio rule that matched the model. `groupRatio` is the plain
 * group → ratio map returned by the pricing API.
 */
export function getEffectiveGroupRatio(
  model: PricingModel,
  groupRatio: Record<string, number>,
  group: string
): number {
  const ratio =
    getConfiguredGroupRatio(groupRatio, group) *
    getConfiguredGroupRatio(model.group_model_ratio ?? {}, group)
  // Drop float noise such as 1.2 × 0.6 = 0.7199999999999999.
  return Number.parseFloat(ratio.toPrecision(12))
}

/** Effective ratios of a model for every group of the plain ratio map. */
export function getEffectiveGroupRatios(
  model: PricingModel,
  groupRatio: Record<string, number>
): Record<string, number> {
  return Object.fromEntries(
    Object.keys(groupRatio).map((group) => [
      group,
      getEffectiveGroupRatio(model, groupRatio, group),
    ])
  )
}

export function isSubscriptionGroup(
  model: PricingModel,
  group: string
): boolean {
  return model.subscription_groups?.includes(group) ?? false
}

/**
 * Groups that compete for the summary price shown without a group filter:
 * subscription groups only count when the model has no other group.
 */
export function getSummaryPriceGroups(
  model: PricingModel,
  groups: string[]
): string[] {
  const ordinary = groups.filter((group) => !isSubscriptionGroup(model, group))
  return ordinary.length > 0 ? ordinary : groups
}

/**
 * Resolve the group ratio used by model square summary prices, and whether
 * that price is charged in subscription credits.
 *
 * When no specific group is selected, the model square shows the best price
 * available to the viewer outside subscription groups. When a group filter is
 * active, it shows that group's price instead.
 */
export function getDisplayGroupPricing(
  model: PricingModel,
  selectedGroup?: string
): { ratio: number; subscription: boolean } {
  const modelEnableGroups = Array.isArray(model.enable_groups)
    ? model.enable_groups
    : []
  const groupRatio = model.group_ratio || {}

  if (
    selectedGroup &&
    selectedGroup !== FILTER_ALL &&
    modelEnableGroups.includes(selectedGroup)
  ) {
    return {
      ratio: getConfiguredGroupRatio(groupRatio, selectedGroup),
      subscription: isSubscriptionGroup(model, selectedGroup),
    }
  }

  const enabledAllGroups = modelEnableGroups.includes('all')
  const pricedGroups = Object.entries(groupRatio)
    .filter(([group]) => enabledAllGroups || modelEnableGroups.includes(group))
    .filter(([, ratio]) => typeof ratio === 'number' && Number.isFinite(ratio))
    .map(([group]) => group)
  const groups = getSummaryPriceGroups(model, pricedGroups)
  if (groups.length === 0) return { ratio: 1, subscription: false }

  let best = groups[0]
  for (const group of groups) {
    if (groupRatio[group] < groupRatio[best]) best = group
  }
  return {
    ratio: groupRatio[best],
    subscription: isSubscriptionGroup(model, best),
  }
}

/** The group ratio of the model square summary price. */
export function getDisplayGroupRatio(
  model: PricingModel,
  selectedGroup?: string
): number {
  return getDisplayGroupPricing(model, selectedGroup).ratio
}

/**
 * Replace model placeholder in endpoint path
 */
export function replaceModelInPath(path: string, modelName: string): string {
  return path.replaceAll('{model}', modelName)
}

/**
 * Check if model is token-based pricing
 */
export function isTokenBasedModel(model: PricingModel): boolean {
  return model.quota_type === QUOTA_TYPE_VALUES.TOKEN
}
