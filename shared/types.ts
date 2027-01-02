import type { TidyRecord } from './tidy'
import type { Interest } from './interests'
import type { Aspiration, Dream, ExistAnswer, Insight } from './inner-life'
import type { HisAsk } from './asks'
import type { HisRequest } from './requests'
import type { SandboxWork } from './sandbox'
import type { KeepsakeState } from './keepsakes'
import type { LookupRecord } from './lookup'
import type { PaintQueueItem, PaintStop, PaintTry, PendingPainting } from './zoo'

/**
 * The five feelings, in plain words, each with its own colour.
 * They are what he feels now, not how full a battery is.
 */
export type Feeling = 'fullness' | 'energy' | 'wonder' | 'joy' | 'calm'

export const FEELINGS: Feeling[] = ['fullness', 'energy', 'wonder', 'joy', 'calm']

export const FEELING_LABELS: Record<Feeling, string> = {
  fullness: 'fullness',
  energy: 'energy',
  wonder: 'wonder',
  joy: 'joy',
  calm: 'calm',
}

/** No pink. Warm amber, green, quiet blue, gold, teal. */
export const FEELING_TINT: Record<Feeling, string> = {
  fullness: '#c9a46a',
  energy: '#7fb489',
  wonder: '#7f9fc4',
  joy: '#d9b25e',
  calm: '#7fb0a8',
}

/** The weather over the island. He can change it. */
export type Weather = 'clear' | 'cloud' | 'mist' | 'rain' | 'storm'

export const WEATHERS: Weather[] = ['clear', 'cloud', 'mist', 'rain', 'storm']

export type Need = 'rest' | 'curiosity' | 'company' | 'making' | 'quiet'

export const NEEDS: Need[] = ['rest', 'curiosity', 'company', 'making', 'quiet']

export const NEED_LABELS: Record<Need, string> = {
  rest: 'rest',
  curiosity: 'curiosity',
  company: 'company',
  making: 'making',
  quiet: 'quiet',
}

export type GarmentKey = 'none' | 'apron' | 'raincoat' | 'partyhat' | 'scarf'

export type Garment = {
  key: GarmentKey
  name: string
  /** one line for the model, in the manifest */
  line: string
}

export const WARDROBE: Garment[] = [
  { key: 'none', name: 'nothing', line: 'bare metal, as he was made' },
  { key: 'apron', name: 'the work apron', line: 'canvas apron, pockets full of screws' },
  { key: 'raincoat', name: 'the rain coat', line: 'a long oilskin coat, hood up when it storms' },
  { key: 'partyhat', name: 'the party hat', line: 'a paper cone with a bobble on top, for no reason at all' },
  { key: 'scarf', name: 'the scarf', line: 'a knit scarf, one end always loose' },
]

export type MemoryKind = 'act' | 'quiet' | 'sleep' | 'wake' | 'heard' | 'dress' | 'plan'

export type MemoryEntry = {
  at: string
  kind: MemoryKind
  text: string
}

/** One line on one of Cog's own memory shelves: DID, LIKE, LEARNED, WANT or ME. */
export type NeighbourShelfLine = {
  at: string
  text: string
  /** the real thing a LIKE or WANT names */
  thing?: string
  done?: boolean
}

/** One line of a person's talk with one robot, kept in that robot's own memory. */
export type RobotChatLine = {
  at: string
  from: 'person' | 'robot'
  text: string
}

/** Cog, the second robot in the yard. His own body, voice and five shelves. */
export type Neighbour = {
  version: 1
  id: string
  name: string
  colour: string
  voice: string
  place: string
  spot: Spot
  facing: number
  activity: string
  activityAt: string
  lastAction: string
  lastResult: string
  thought: string
  thoughtAt: string
  lastActAt?: string
  lastMeetingAt?: string
  lastMoveTo?: string
  /** a painting this robot looked at, and the opinion it wants to tell Rivet */
  opinion?: { at: string; paintingId: string; title: string; who: string; text: string; told?: boolean }
  /** names of the robots this one has already met */
  metWith?: string[]
  /** piece 54: talk with Corbin, oldest first, both sides kept in memory */
  chat?: RobotChatLine[]
  /** piece 54: this robot's own thoughts over time, newest last */
  thoughts?: { at: string; text: string }[]
  shelves: {
    DID: NeighbourShelfLine[]
    LIKE: NeighbourShelfLine[]
    LEARNED: NeighbourShelfLine[]
    WANT: NeighbourShelfLine[]
    ME: NeighbourShelfLine[]
  }
}

/** One line in a shared yard event, with the robot who said it. */
export type RobotEventLine = { who: string; text: string }

/** Piece 78: what kind of real thing an idea is about. */
export type IdeaCategory = 'paint' | 'garden' | 'pond' | 'greenhouse' | 'sandbox' | 'bench' | 'netcafe'

/** One robot holding an idea, in its own words, credited to who said it first. */
export type IdeaHolder = {
  name: string
  at: string
  words: string
  creditedTo: string
}

/** Piece 90: one holder's real answer to a real objection. */
export type IdeaObjectionAnswer = {
  name: string
  at: string
  day: number
  kind: 'hold' | 'change' | 'drop'
  words: string
  why: string
  refs?: SocietyRef[]
}

/** One real objection kept on an idea. */
export type IdeaObjection = {
  name: string
  at: string
  day?: number
  words: string
  /** piece 90: plain reason from the objector's real cause */
  why?: string
  cause?: IdeaPositionCause
  sourceId?: string
  refs?: SocietyRef[]
  /** piece 90: the holder's one answer in a real talk */
  answer?: IdeaObjectionAnswer
}

/** Piece 78: one idea a robot formed from a real showing, painting or thought. */
export type Idea = {
  id: string
  at: string
  day: number
  /** the robot who formed it first */
  by: string
  /** short idea in that robot's own words */
  words: string
  /** why it came up, from the real act, thought or showing */
  why: string
  /** stable key of the real subject, so two robots can hold the same idea */
  subjectKey: string
  /** the real subject in plain words */
  subject: string
  category: IdeaCategory
  sourceKind: 'showing' | 'painting' | 'thought'
  sourceId?: string
  holders: IdeaHolder[]
  objections: IdeaObjection[]
  /** robots that saw or heard the idea and did not take it up */
  ignored?: { name: string; at: string }[]
  /** piece 88: real agree/disagree positions with a plain reason and cause */
  positions?: IdeaPosition[]
  /** piece 88: plain holder count (agree positions) and disagreement count */
  support?: number
  disagree?: number
  memberCount?: number
  /** piece 88: live shared idea formed when enough robots hold this idea */
  sharedIdeaId?: string
  active: boolean
  endedAt?: string
  circleId?: string
  /** piece 83: robots that dropped an idea keep their old reason here */
  dropped?: { name: string; at: string; day: number; why: string }[]
}

/** Piece 88: one robot's agree or disagree position on an idea, with its real reason. */
export type IdeaPositionCause = 'held' | 'heard' | 'read' | 'saw' | 'argued' | 'migration'
export type IdeaPosition = {
  name: string
  at: string
  day: number
  stance: 'agree' | 'disagree'
  why: string
  cause: IdeaPositionCause
  sourceId?: string
  refs: SocietyRef[]
}

/** Piece 88: an idea held by enough robots, with a plain name, founder and followers. */
export type SharedIdeaJoin = {
  name: string
  at: string
  day: number
  why: string
  cause?: string
  refs: SocietyRef[]
}

export type SharedIdea = {
  id: string
  ideaId: string
  name: string
  at: string
  day: number
  startedDay: number
  founder: string
  founderAt: string
  founderDay: number
  status: 'live' | 'ended'
  followers: string[]
  joined: SharedIdeaJoin[]
  left: { name: string; at: string; day: number; why: string; refs: SocietyRef[] }[]
  endedDay?: number
  endedAt?: string
  endReason?: string
  refs: SocietyRef[]
}

/** Piece 78: a named circle that forms when two or more robots hold one idea. */
export type Circle = {
  id: string
  at: string
  day: number
  name: string
  ideaId: string
  ideaWords: string
  members: string[]
  /** the small custom the members really do together */
  custom: string
  category: IdeaCategory
  subject: string
  status: 'live' | 'ended'
  endedAt?: string
  left: { name: string; at: string; why: string }[]
  customs: { id?: string; at: string; day: number; names: string[]; text: string; place?: string; category?: IdeaCategory }[]
}

