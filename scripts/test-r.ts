/**
 * Check 133: the walk rule. A place walked to 30 seconds ago is cooled; a place
 * walked to 5 minutes ago is free. The pick reads this helper, so the pool can
 * never choose a walk that `perform` would refuse.
 */
import { check } from './testkit'
import { walkCooled } from './mind/loop'

export function run(): void {
  check(133, 'walk cool-down: 30 seconds is cooled, 5 minutes is free', () => {
    const now = Date.parse('2026-12-15T12:00:00.000Z')
    const t30 = [{ at: new Date(now - 30_000).toISOString(), action: 'walk', place: 'house' }]
    const t5 = [{ at: new Date(now - 5 * 60_000).toISOString(), action: 'walk', place: 'house' }]
    if (!walkCooled(t30, 'house', now)) return 'walk to house 30 s ago must be cooled'
    if (walkCooled(t5, 'house', now)) return 'walk to house 5 min ago must be free'
    if (walkCooled(t30, 'garden', now)) return 'another place must be free'
    return null
  })
}
