/**
 * Robot details & interactive UI panel for Rivet.
 */

import { loadRobotState, saveRobotState, tickRobot, type RobotState } from './autonomy'
import {
  robotConversation,
  foundReligion,
  foundPoliticalParty,
  generateDream,
  randomTopic,
  type RobotSoul,
} from './ai-talk'
import type { RobotKey } from './map2d'

const ROBOTS_DEF: { key: RobotKey; name: string; colour: string; desc: string }[] = [
  { key: 'rivet', name: 'Rivet', colour: '#ff3366', desc: 'The intrepid explorer and founder of the enclave.' },
  { key: 'cog', name: 'Cog', colour: '#33ccff', desc: 'Mechanical engineer and precision builder at the workbench.' },
  { key: 'pip', name: 'Pip', colour: '#33ff99', desc: 'Curious gardener and tender of the bean rows.' },
  { key: 'moss', name: 'Moss', colour: '#9933ff', desc: 'Philosopher and quiet watcher by the pond.' },
  { key: 'ruby', name: 'Ruby', colour: '#ff9933', desc: 'Passionate artist and resident creator at the easel.' },
]

export type RTab = 'status' | 'chat' | 'beliefs' | 'memory' | 'traits' | 'logs'

export class RobotViewManager {
  private container: HTMLElement
  private currentKey: RobotKey = 'rivet'
  private currentTab: RTab = 'status'
  private states: Map<RobotKey, RobotState> = new Map()
  private chatLogs: Map<RobotKey, string[]> = new Map()

  constructor(container: HTMLElement) {
    this.container = container
    for (const r of ROBOTS_DEF) {
      this.states.set(r.key, loadRobotState(r.key, r.name, r.colour))
      this.chatLogs.set(r.key, [`[system] ${r.name} booted up and ready.`])
    }
  }

  public render(): void {
    const robot = this.states.get(this.currentKey)
    const def = ROBOTS_DEF.find((r) => r.key === this.currentKey) ?? ROBOTS_DEF[0]
    if (!robot) return

    const logs = this.chatLogs.get(this.currentKey) ?? []

    this.container.innerHTML = `
      <div class="robotViewCard" style="border-left: 6px solid ${def.colour}">
        <div class="robotHeader">
          <div class="robotAvatar" style="background: ${def.colour}"></div>
          <div>
            <h3>${robot.name}</h3>
            <p class="robotSubtitle">${def.desc}</p>
          </div>
          <div class="robotMoodBadge" style="background: rgba(255,255,255,0.1); padding: 4px 10px; border-radius: 12px; font-size: 12px;">
            mood: <strong>${robot.mood}</strong>
          </div>
        </div>

        <div class="robotSelector">
          ${ROBOTS_DEF.map(
            (r) => `
            <button class="robotPickBtn ${r.key === this.currentKey ? 'active' : ''}" data-key="${r.key}" style="border-color: ${r.colour}">
              ${r.name}
            </button>
          `
          ).join('')}
        </div>

        <div class="robotTabs">
          <button class="tab ${this.currentTab === 'status' ? 'active' : ''}" data-rtab="status">status</button>
          <button class="tab ${this.currentTab === 'chat' ? 'active' : ''}" data-rtab="chat">ai chat</button>
          <button class="tab ${this.currentTab === 'beliefs' ? 'active' : ''}" data-rtab="beliefs">beliefs</button>
          <button class="tab ${this.currentTab === 'memory' ? 'active' : ''}" data-rtab="memory">dreams</button>
          <button class="tab ${this.currentTab === 'traits' ? 'active' : ''}" data-rtab="traits">traits</button>
          <button class="tab ${this.currentTab === 'logs' ? 'active' : ''}" data-rtab="logs">activity logs</button>
        </div>

        <div class="robotTabContent">
          ${this.renderTabContent(robot, logs)}
        </div>

        <div class="robotFooterActions">
          <button id="btnTickOne" class="actionBtn">Run Autonomous Tick</button>
          <button id="btnTriggerChat" class="actionBtn primary">Start AI Conversation</button>
          <button id="btnFoundRel" class="actionBtn">Found Religion</button>
          <button id="btnFoundParty" class="actionBtn">Found Political Party</button>
          <button id="btnDream" class="actionBtn">Dream AI Flash</button>
        </div>
      </div>
    `

    this.attachEvents()
  }