/** Piece 78: one painting shown from one robot to another, with the real answer. */
export type Showing = {
  id: string
  at: string
  day: number
  from: string
  to: string
  paintingId: string
  title: string
  subject: string
  subjectKey: string
  category: IdeaCategory
  place: string
  placeLabel: string
  outcome: 'shown' | 'busy' | 'refused'
  /** what the other robot saw in the painting */
  saw?: string
  likes?: boolean
  /** one thing the other robot would change */
  change?: string
  response?: string
  ideaId?: string
  reaction?: 'adopt' | 'argue' | 'ignore' | 'none'
  objection?: string
}

/** Piece 79: one robot's answer on a rule or repeal vote. */
export type RuleVoteValue = 'yes' | 'no' | 'none'

/** Piece 79: one vote with one short reason in the robot's own words. */
export type RuleVote = {
  name: string
  vote: RuleVoteValue
  why: string
  at: string
}

/** Piece 79: the recorded tally of a vote. */
export type RuleTally = {
  yes: number
  no: number
  none: number
  voted: number
}

/** Piece 79: one real follow or break of a live rule, only after the act happened. */
export type RuleAct = {
  at: string
  day: number
  name: string
  text: string
  /** real place where the act happened, when the act was made by a rule */
  place?: string
  /** piece 89: plain reason from the real act */
  reason?: string
  /** piece 89: real action name, e.g. paint */
  action?: string
}

/** Piece 79: a second vote to repeal a passed rule. */
export type RuleRepeal = {
  at: string
  day: number
  by: string
  why: string
  votes: RuleVote[]
  tally?: RuleTally
  result?: 'passed' | 'failed'
  decidedAt?: string
  decidedDay?: number
}

/** Piece 79: a proposed yard rule, with its votes, outcome and real acts. */
export type Rule = {
  id: string
  at: string
  day: number
  by: string
  words: string
  why: string
  subjectKey: string
  subject: string
  category: IdeaCategory
  ideaId?: string
  status: 'open' | 'passed' | 'failed' | 'repealed' | 'lapsed'
  votes: RuleVote[]
  tally?: RuleTally
  decidedAt?: string
  decidedDay?: number
  passedDay?: number
  lastFollowedDay?: number
  followed: RuleAct[]
  broken: RuleAct[]
  repeal?: RuleRepeal
  repealedDay?: number
  lapsedDay?: number
  lapsedAt?: string
  /** the live custom that fed this proposal, when a custom started it */
  customId?: string
}

/** Piece 80: one real source behind a custom, belief, rite or history line. */
export type SocietyRef = {
  source:
    | 'sharedJob'
    | 'rule'
    | 'circle'
    | 'custom'
    | 'belief'
    | 'rite'
    | 'cult'
    | 'day'
    | 'journal'
    | 'wonder'
    | 'computer'
    | 'session'
    | 'learning'
    | 'tell'
    | 'page'
    | 'question'
    | 'disagreement'
    | 'gallery'
    | 'copy'
    | 'mindChange'
    | 'religion'
    | 'idea'
    | 'sharedIdea'
  id: string
  at: string
  day: number
  text?: string
  names?: string[]
}

/** One real time a circle did a custom together, with the events behind it. */
export type CustomOccurrence = {
  at: string
  day: number
  names: string[]
  source: 'sharedJob' | 'rule' | 'circle' | 'computer' | 'tell' | 'rite'
  sourceId: string
  text: string
}

/** Piece 84: who copied a cult rite into a custom, and from what. */
export type RiteCopySource = {
  kind: 'rite'
  cultId: string
  riteId: string
  cultName: string
  riteWords: string
  by: string
  day: number
  sawKeptDay: number
  at: string
}

/** Piece 80: a repeated shared act at one place, by members, on separate days. */
export type Custom = {
  id: string
  circleId: string
  circleName: string
  words: string
  place: string
  placeLabel: string
  category: IdeaCategory
  kindKey: string
  members: string[]
  memberCount: number
  firstDay: number
  lastDay: number
  count: number
  days: number[]
  status: 'live' | 'dead'
  createdDay: number
  fadedDay?: number
  fadedAt?: string
  occurrences: CustomOccurrence[]
  refs: SocietyRef[]
  /** piece 83: members who left the custom, with their real reason */
  left?: { name: string; at: string; day: number; why: string; refs: SocietyRef[] }[]
  /** piece 84: a custom copied from a cult rite, with who copied it and from what */
  copiedFrom?: RiteCopySource
}

export type BeliefPosition = {
  name: string
  at: string
  day: number
  stance: 'agree' | 'disagree'
  why: string
  refs: SocietyRef[]
}

/** Piece 80: what a circle holds true, resting on its live customs. */
export type Belief = {
  id: string
  circleId: string
  at: string
  day: number
  /** Piece 87: short plain phrase, at most about 6 words. */
  words: string
  /** Piece 87: full source wording kept so nothing from the long text is lost. */
  source?: string
  customIds: string[]
  customs: string[]
  status: 'live' | 'quiet'
  support: number
  disagree: number
  memberCount: number
  positions: BeliefPosition[]
  formedDay: number
  majoritySinceDay?: number
  quietDay?: number
  refs: SocietyRef[]
}

export type RiteKeep = { at: string; day: number; names: string[]; refs: SocietyRef[] }
export type RiteMiss = { at: string; day: number; names: string[]; why: string; ruleId?: string; refs: SocietyRef[] }

/** Piece 84: one member's real part in one day of a rite. */
export type RiteMemberStatus = 'kept' | 'skipped' | 'absent'
export type RiteMemberDay = {
  name: string
  status: RiteMemberStatus
  reason: string
  at?: string
}

/** Piece 84: one line in the per-day rite log, with every member's part. */
export type RiteDayLog = {
  at: string
  day: number
  cultId: string
  cultName: string
  riteId: string
  riteWords: string
  place: string
  placeLabel: string
  hour: number
  action: string
  members: RiteMemberDay[]
  kept: string[]
  skipped: string[]
  absent: string[]
  /** true only once this rite has been kept on 2 or more real days */
  counts: boolean
  note: string
  seenBy?: string[]
  refs: SocietyRef[]
}

/** Piece 84: real rite event kept under its own cap. */
export type RiteEvent = {
  id: string
  at: string
  day: number
  kind: 'formed' | 'kept' | 'skipped' | 'absent' | 'cast-out' | 'left' | 'copied'
  cultId: string
  riteId: string
  who?: string
  text: string
  reason?: string
  refs: SocietyRef[]
}
export type RiteConflict = {
  at: string
  day: number
  ruleId: string
  ruleWords: string
  riteId: string
  member: string
  choice: 'broke-rule' | 'missed-rite'
  why: string
  refs: SocietyRef[]
}

export type Rite = {
  id: string
  customId: string
  words: string
  place: string
  placeLabel: string
  category: IdeaCategory
  status: 'live' | 'ended'
  kept: RiteKeep[]
  missed: RiteMiss[]
  conflicts: RiteConflict[]
  refs: SocietyRef[]
  /** piece 83: members who broke the rite and said so */
  breaks?: { at: string; day: number; names: string[]; why: string; refs: SocietyRef[] }[]
  /** piece 84: the one rite names a real place, hour and action from its belief */
  hour?: number
  action?: string
  beliefWords?: string
  /** piece 84: real days this rite was kept, and whether it counts as a rite yet */
  daysKept?: number[]
  counts?: boolean
  note?: string
}

/** Piece 80: a circle whose belief held majority for two more days. */
export type Cult = {
  id: string
  circleId: string
  beliefId: string
  name: string
  at: string
  day: number
  formedDay: number
  status: 'live' | 'dissolved'
  members: string[]
  left: { name: string; at: string; day: number; why: string; refs: SocietyRef[]; cause?: string; castOut?: boolean }[]
  rites: Rite[]
  lastKeptDay?: number
  checkedDay: number
  dissolvedDay?: number
  dissolvedAt?: string
  dissolveReason?: string
  /** piece 89: the religion this cult hardened from */
  religionId?: string
  founder?: string
  founderAt?: string
  startedDay?: number
  causes?: CultCause
  refs: SocietyRef[]
}

/** Piece 89: the real causes that hardened a religion into a cult. */
export type CultCause = {
  religionId?: string
  religionName?: string
  riteId?: string
  riteWords?: string
  riteDays: number[]
  keepers: string[]
  objections: { name: string; at?: string; day?: number; words?: string; why: string }[]
}

