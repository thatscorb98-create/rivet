/**
 * Enclosure simulation manager. Integrates 3D map, 2D overview, and autonomous ticks.
 */

import { tickAll, loadRobotState, type RobotState } from './autonomy'
import './ideas-view'
import './yard-page'

export class EnclosureManager {
  private robotStates: RobotState[] = []
  private tickInterval: number | null = null

  constructor(_container: HTMLElement) {
    this.initRobots()
  }

  private initRobots(): void {
    const keys: { key: 'rivet' | 'cog' | 'pip' | 'moss' | 'ruby'; name: string; colour: string }[] = [
      { key: 'rivet', name: 'Rivet', colour: '#ff3366' },
      { key: 'cog', name: 'Cog', colour: '#33ccff' },
      { key: 'pip', name: 'Pip', colour: '#33ff99' },
      { key: 'moss', name: 'Moss', colour: '#9933ff' },
      { key: 'ruby', name: 'Ruby', colour: '#ff9933' },
    ]
    this.robotStates = keys.map((r) => loadRobotState(r.key, r.name, r.colour))
  }

  public startAutonomousLoop(): void {
    if (this.tickInterval) return
    this.tickInterval = window.setInterval(async () => {
      try {
        await tickAll(this.robotStates)
      } catch (err) {
        console.error('Autonomy tick error:', err)
      }
    }, 30_000)
  }

  public stopAutonomousLoop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval)
      this.tickInterval = null
    }
  }
}