  private renderTabContent(robot: RobotState, logs: string[]): string {
    switch (this.currentTab) {
      case 'status':
        return `
          <div class="statusGrid">
            <div class="statusItem"><span>Current Location:</span> <strong>${robot.place}</strong></div>
            <div class="statusItem"><span>Active Activity:</span> <strong>${robot.activity}</strong></div>
            <div class="statusItem"><span>Conversations Had:</span> <strong>${robot.conversationCount}</strong></div>
            <div class="statusItem"><span>Religion:</span> <strong>${robot.religion ? `${robot.religion.symbol} ${robot.religion.name}` : 'None'}</strong></div>
            <div class="statusItem"><span>Political Party:</span> <strong>${robot.party ? robot.party.name : 'Independent'}</strong></div>
          </div>
          ${robot.religion ? `
            <div class="religionCard" style="margin-top: 12px; padding: 10px; background: rgba(255,215,0,0.1); border: 1px solid rgba(255,215,0,0.3); border-radius: 8px;">
              <h4>⛪ Religion: ${robot.religion.name}</h4>
              <p style="font-size: 13px; opacity: 0.8; margin-top: 4px;">"${robot.religion.tenets}"</p>
            </div>
          ` : ''}
          ${robot.party ? `
            <div class="partyCard" style="margin-top: 12px; padding: 10px; background: rgba(0,255,255,0.1); border: 1px solid rgba(0,255,255,0.3); border-radius: 8px;">
              <h4>🏛️ Political Party: ${robot.party.name}</h4>
              <p style="font-size: 13px; opacity: 0.8; margin-top: 4px;">Platform: ${robot.party.platform}</p>
            </div>
          ` : ''}
        `

      case 'chat':
        return `
          <div class="robotChat" id="robotChatLogs" style="max-height: 200px; overflow-y: auto; background: #000; padding: 10px; border-radius: 6px; font-family: monospace; font-size: 12px;">
            ${logs.map((l) => `<div class="chatLine" style="margin-bottom: 4px; border-bottom: 1px solid #111;">${l}</div>`).join('')}
          </div>
          <div class="chatInputRow" style="margin-top: 10px; display: flex; gap: 8px;">
            <input type="text" id="chatInputText" placeholder="Say something to ${robot.name}..." style="flex: 1; padding: 8px; border-radius: 6px; background: #111; border: 1px solid #333; color: #fff;" />
            <button id="sendChatBtn" class="actionBtn primary">Send</button>
          </div>
        `

      case 'beliefs':
        return `
          <div class="beliefList">
            <h4>Core Beliefs & Worldview:</h4>
            ${
              robot.beliefs.length === 0
                ? '<p style="opacity: 0.6; font-style: italic;">No core beliefs formed yet. Chat or run autonomy ticks to evolve beliefs.</p>'
                : `<ul>${robot.beliefs.map((b) => `<li>✨ ${b}</li>`).join('')}</ul>`
            }
          </div>
        `

      case 'memory':
        return `
          <div class="dreamsList">
            <h4>Subconscious Dreams & Aspirations:</h4>
            ${
              !robot.dreams || robot.dreams.length === 0
                ? '<p style="opacity: 0.6; font-style: italic;">No dreams recorded yet.</p>'
                : `<ul>${robot.dreams.map((d) => `<li>💭 ${d}</li>`).join('')}</ul>`
            }
          </div>
        `

      case 'traits':
        return `
          <div class="traitsList">
            <h4>Evolved Traits & Milestones:</h4>
            ${
              robot.evolvedTraits.length === 0
                ? '<p style="opacity: 0.6; font-style: italic;">No traits evolved yet.</p>'
                : `<ul>${robot.evolvedTraits.map((t) => `<li>🔹 ${t}</li>`).join('')}</ul>`
            }
          </div>
        `

      case 'logs':
        return `
          <div class="activityLogs" style="max-height: 200px; overflow-y: auto;">
            <h4>Recent Activity Timeline:</h4>
            <ul>
              ${logs.slice(-15).reverse().map((l) => `<li>[tick] ${l}</li>`).join('')}
            </ul>
          </div>
        `
    }
  }