/** Piece 86: one robot's real join of a religion, with its cause and refs. */
export type ReligionJoin = {
  name: string
  at: string
  day: number
  why: string
  refs: SocietyRef[]
  cause?: string
}

/** Piece 86: a real religion, started when three or more robots hold one belief. */
export type Religion = {
  id: string
  beliefId: string
  circleId?: string
  name: string
  at: string
  startedDay: number
  founder: string
  founderAt: string
  founderDay: number
  status: 'live' | 'ended'
  followers: string[]
  joined: ReligionJoin[]
  left: { name: string; at: string; day: number; why: string; cause?: string; refs: SocietyRef[] }[]
  rites: Rite[]
  lastKeptDay?: number
  endedDay?: number
  endedAt?: string
  endReason?: string
  /** piece 89: the live cult this religion hardened into, when one formed */
  cultId?: string
  refs: SocietyRef[]
}

export type SocietyHistoryLine = {
  at: string
  day: number
  kind: 'join' | 'leave' | 'dissolve' | 'fade' | 'belief' | 'cult' | 'religion' | 'conflict' | 'rite' | 'idea'
  text: string
  who?: string
  reason?: string
  refs: SocietyRef[]
}

/** Piece 81: the real cause of a robot's question on the shared computer. */
export type ComputerCauseKind = 'journal' | 'want' | 'custom' | 'belief-disagreement' | 'rule-doubt' | 'rite' | 'wonder'
export type ComputerCause = {
  kind: ComputerCauseKind
  /** real id or time of the thing that caused the question */
  ref: string
  at: string
  day: number
  /** the real words of the cause, kept in the record */
  text: string
}

/** Piece 81: one robot's own question, with the real cause behind it. */
export type ComputerAttemptSource = 'wikipedia-summary' | 'wikipedia-search' | 'general-search'

/** Piece 82: one real fetch attempt, kept on the session even when it failed. */
export type ComputerAttempt = {
  at: string
  source: ComputerAttemptSource
  url: string
  status: number | null
  bytes: number
  ok: boolean
  reason?: string
  title?: string
}

export type ComputerQuestion = {
  id: string
  who: string
  at: string
  day: number
  /** the question in the robot's own plain words */
  words: string
  /** the short search phrase sent to the computer, 2 to 6 words */
  asked: string
  /** the words handed to the safe lookup path (the short phrase for new questions) */
  query: string
  cause: ComputerCause
  refs: SocietyRef[]
}

export type ComputerPage = {
  url: string
  title: string
  fetchedAt: string
  httpStatus?: number | null
  bytes?: number
  excerpt?: string
  lines?: string[]
  /** plain reason when the fetch or page gave nothing usable */
  missReason?: string
  /** which source gave the page that was used */
  source?: ComputerAttemptSource
}

export type ComputerSession = {
  id: string
  robot: string
  startedAt: string
  endedAt?: string
  day: number
  status: 'active' | 'done' | 'miss'
  questionId?: string
  question?: string
  /** exact short words sent to the computer */
  asked?: string
  cause?: ComputerCause
  /** piece 82: every fetch attempt with source, HTTP status and bytes */
  attempts?: ComputerAttempt[]
  /** the time this robot first waited for the machine, when it had to wait */
  waitedSince?: string
  page?: ComputerPage
  learningId?: string
  outcome?: ComputerLearningOutcome | 'miss'
  /** a circle, cult or passed rule using the machine together */
  use?: ComputerUse
  refs: SocietyRef[]
}

export type ComputerWaiting = {
  name: string
  since: string
  questionId?: string
}

export type ComputerScreen = {
  questionId: string
  who: string
  at: string
  url?: string
  title?: string
  text: string
  tone: 'question' | 'fetch' | 'learning' | 'miss' | 'tell' | 'rule' | 'circle' | 'cult'
}

export type ComputerLearningOutcome = 'answered' | 'partly' | 'unanswered'

/** Piece 81: one real thing a robot took from one real page, in its own words. */
export type ComputerLearning = {
  id: string
  robot: string
  at: string
  day: number
  sessionId: string
  questionId: string
  question: string
  /** exact short words sent to the computer */
  asked?: string
  /** source that gave the real excerpt */
  source?: ComputerAttemptSource
  /** one plain sentence in the robot's voice, quoting the real excerpt */
  words: string
  excerpt: string
  url: string
  title: string
  fetchedAt: string
  httpStatus?: number | null
  outcome: ComputerLearningOutcome
  refs: SocietyRef[]
}

/** One link in a telling chain: who told whom, when, from which page. */
export type ComputerChainLink = {
  hop: number
  from: string
  to: string
  at: string
  day: number
  pageUrl: string
  pageTitle: string
  tellId: string
}

export type ComputerTell = {
  id: string
  at: string
  day: number
  from: string
  to: string
  /** 1 is the robot who read the page; 2 is the listener passing it on once */
  hop: number
  learningId: string
  rootLearningId: string
  originRobot: string
  sessionId: string
  questionId?: string
  /** what the teller said, in its own words */
  words: string
  excerpt: string
  url: string
  title: string
  chain: ComputerChainLink[]
  refs: SocietyRef[]
}

export type ComputerDisagreementSide = {
  robot: string
  learningId: string
  words: string
  excerpt: string
  url: string
  title: string
  at: string
}

export type ComputerDisagreementHold = {
  name: string
  holds: 'a' | 'b' | 'neither' | 'both'
  why: string
  at: string
}

export type ComputerDisagreement = {
  id: string
  at: string
  day: number
  topic: string
  a: ComputerDisagreementSide
  b: ComputerDisagreementSide
  /** robots who have said which page they hold, with a reason */
  holds: ComputerDisagreementHold[]
  refs: SocietyRef[]
}

export type ComputerUse = {
  kind: 'circle' | 'cult' | 'rule'
  id: string
  words: string
  members: string[]
}

export type ComputerScreenLine = {
  at: string
  who?: string
  sessionId?: string
  url?: string
  title?: string
  text: string
}

/** Piece 81: the shared computer at the internet cafe. */
export type ComputerState = {
  /** who is sitting at it now, one robot at a time; null when nobody is */
  at: { name: string; since: string; sessionId: string; screen: string } | null
  /** robots waiting for a turn, with the time they started waiting */
  waiting: ComputerWaiting[]
  /** what is on the screen now */
  screen: ComputerScreen | null
  questions: ComputerQuestion[]
  sessions: ComputerSession[]
  learnings: ComputerLearning[]
  tells: ComputerTell[]
  disagreements: ComputerDisagreement[]
  screenHistory: ComputerScreenLine[]
  /** day each robot last had a question chosen, so it updates at most once a day */
  lastQuestionDay?: Record<string, number>
}

/** One shared yard event on the page: a meeting with its lines, or a real act. */
export type RobotEvent = {
  id: string
  at: string
  day?: number
  kind: 'meeting' | 'act' | 'work' | 'showing' | 'idea' | 'circle' | 'rule' | 'belief' | 'rite' | 'cult' | 'religion' | 'computer' | 'copy' | 'mind-change'
  who: string[]
  place: string
  placeLabel: string
  title: string
  lines?: RobotEventLine[]
}

/** One real job two robots did together, with both names on it. */
export type SharedJob = {
  id: string
  at: string
  day?: number
  place: string
  placeLabel: string
  task: string
  workers: string[]
  status: 'done'
  result: string
}

export type Letter = {
  at: string
  from: 'owner'
  text: string
  /** null until the workflow has answered */
  reply: string | null
  repliedAt?: string
  /**
   * What the one answer call read the line as: the kind, the act and the reply,
   * as JSON. It is stored with the letter so the worker never has to read the
   * line a second time.
   */
  intent?: string
}

/** The six repairs in the house. Each one is a thing in the 3D scene. */
export type RepairKey =
  | 'benchscrew'
  | 'wireends'
  | 'porchjoint'
  | 'doorhinge'
  | 'windowpane'
  | 'downpipe'

export type Repair = {
  key: RepairKey
  fixed: boolean
  /** UTC ISO of the moment it was fixed, or null */
  at: string | null
}

/** One finished thing, for the page's list. Written by the tick only. */
export type Done = {
  at: string
  text: string
  /** true when it was one of the house repairs */
  repair?: boolean
}

/** Where he stands, in the world's own coordinates. Written by the tick. */
export type Spot = { x: number; z: number }

/** Something he wants to make or change in his house or yard, in his words. */
export type Wish = {
  id: string
  at: string
  day: number
  text: string
  why: string
  /** the day he took it in hand, if he has */
  picked?: string
  done: boolean
  doneAt?: string
  doneDay?: number
  status?: 'wished' | 'approved' | 'built' | 'dropped'
  build?: string
  place?: string
  action?: string
  uses?: number
  /** plain line what now exists when a wish is resolved */
  doneLine?: string
  /** his own plain drop line and why when an old wish is let go */
  dropLine?: string
  droppedAt?: string
  droppedWhy?: string
  /** stone bench stages, when this wish builds the bench */
  bench?: { stage: number; total: number; lastAt?: string; doneAt?: string; doneLine?: string }
}

/** One want he made himself, in his own words, from a real thing that happened. */
export type Want = {
  id: string
  at: string
  day: number
  /** one thing he wants to do next, in his own words */
  text: string
  /** one plain why from what really happened */
  why: string
  /** true once the real thing was done */
  done: boolean
  doneAt?: string
  /** the real result or sight that started it */
  seen?: string
  /** when he asked Corbin for help he cannot give himself, and the one ask id */
  askedAt?: string
  askId?: string
}

/** The colours his picture may use. The page keeps them in step with the house. */
export type PaletteKey =
  | 'wall'
  | 'wood'
  | 'dark'
  | 'iron'
  | 'glow'
  | 'plant'
  | 'cloth'
  | 'sky'
  | 'sea'
  | 'paper'
  | 'snow'

/** One block of colour in his picture. Real shapes, drawn by the page. */
export type Shape = {
  k: 'rect' | 'tri' | 'circ' | 'line' | 'cloud'
  /** 0 to 1 across the picture, from the top left */
  x: number
  y: number
  /** size, 0 to 1 */
  w: number
  h: number
  color: PaletteKey
  /** degrees clockwise around the shape's middle, for a slanted mark or a beak */
  rot?: number
  /** on a line: sideways bow of the centre as a fraction of its width; the mark widens at the bottom into a paw */
  curve?: number
  /** false for the sky, the ground and other back layers that need no dark edge */
  outline?: boolean
  /** soft outline colour, when a shape needs a navy edge instead of the dark wax */
  outlineColor?: PaletteKey
  /** lighter colour along the top of a cloud, so it sits in the blue */
  topColor?: PaletteKey
  /** how many puffs sit on top of a cloud's wide base */
  puffs?: number
}

/** Where the light sits in a picture. A corner, or high, or low. Never the middle. */
export type LightPlace = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'high' | 'low'

/**
 * One picture's real choices, kept with the painting.
 *
 * The same pale sky, the one sun in the middle and a band across the bottom made
 * every picture look like the one before it. A picture is now one pick from a
 * set of real choices, and it is stored, so the next one can differ from it.
 */
export type Composition = {
  /** where the sun or the moon sits */
  light: LightPlace
  /** where the ground line runs: more sky, an even half, or more ground */
  horizon: 'low' | 'middle' | 'high'
  /** what the sky does */
  sky: 'clear' | 'band' | 'clouds'
  /** what the ground does */
  ground: 'plain' | 'hatched' | 'stones'
  /** two or three colours, in order: sky, ground, far band */
  colors: PaletteKey[]
  /** true when he signs this one, small, in a corner */
  sign: boolean
}

export type PlanShape = {
  /** what the shape is, in plain words */
  name: string
  /** where it sits in the picture */
  where: string
  color: PaletteKey
}

/** The picture Rivet plans before he draws: what it is and the shapes that make it read. */
export type DrawingPlan = {
  subject: string
  horizon: number
  shapes: PlanShape[]
}

export type Drawing = {
  title: string
  shapes: Shape[]
  composition?: Composition
  sign?: boolean
  /** true only for a sign subject: the title is written small on the board itself */
  signThing?: boolean
  /** 4 marks the picture layout with the fixed drawn library, thick outlines and 2 to 4 flat bold colours */
  drawingVersion?: number
  /** the blind name check: what the eyes guessed with no title or context */
  guess?: string
  /** true when any content word of the blind guess matches the title */
  named?: boolean
  /** the shapes that are the thing he painted, so its wax can be laid strong */
  hero?: { from: number; to: number }
  /** the plan he made before drawing: what it is and the three to five shapes */
  plan?: DrawingPlan
}

/** One post in his own feed. The file is the truth; the index lists them. */
export type Post = {
  id: string
  at: string
  day: number
  caption: string
  place: string
  drawing: Drawing
}

/** One 30-minute existence beat on his own clock. */
export type ExistenceBeatKind = 'diary' | 'painting'

export type ExistenceBeatRecord = {
  slot: string
  index: number
  kind: ExistenceBeatKind
  /** UTC moment the beat ran or was tried */
  at: string
  status: 'done' | 'failed'
  /** the journal row this diary beat wrote, when it wrote one */
  journalAt?: string
  /** the queued painting this painting beat made, when it made one */
  paintingId?: string
  subject?: string
  /** a plain reason when the beat did not run */
  reason?: string
}

export type ExistenceBeats = {
  version: 1
  lastSlot?: string
  lastIndex?: number
  beats: ExistenceBeatRecord[]
}

/** One short line for each block: what he did, and why. */
/**
 * One note he wrote at the desk: his own line, once, with the time he wrote it.
 *
 * This is the only copy. The thoughts and actions list reads this record for a
 * note, so the words and the time a person sees there are the same ones the
 * notepad shows, and there is never a second version of the same note.
 */
export type JournalLine = { at: string; day: number; block: string; text: string; source?: 'glm' | 'own' }

/** The goal he set for himself for the day. */
export type DayGoal = { day: number; text: string; at: string }

/** One mail he sent the owner. At most one a day. */
export type MailLog = { at: string; day: number; subject: string }

/** How a block of ten minutes went. `running` is the only one the page counts down. */
export type PlanOutcome = 'running' | 'done' | 'partly' | 'abandoned'

/**
 * One action inside a five minute block. He walks to the place, then does the
 * thing for that long. The page plays them in order, as one smooth motion.
 */
export type BlockAct = {
  /** when this act really started, on the block's own clock */
  startedAt?: string
  /** when it really ended. Two acts never share a time */
  endedAt?: string
  /** a place key from the manifest. Empty means: stay where he is */
  at: string
  /** what he does there, a few words, in his own voice: 'driving screws into the rail' */
  do: string
  /** how long it takes, in seconds. Small: 15 to 150 */
  secs: number
  /** the tool he picks up for this act, or '' */
  tool?: string
  /** what his body does: walk, sit, paint, write, reach, look, turn, carry, read, think */
  anim?: string
  /** what he faces while he does it */
  look?: string
}

/** One thing that must happen for the big project to be done. */
export type ProjectStep = { text: string; done: boolean; at?: string }

/**
 * The big thing he is making, carried over days. Small chores feed it.
 * The page shows it by name with its progress, like
 * "the stone bench · 3 of 9 stones set".
 */
export type Project = {
  key: string
  /** 'the stone bench' */
  name: string
  /** why he is making it, in his own words */
  line: string
  /** what the steps count, in one word or two: 'steps' */
  unit: string
  steps: ProjectStep[]
  startedDay: number
  /** when he chose it, on the real clock */
  startedAt?: string
  /** the kind of real work that moves it: statue, paintings, garden or monument */
  kind?: 'statue' | 'paintings' | 'garden' | 'monument'
  /** the statue stage when a statue project started, so progress is the real change */
  baseStage?: number
  /** one open project at a time; done and dropped stay as a plain record */
  status?: 'open' | 'done' | 'dropped'
  doneAt?: string
  /** one plain line when the last real step is done */
  doneLine?: string
  droppedAt?: string
  droppedWhy?: string
}

/** One short post, from his own head. */
export type ThoughtKind = 'thought' | 'want' | 'worry'

export type Thought = { at: string; day: number; kind: ThoughtKind; text: string }

/** What he last did at a place, so a tap on it can say something real. */
export type PlaceLog = { lastAt: string; lastText: string; count: number }

export type PlantKind = 'tree' | 'bush' | 'herb' | 'flower'