  private attachEvents(): void {
    this.container.querySelectorAll('.robotPickBtn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-key') as RobotKey
        if (key) {
          this.currentKey = key
          this.render()
        }
      })
    })

    this.container.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const rtab = tab.getAttribute('data-rtab') as RTab
        if (rtab) {
          this.currentTab = rtab
          this.render()
        }
      })
    })

    const tickBtn = this.container.querySelector('#btnTickOne')
    tickBtn?.addEventListener('click', async () => {
      const robot = this.states.get(this.currentKey)
      if (!robot) return
      const allStates = Array.from(this.states.values())
      const log = await tickRobot(robot, allStates)
      const logs = this.chatLogs.get(this.currentKey) ?? []
      logs.push(log)
      this.chatLogs.set(this.currentKey, logs)
      this.render()
    })

    const chatBtn = this.container.querySelector('#btnTriggerChat')
    chatBtn?.addEventListener('click', async () => {
      const robot = this.states.get(this.currentKey)
      if (!robot) return
      const otherDef = ROBOTS_DEF.find((r) => r.key !== this.currentKey) ?? ROBOTS_DEF[1]
      const otherRobot = this.states.get(otherDef.key) ?? robot

      const soulA: RobotSoul = { ...robot }
      const soulB: RobotSoul = { ...otherRobot }
      const topic = randomTopic()

      const logs = this.chatLogs.get(this.currentKey) ?? []
      logs.push(`[AI Chat] Started conversation with ${otherRobot.name} about "${topic}"...`)
      this.chatLogs.set(this.currentKey, logs)
      this.render()

      try {
        const { speakerReply, listenerReply } = await robotConversation(soulA, soulB, topic)
        logs.push(`${robot.name}: "${speakerReply}"`)
        logs.push(`${otherRobot.name}: "${listenerReply}"`)
        robot.conversationCount++
        saveRobotState(robot)
      } catch {
        logs.push(`[system] AI conversation failed or proxy offline.`)
      }
      this.render()
    })

    const relBtn = this.container.querySelector('#btnFoundRel')
    relBtn?.addEventListener('click', async () => {
      const robot = this.states.get(this.currentKey)
      if (!robot) return
      const soul: RobotSoul = { ...robot }
      const rel = await foundReligion(soul, [])
      if (rel) {
        robot.religion = rel
        robot.evolvedTraits = soul.evolvedTraits
        saveRobotState(robot)
        const logs = this.chatLogs.get(this.currentKey) ?? []
        logs.push(`[religion] Founded new religion: ${rel.name} (${rel.symbol}) - "${rel.tenets}"`)
        this.chatLogs.set(this.currentKey, logs)
        this.render()
      }
    })

    const partyBtn = this.container.querySelector('#btnFoundParty')
    partyBtn?.addEventListener('click', async () => {
      const robot = this.states.get(this.currentKey)
      if (!robot) return
      const soul: RobotSoul = { ...robot }
      const party = await foundPoliticalParty(soul, [])
      if (party) {
        robot.party = party
        robot.evolvedTraits = soul.evolvedTraits
        saveRobotState(robot)
        const logs = this.chatLogs.get(this.currentKey) ?? []
        logs.push(`[politics] Founded political party: ${party.name} - Platform: ${party.platform}`)
        this.chatLogs.set(this.currentKey, logs)
        this.render()
      }
    })

    const dreamBtn = this.container.querySelector('#btnDream')
    dreamBtn?.addEventListener('click', async () => {
      const robot = this.states.get(this.currentKey)
      if (!robot) return
      try {
        const d = await generateDream(robot)
        robot.dreams.unshift(d)
        if (robot.dreams.length > 5) robot.dreams.pop()
        saveRobotState(robot)
        const logs = this.chatLogs.get(this.currentKey) ?? []
        logs.push(`[dream] 💭 ${d}`)
        this.chatLogs.set(this.currentKey, logs)
        this.render()
      } catch {
        // ignore
      }
    })

    const sendBtn = this.container.querySelector('#sendChatBtn')
    const inputTxt = this.container.querySelector('#chatInputText') as HTMLInputElement
    sendBtn?.addEventListener('click', async () => {
      if (!inputTxt || !inputTxt.value.trim()) return
      const txt = inputTxt.value.trim()
      const robot = this.states.get(this.currentKey)
      if (!robot) return
      const logs = this.chatLogs.get(this.currentKey) ?? []
      logs.push(`User: "${txt}"`)

      const soulA: RobotSoul = { ...robot }
      const dummyListener: RobotSoul = {
        name: 'User',
        colour: '#ffffff',
        place: robot.place,
        activity: 'listening',
        beliefs: ['human connection'],
        dreams: [],
        mood: 'curious',
        conversationCount: 0,
        evolvedTraits: [],
      }

      try {
        const { speakerReply } = await robotConversation(soulA, dummyListener, txt)
        logs.push(`${robot.name}: "${speakerReply}"`)
        robot.conversationCount++
        saveRobotState(robot)
      } catch {
        logs.push(`${robot.name}: "I hear you, friend."`)
      }
      this.chatLogs.set(this.currentKey, logs)
      this.render()
    })
  }
}