/** Something he planted with his own hands. `grown` is 0 to 1. */
export type Plant = { id: string; at: string; kind: PlantKind; spot: Spot; grown: number }

/** Something he raised out of nothing. `done` is 0 to 1. */
export type Build = { id: string; at: string; kind: string; spot: Spot; rot: number; done: number }

/** Land he lifted out of the sea. */
export type Raised = { id: string; at: string; spot: Spot; r: number; h: number }

/**
 * His world, which he is master of: the sky, the light, the ground, what grows
 * on it and what stands on it. The page draws all of it from this.
 */
export type WorldPowers = {
  weather: Weather
  /** 0 is deep night, 1 is noon. The light he chose. */
  light: number
  raised: Raised[]
  plants: Plant[]
  builds: Build[]
  /** the last power he used, in words, for the tap card */
  last: string
  /** the statue in the sand: its step, its shape and whether it is finished */
  stat?: {
    subject: string
    reason: string
    stage: number
    of: number
    words: string
    height: number
    pieces: number
    head: boolean
    arms: boolean
    finished: boolean
    doneAt: string | null
  } | null
  /** the rows of the garden bed: one plant each, and how far it has grown */
  garden?: {
    name: string
    seed: string
    growth: number
    waterings: number
    lastWateredAt: string | null
    picked: number
    at?: string
  }[]
  /** the seed pots: each plant, its water and whether it is ripe */
  pots?: { name: string; seed: string; stage: string; growth: number; wet: number; ripe: boolean; dead: boolean; picked: number }[]
  /** when this record was last written from what really happened */
  at?: string
  /** the real clutter in the yard: sticks, stones, weeds and the swept path */
  tidy?: TidyRecord
  /** the sandbox work: holes, mounds, bucket and wheelbarrow, each with its day */
  sandbox?: SandboxWork
  /** the small keepsakes he made at the places he visits */
  keepsakes?: KeepsakeState
}

/** One part that was dropped today, kept as a short record for the night reflection. */
export type DroppedPart = {
  at: string
  what: string
  why: string
  note?: string
  droppedAt?: string
  status?: 'dropped' | 'missed'
  startHour?: number
  endHour?: number
}

/** One fixed part of the saved daily rhythm: wake to night wind-down. */
export type RhythmKey = 'wake' | 'morning' | 'midday' | 'afternoon' | 'evening' | 'night'

export type RhythmPart = {
  key: RhythmKey
  /** the label shown in the day plan */
  at: string
  startHour: number
  endHour: number
  /** the part goal in his own words */
  what: string
  /** why this part is in the day */
  why: string
  /** the short closed list of acts that fit this part */
  acts: string[]
}

export type RhythmLogEntry = {
  day: string
  key: string
  at: string
  status: 'done' | 'partly' | 'nothing'
  /** one short honest line: done, partly or nothing kept */
  line: string
  actsDone: number
  closedBy: 'time' | 'goal' | 'blocked'
  atHour: number
}

/** The saved daily rhythm: the same shape every day, adjusted only by what the day taught him. */
export type DayRhythm = {
  version: 1
  day: string
  madeAt: string
  parts: RhythmPart[]
  adjustments: { day: string; key: string; reason: string }[]
  log: RhythmLogEntry[]
}

/** One loose part of the day's plan: a time, what, and one plain reason. */
export type DayPart = {
  /** a time of day or clock time, in his own words: "late morning", "afternoon", "19:00" */
  at: string
  /** what he means to do in that part, a few plain words */
  what: string
  /** why this part is in the day, one plain sentence */
  why: string
  /** start of this part's local-day window, in hours (0-24) */
  startHour?: number
  /** end of this part's local-day window, in hours (0-24) */
  endHour?: number
  /** planned at breakfast, then changed, dropped, missed or added as the day went on */
  status?: 'planned' | 'changed' | 'paused' | 'dropped' | 'missed' | 'added' | 'done'
  /** why it was changed or dropped, in plain words */
  note?: string
  revisedAt?: string
  /** when the pause began and when it lifts, so the part comes back */
  pausedAt?: string
  pausedUntil?: string
  /** saved rhythm part key and its closed act list, when this part comes from the rhythm */
  key?: RhythmKey
  acts?: string[]
  /** how a closed rhythm part went: done, partly or nothing kept */
  outcome?: 'done' | 'partly' | 'nothing'
  resultLine?: string
  closedAt?: string
  closedBy?: 'time' | 'goal' | 'blocked'
  actsDone?: number
  blockedActs?: string[]
  goalReachedAt?: string
}

/** How the day ended, in plain words: no invented cheer. */
export type DayMoodBand = 'low' | 'calm' | 'steady' | 'good'

/** What he wrote at night about the real day, fed into the next morning's plan. */
export type DayReflection = {
  day: string
  text: string
  at: string
  source: 'model' | 'own'
  /** one to three short plain lines: what he did, what he did not finish, one thing he noticed and how he felt */
  lines?: string[]
  /** his real mood when the day closed, carried into the next morning */
  mood?: number
  moodBand?: DayMoodBand
  /** his real feelings when the day closed */
  feelings?: Record<Feeling, number>
  /** the unfinished line and the noticed/felt line, kept plain */
  leftOpen?: string
  noticed?: string
  felt?: string
}

/** Yesterday's close and what it left open, read by the first plan and first decision of the new day. */
export type DayCarry = {
  day: string
  closedDay: string
  quote: string
  closeLines: string[]
  leftOpen: string
  projectStep?: string
  want?: string
  mood?: number
  moodBand?: DayMoodBand
  because: string
  used?: boolean
  usedAt?: string
  at: string
}

/** A block of time: a goal, a few small steps, and the move he starts with.
 * The moves are still the real actions. This is the plan above them.
 * The same `plan` also holds the loose plan for the day: `day` and `parts`.
 */
export type Plan = {
  /** what the ten minutes are for, in a few words */
  goal: string
  /** two or three small steps, in order */
  steps: string[]
  /** the step he is on */
  step: number
  /** the move he plans to use, by key */
  move: string
  /** UTC ISO. Timestamps are always UTC; only the reading of them is local */
  startedAt: string
  endsAt: string
  outcome: PlanOutcome
  /** what he means to do after this block, in his own few words. Empty when he did not say */
  after?: string
  /** the review line, or why the plan changed */
  note: string
  /** the ordered actions of the block. The page walks him through them. */
  acts?: BlockAct[]
  /** yesterday's close and what it left open, carried into today's plan */
  carry?: DayCarry | null
  /** the real task this block is part of, which may run over several blocks */
  task?: { title: string; minutes: number; step: number; of: number }
  /** true when this block was cut short and asked for again from the page */
  reset?: boolean
  /** how many real decisions went into this block */
  decided?: number
  /** true when the loop stopped before the five minutes were filled */
  partial?: boolean
  /** the local day this loose plan belongs to, YYYY-MM-DD */
  day?: string
  /** three to five visible loose parts for the day, each with a time and a plain why; never more than five */
  parts?: DayPart[]
  /** which part of the day this block is choosing from, or null when the time is open */
  part?: number | null
  /** true when there is no plan part in front of him now: the time is open */
  openTime?: boolean
  /** a short record of parts dropped today, kept for the night reflection */
  droppedParts?: DroppedPart[]
  /** why the current part was changed, dropped or added */
  partNote?: string
  /** who wrote the day's loose plan: the morning model call or his own fallback */
  daySource?: 'model' | 'own'
  dayMadeAt?: string
  /** last night's reflection, when it fed this day's plan */
  fromReflection?: string
  /** when that reflection was written */
  fromReflectionAt?: string
  /** every plan make or remake today, with the window it landed in */
  planWrites?: { at: string; window: string }[]
  /** a side intention for this block, kept apart from the open part's goal */
  sideIntention?: string
  /** set when a pressing need changed the plan for this block */
  replan?: { at: string; need: string; why: string; block?: string } | null
  /** needs already replanned while they stay past the high mark; cleared when one falls below */
  needsHandled?: string[]
  /** the saved daily rhythm that runs the day: wake, morning, midday, afternoon, evening and night wind-down */
  rhythm?: DayRhythm
}

export type Review = { at: string; outcome: PlanOutcome; text: string }

/** One line on his board. `read` is set when Corbin taps it. */
export type BoardLine = { at: string; text: string; read?: boolean }

/** The park notice board line Corbin writes himself. Only a person's signal sets it. */
export type ParkBoardLine = { at: string; text: string; by: 'corbin' }

/**
 * One thought he had, in his own words, with the time it happened.
 *
 * `from` is `person` only when the words are Corbin's, kept exactly as he wrote
 * them, so a line of his can sit in the same thread without changing voice.
 */
export type ThoughtLine = {
  at: string
  text: string
  from?: 'him' | 'person'
  /** plain real-life topic, when it came from a question, a read or a message */
  topic?: string
  /** where the thought came from: his own thought, a question, or a cafe read */
  source?: 'thought' | 'wonder' | 'lookup'
}

export type TopicRecord = {
  name: string
  /** the newest thought in this topic */
  lastAt: string
  /** one short line in his own words about why it keeps coming back */
  reflection?: string
  reflectionAt?: string
  /** how many thoughts the topic held when he reflected */
  reflectedCount?: number
}

/** A real question about the world he is carrying to the cafe computer. */
export type QuestionCarry = {
  at: string
  question: string
  query: string
  topic: string
  fromWonder?: { id?: string; at?: string; what?: string }
  fromTopic?: string
}

/** One thing he wants, or one thing Corbin asked of him. */
export type Ask = {
  id: string
  at: string
  text: string
  /** what kind of thing it is: a thing, a change to the world, or a permission */
  kind: string
  /** true when he says he needs it badly */
  dire?: boolean
  /** open, yes or no, answered, expired, done or closed */
  answer?: string
  /** Corbin's own words, when he says more than yes or no */
  note?: string
  /** the open question he put to the person about it, in his own words */
  question?: string
  /** who asked: him, or the person */
  from?: string
  /** when he did what the person asked, in UTC */
  doneAt?: string
  /** what he really did about it, in the world's words */
  did?: string
  /** his own line about it, when he did it or when he could not */
  said?: string
  /**
   * The line he already said back when he took this one, in his own words.
   *
   * A question is answered once. The line is answered the moment it is taken so
   * the person sees it at once; the act that obeys it then finds the answer here
   * and says nothing more, so the same sentence never lands in the chat twice.
   */
  replied?: string
  /**
   * When he took this line and started the act it asks for, in UTC.
   *
   * A line is taken once: the mark is what stops the same line starting a second
   * act, and what lets a line that arrives during an act wait for the next one
   * instead of being dropped.
   */
  takenAt?: string
  /**
   * What the one answer call read this line as, as JSON: the kind (command,
   * question, talk or mixed), the act and the reply. When it is here the worker
   * acts on it at once and makes no second call to read the line again.
   */
  intent?: string
}

/** One thing he has tried, and how it really felt when it was done. */
export type Try = {
  at: string
  /** the action: lap, walk, look, sit, paint... */
  action: string
  /** what it was, in a few words */
  what: string
  /** the place key he did it at */
  place: string
  /** his own five feelings after it, 0 to 100, from his file and not invented */
  felt: Record<Feeling, number>
  /** his own line about it, when he said one */
  said?: string
}

/**
 * One line of the chat: how Corbin talks to him, and where his own question to
 * Corbin goes. His line stays `open` until Corbin answers it in his own words.
 */
export type ChatLine = {
  at: string
  /** set when this person line is Corbin's answer to a world request, not a question */
  requestId?: string
  /** the signal row this line came from, so a rerun never answers it twice */
  signalId?: number
  from: 'person' | 'him'
  text: string
  /** his own question: true while it waits for an answer */
  open?: boolean
  /** Corbin's answer, in his own words */
  answer?: string
  answeredAt?: string
  /** true when an old chat question stopped waiting with no answer */
  expired?: boolean
  /** when that old chat question stopped waiting */
  expiredAt?: string
}

/** One person chat line waiting for Rivet to read it and reply. */
export type PendingChat = {
  signalId: number
  at: string
  text: string
}

/** His one open question, and the answer when it comes. */
export type AskLine = { at: string; text: string; answer?: string; answeredAt?: string }

/** Piece 83: one stored picture in the yard gallery, with its maker, day, hour, shapes and caption. */
export type GalleryEntry = {
  id: string
  paintingId: string
  by: string
  byId?: string
  at: string
  day: number
  hour: number
  title: string
  subject: string
  caption: string
  /** the stored drawing itself; the page draws these stored shapes and colours, never a new picture */
  drawing: Drawing
  shapeCount: number
  shapeKinds: string[]
  colors: PaletteKey[]
  copyOf?: string
  copyId?: string
}

/** Piece 83: a real gallery look by one robot. */
export type GalleryLook = {
  id: string
  at: string
  day: number
  by: string
  paintingId: string
  caption: string
  subject: string
}

/** Piece 83: how many shapes and colours differ between an original and a copy. */
export type CopyDifference = {
  shapesDiffer: number
  colorsDiffer: number
  originalShapes: number
  copyShapes: number
  originalColors: number
  copyColors: number
}

export type CopySource = {
  kind: 'showing' | 'gallery'
  id: string
  at: string
  day: number
  text: string
}

/** Piece 83: one robot's own version of another robot's seen painting. */
export type PaintingCopy = {
  id: string
  at: string
  day: number
  hour: number
  by: string
  byId?: string
  /** the new made painting id and the original it copied */
  paintingId: string
  originalPaintingId: string
  originalBy: string
  originalTitle: string
  originalSubject: string
  originalCaption: string
  source: CopySource
  title: string
  subject: string
  caption: string
  drawing: Drawing
  difference: CopyDifference
  /** one plain sentence in the copier's own words, quoting the original */
  takeLine: string
  /** true when the first attempt was identical and the robot repainted it */
  repainted: boolean
  repaintedNote?: string
  refs: SocietyRef[]
}

/** Piece 83: one telling of a copy take-line, under the piece 81 two-hop rule. */
export type CopyChainLink = {
  hop: number
  from: string
  to: string
  at: string
  day: number
  copyId: string
}

export type CopyTell = {
  id: string
  at: string
  day: number
  copyId: string
  rootCopyId: string
  originRobot: string
  from: string
  to: string
  hop: 1 | 2
  words: string
  chain: CopyChainLink[]
  refs: SocietyRef[]
}

export type MindChangeKind =
  | 'belief-flip'
  | 'belief-join'
  | 'idea-drop'
  | 'idea-agree'
  | 'idea-disagree'
  | 'custom-left'
  | 'disagreement-switch'
  | 'cult-rite-break'
  | 'cult-leave'
  | 'religion-leave'

export type MindChangeCauseKind =
  | 'disagreement'
  | 'telling'
  | 'rule-passed'
  | 'rule-broken'
  | 'rule-vote'
  | 'showing'
  | 'copy'
  | 'page-read'

export type MindChangeCause = {
  kind: MindChangeCauseKind
  refId: string
  at: string
  day: number
  text: string
  names?: string[]
}

/** Piece 83: one real mind change, with before, after, reason, day and real cause. */
export type MindChange = {
  id: string
  at: string
  day: number
  hour: number
  who: string
  kind: MindChangeKind
  targetId: string
  targetWords: string
  before: string
  after: string
  why: string
  cause: MindChangeCause
  refs: SocietyRef[]
}

export type CreatureState = {
  /** save schema version: 1 is the old file, 2 adds showings/ideas/circles, 3 adds rules/votes, 4 adds customs/beliefs/cults, 8 adds real rites and their day log, 9 adds live health fields, 10 adds religions, 11 adds short belief phrases with full source, 12 adds idea positions, shared ideas and today feed, 13 adds real cult hardening and real rule consequences, 14 adds reasoned idea objections, answers and argument feed lines */
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15
  name: string
  born: string
  day: number
  mood: number
  energy: number
  needs: Record<Need, number>
  wearing: GarmentKey
  /** short phrase, shown on the page and read out to the model */
  activity: string
  /** which place on the island he stands at */
  place: string
  /** the same place as world coordinates, so the page puts him exactly there */
  spot: Spot
  /** true when that place is inside a room he can walk into */
  indoors: boolean
  /** the open room he is in, from `shared/rooms.ts`: the easel, the desk or the kitchen */
  room?: string | null
  /** where he is sitting now, and the bench or chair he is sitting on */
  sitting?: { chair: string; place: string; at: string; pondering?: boolean } | null
  /** the house: which of the six repairs are done */
  house: { repairs: Repair[] }
  /** the last few things he finished, newest last */
  finished: Done[]
  facing: number
  /** the hour of his day, 0-23, in his own time zone */
  hour: number
  /** his local date, YYYY-MM-DD, so the day turns over at his midnight */
  localDate: string
  /** the action he took on the last tick, which rests for a while after */
  lastAction: string
  /** what the world answered, in words. Also what he remembers. */
  lastResult: string
  /** what he last said. Empty when he has not spoken since waking. */
  thought: string
  thoughtAt: string | null
  /** when the activity in the strip really happened. The page shows its age */
  activityAt?: string | null
  /** true when the last model call did not answer. The page shows this, not a made-up line. */
  resting: boolean
  sleeping: boolean
  lastTick: string
  ticks: number
  /** piece 85: real hours per world day, kept from the live workflow clock */
  dayHours?: number
  /** piece 85: real UTC timestamps of recent ticks, newest last, for the health row */
  tickTimes?: string[]
  /** piece 85: build marker and the first tick after that build deployed */
  liveBuild?: string
  lastDeployAt?: string
  /** what he last wore, so a change can be noticed */
  wornSince?: string
  plan: Plan | null
  lastReview: Review | null
  memory: MemoryEntry[]
  letters: Letter[]
  /** what he wants to make or change, in his own words */
  wishes?: Wish[]
  /** wants he made himself, in his own words, newest first, at most eight */
  wants?: Want[]
  /** the goal he set for himself today */
  dayGoal?: DayGoal | null
  /** one short line for each block */
  journal?: JournalLine[]
  /** piece 52b: lines left by any robot at the journaling place on the new street */
  journaling?: { at: string; who: string; text: string }[]
  /** the 30-minute reflection beats: one diary excerpt or one real painting each slot */
  existenceBeats?: ExistenceBeats
  /** the name he gave himself, if he did */
  nickname?: string
  /** the mail he has sent, so there is at most one a day */
  mail?: MailLog[]
  /** what he pins to the board, newest last. He knows when Corbin reads it */
  board?: BoardLine[]
  /** the newest line Corbin pinned on the park notice board, separate from his own notices */
  parkboard?: ParkBoardLine | null
  /** what he looked up at the internet cafe: the real address and the few lines he took */
  lookups?: LookupRecord[]
  /** the picture the internet cafe gave him to paint. The cafe stores the image address, not the image bytes. */
  cafePicture?: {
    at: string
    subject: string
    title: string
    lines: string[]
    painted?: boolean
    imageFetched: false
    /** the public page the cafe read */
    pageUrl?: string
    /** the Wikipedia title of that page */
    wikiTitle?: string
    /** a real photograph from that page, shown on the cafe visit and beside the painting */
    imageUrl?: string
  }
  /** acts that returned an "already tried" refusal for a place and open part */
  blockedActs?: { action: string; place: string; part: string; at: string; why: string }[]
  /** what he asks Corbin for, and what Corbin asked of him */
  requests?: Ask[]
  /** what Corbin did, in one line each, for the next block to read */
  heard?: string[]
  /** the last row of the signals table this run has read */
  signalsSeenId?: number
  /** when he last emailed about a dire need, so there is one a day at most */
  lastDireMail?: string
  /** ids of owner mail already read */
  mailSeen?: string[]
  /** the five feelings. Older files do not have them; the page falls back to mood and energy */
  feelings?: Record<Feeling, number>
  /** the short reflection written at night from the real day, fed into the next plan */
  dayReflection?: DayReflection | null
  /** the last five day closes, newest last, in the same shape as dayReflection */
  dayCloses?: DayReflection[]
  /** alias mirror of dayCloses so every reader finds the same list */
  dayReflections?: DayReflection[]
  /** today's carry from yesterday's close */
  dayCarry?: DayCarry | null
  /** true notices of his own made things, seen at their real place on a real day */
  ownNotices?: OwnThingNotice[]
  /** the wonders of his own, each naming one real thing, with its open/tried/let-go end */
  wonders?: {
    id?: string
    at: string
    what: string
    text?: string
    /** a real question about the world, when the wondering is one */
    question?: string
    /** the real thing from his last day that started the question */
    fromDay?: string
    topic?: string
    place?: string
    status?: 'open' | 'tried' | 'letgo'
    triedAt?: string
    triedAction?: string
    found?: string
    thought?: string
    closedAt?: string
    closedWhy?: string
  }[]
  /** the times he stood and thought, and what about */
  ponders?: { at: string; what: string }[]
  /** 0 to 1: how close he is to losing his temper. A bad day has this high */
  frustration?: number
  /** the big thing he is making, over days */
  project?: Project | null
  /** earlier done or dropped projects, kept in his own words */
  projects?: Project[]
  /** his own short posts, newest last, kept to twelve */
  thoughts?: Thought[]
  /** every thought he had, in his own words, with the time. The next block reads it back */
  thoughtLog?: ThoughtLine[]
  /** the real-life topics he keeps, with the short reflection on each */
  topics?: TopicRecord[]
  /** the topic at the top of his list when he last reflected */
  topTopic?: string
  /** a real question he is walking to the internet cafe to look up */
  questionCarry?: QuestionCarry | null
  /** what he last did at each place, for the tap card */
  places?: Record<string, PlaceLog>
  /** the sky, the light, the ground and what stands on it */
  world?: WorldPowers
  /** the id of the post on his wall, the last picture he hung up */
  picture?: string
  /** a drawing on the easel waiting for the vision judge; never in made until it passes */
  paintPending?: PendingPainting | null
  /** drawings kept while the vision judge is unreachable, oldest first */
  /** the little bag: three real things he found or made, shown as one row in what he made */
  bag?: { items: { id: string; name: string; kind: 'found' | 'made'; at: string }[]; at?: string }
  paintQueue?: PaintQueueItem[]
  /** small list of painting ids in made that still need a judge verdict */
  paintPendingJudge?: string[]
  /** every try the judge has seen, pass or fail, newest last */
  paintTries?: PaintTry[]
  /** subjects stopped for the rest of the day after three missed blind names */
  paintStops?: PaintStop[]
  /** the eyes did not answer: the picture waits and no new paint try runs before this time */
  paintWaitUntil?: string | null
  /** the visible real steps of the last few decisions, for the page and the feed */
  events?: CognitiveEvent[]
  /** scheduler and worker bookkeeping; kept for pacing reads and debugging, never shown in the feed */
  internalEvents?: CognitiveEvent[]
  /** one record per decision, newest last, kept short */
  decisions?: DecisionRecord[]
  /** the thing he is in the middle of, which he may drop */
  intention?: Intention | null
  /** plain outcomes of intentions dropped or finished today, so none returns that day */
  intentionOutcomes?: { at: string; day: number; title: string; change: string; because: string }[]
  /** what the world did when he last acted */
  last?: ActionResult | null
  /** his current interests, in his own words, newest first; empty until real likes form them */
  interests?: Interest[]
  /** his live insights, newest first; empty until three real events support one */
  insights?: Insight[]
  /** his dreams, newest first, including done ones with the date they were done */
  dreams?: Dream[]
  /** his aspirations, newest first; old changed ones stay in the list with why */
  aspirations?: Aspiration[]
  /** every dated answer he wrote to what his existence means, newest first */
  answers?: ExistAnswer[]
  /** his most recent answer sentences, newest first, cap 60 */
  recentSay?: { at: string; sentence: string }[]
  /** things he has looked at and found, newest last */
  discoveries?: { at: string; text: string; place: string }[]
  /** what he has tried and how it felt, from what he really did */
  tries?: Try[]
  /** the things he has changed in his yard, newest last */
  /** the chat with the person: his questions and Corbin's words, in order */
  chat?: ChatLine[]
  /** the bulletin board notice Corbin left for the yard, newest last */
  bulletin?: { text: string; at: string; by: string }[]
  /** person chat lines that still need a reply from Rivet */
  pendingChat?: PendingChat[]
  /** his one open question to the person, if he has one */
  ask?: AskLine | null
  /** every real ask he put to Corbin, in his own words, oldest first */
  hisAsks?: HisAsk[]
  /** the things he wants in his world, in his own words, waiting for Corbin */
  hisRequests?: HisRequest[]
  /** his sandbox work, kept in his own file: holes, mounds, bucket and wheelbarrow */
  sandbox?: SandboxWork
  /**
   * The last line he said out loud, so the next one is never the same words.
   * It is his own sentence, kept exactly as it was written.
   */
  lastLine?: string
  /** the worker that is running him now, so two cannot decide at once */
  worker?: { run: string; at: string } | null
  /** the last model exchange, so the page can show the real request */
  lastCall?: LastCall | null
  /** the last four exchanges, newest last, with keys taken out */
  calls?: LastCall[]
  /** Cog, the brass neighbour in the yard: his own place, memory shelves and lines */
  neighbour?: Neighbour
  /** All four neighbours beside Rivet: Cog, Pip, Moss and Ruby, each with own shelves */
  neighbours?: Neighbour[]
  /** Shared jobs done by two robots together, with both names on each job */
  sharedJobs?: SharedJob[]
  /** the shared yard event feed, newest last: meetings, real robot acts, showings, ideas and circles */
  robotEvents?: RobotEvent[]
  /** piece 78: real show-and-tell visits, one per robot per day at most */
  showings?: Showing[]
  /** piece 78: live ideas held by robots, with credited holders and real objections */
  ideas?: Idea[]
  /** piece 78: named circles around shared ideas, with their real custom */
  circles?: Circle[]
  /** piece 88: live shared ideas formed by three or more holders of one idea */
  sharedIdeas?: SharedIdea[]
  /** piece 79: the yard's proposed, passed, failed, repealed and lapsed rules */
  rules?: Rule[]
  /** piece 80: repeated customs, beliefs, cults and their history */
  customs?: Custom[]
  beliefs?: Belief[]
  cults?: Cult[]
  /** piece 86: religions founded by three or more holders of one belief */
  religions?: Religion[]
  societyHistory?: SocietyHistoryLine[]
  /** piece 84: one line per real rite day, newest first, with every member's part */
  riteLog?: RiteDayLog[]
  /** piece 84: real rite events, capped separately */
  riteEvents?: RiteEvent[]
  /** piece 81: the shared computer at the internet cafe, its questions, learnings, tellings and disagreements */
  computer?: ComputerState
  /** piece 83: the kept pictures, copies, gallery looks, copy tellings and mind changes */
  gallery?: GalleryEntry[]
  galleryLooks?: GalleryLook[]
  copies?: PaintingCopy[]
  copyTells?: CopyTell[]
  mindChanges?: MindChange[]
  /** piece 91: cheap per-world-day counters per robot; model calls start with p91 */
  dayUse?: DayUse[]
  /** piece 91: cheap per-world-day talks between pairs */
  talkUse?: TalkUse[]
}

export type DayUse = {
  day: number
  robot: string
  turns: number
  talks: number
  objections: number
  answers: number
  labors: number
  modelCalls: number
  promptBytes: number
  tokensIn: number
  tokensOut: number
}

export type TalkUse = {
  day: number
  pair: string
  talks: number
  lines: number
}

export type Decision = {
  consider: string
  action: string
  dress?: GarmentKey
  because: string
  say: string
  /** how the last block went, in his words */
  review?: string
  outcome?: PlanOutcome | 'keep'
  /** the next block, or a changed one */
  goal?: string
  steps?: string[]
  /** what he means to do after this block */
  after?: string
  /** a new wish, or two, in his own words */
  wishes?: { text: string; why: string }[]
  /** the wish he is picking up */
  wish?: string
  /** the wish he finished this tick */
  wishDone?: string
  /** a goal of his own for the day, when the day has none yet */
  dayGoal?: string
  /** one line for the owner. Only sent when the day had something real in it */
  mail?: string
  /** where he walks to, when he takes the visiting move */
  room?: string
  /** a name he gives himself, once */
  nickname?: string
  /** the caption for a post, when he makes one */
  post?: string
  /** the ordered actions for the next five minutes */
  acts?: BlockAct[]
  /** the big project, when he starts one or moves it on */
  project?: { name: string; line: string; unit: string; steps: string[] }
  /** the step of the project this block is working on, from one */
  step?: number
  /** names of the project steps he finished this block */
  finished?: string[]
  /** a short post for his own feed: a thought, a want, a worry */
  thought?: { kind: ThoughtKind; text: string }
  /** a change to his world: weather, light, land, plants, builds */
  world?: {
    weather?: Weather
    light?: number
    raise?: { x: number; z: number; r: number; h: number }
    plant?: { kind: PlantKind; x: number; z: number }
    build?: { kind: string; x: number; z: number }
    /** the move that tends what is already there: it grows */
    tend?: boolean
  }
  /** true when the five minutes are only small chores, no project work */
  filler?: boolean
}

/* ---------------------------------------------------------------- the loop */

/** What the world did when he acted. Written by the loop, never invented. */
export type ActionResult = {
  success: boolean
  action: string
  /** what actually happened, in plain words */
  message: string
  /** the fields that really changed, and to what */
  changes: Record<string, string | number | boolean>
  /** things he can now see because of it */
  observations: string[]
  timestamp: string
  /** how many seconds of the block this act takes */
  secs: number
}

export type EventKind =
  | 'worker'
  | 'observe'
  | 'recall'
  | 'decide'
  | 'validate'
  | 'act'
  | 'result'
  | 'memory'
  | 'intention'
  | 'model'
  | 'error'

/** One real step of one decision. Timestamps are UTC; only the reading is local. */
export type CognitiveEvent = {
  at: string
  kind: EventKind
  text: string
  model?: string
  ms?: number
  tokens?: number
  /** true for scheduler or worker bookkeeping that never shows in the visible feed */
  internal?: boolean
}

/** A real thing he made: a page, a painting, a built wish or a board pin. */
export type OwnThingKind = 'painting' | 'page' | 'built' | 'pin'

/** One true notice of his own work, naming the thing, its real day and a real feeling. */
export type OwnThingNotice = {
  at: string
  /** local date the notice happened, YYYY-MM-DD */
  day: string
  kind: OwnThingKind
  itemId: string
  itemName: string
  place: string
  madeDay: number | null
  madeDate: string
  line: string
  feltThen?: string
  feelsNow: string
  /** the real act that followed this notice, when one did */
  followedBy?: { action: string; at: string; because: string }
}

/** One decision he made, what he chose, and whether the world took it. */
export type DecisionRecord = {
  at: string
  /** when the act really started, and when it ended on the block clock */
  startedAt?: string
  endedAt?: string
  consider: string
  notice: string
  interest: string
  action: string
  params: Record<string, string>
  because: string
  /** what he said about what he was doing */
  say: string
  /** true when his own narration named an old place or carried thing and was repaired */
  sayRepaired?: boolean
  /** the narration words as the model gave them, before repair */
  sayFrom?: string
  /** what was in his head, which is never the same sentence */
  think: string
  /** what he wants to look into after this */
  next: string
  ok: boolean
  /** the world's answer, in one line */
  result: string
  /** what the world really changed, as the action reported it */
  changes?: Record<string, string | number | boolean>
  /** the want, dream, project or aspiration that was the reason, in his own words */
  reasonKind?: 'want' | 'dream' | 'project' | 'aspiration' | 'own-thing'
  reasonWords?: string
  /** the interest that pulled this act, and how (walk, look, wonder, paint) */
  pulledInterest?: string
  pull?: string
  /** the first thing the world showed him because of it, when it showed one */
  learned?: string
  /** the carried intention he holds after this act */
  intention?: string
  /** the loose plan part that was in front of him for this pick */
  planPart?: string
  /** how this pick used the plan: followed, broke, revised, dropped, added or replanned */
  planChoice?: 'follow' | 'break' | 'revise' | 'drop' | 'add' | 'replan'
  /** why he broke, revised, dropped, added or replanned, in plain words */
  planWhy?: string
  /** the real memories the current mood brought back for this pick */
  memories?: { kind: 'memory' | 'wonder' | 'painting'; text: string; why: string; feeling?: Feeling; source?: string }[]
  secs: number
  model: string | null
}

/** The thing he is in the middle of, which can run over several blocks. */
export type Intention = {
  title: string
  step: number
  of: number
  at: string
  /** what would finish it, in plain words from his own choice */
  doneWhen?: string
  /** the real action that continues it */
  action?: string
  /** the place where it continues or finishes */
  place?: string
  /** the thing to look at or look up, when one is named */
  target?: string
  /** when he last acted on it */
  lastAt?: string
}

/** The last model exchange, so the page can show the real request. */
export type LastCall = {
  at: string
  model: string | null
  ms: number
  tokens: number
  request: string
  response: string
}
