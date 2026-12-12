import type { RepairKey } from './types'

/**
 * The house, and the six things in it that are not right yet.
 * Both the mind and the page read this list, so a repair means the same thing
 * in the state file, in the prompt and in the 3D scene.
 */

export type RepairDef = {
  key: RepairKey
  /** the thing that is wrong, in plain words */
  name: string
  /** the place key he stands at to work on it */
  place: string
  /** the move that fixes it */
  act: string
  /** what he is doing while he is at it */
  activity: string
  /** the line for memory and the finished list, once it is done */
  done: string
  /** one line for the model: what is wrong and what is at hand */
  line: string
}

export const REPAIRS: RepairDef[] = [
  {
    key: 'benchscrew',
    name: 'the loose screw in the workbench',
    place: 'workshop',
    act: 'fix_screw',
    activity: 'tightening the screw in the workbench',
    done: 'tightened the screw in the workbench. It stands level now',
    line: 'the workbench rocks on one loose screw. A screwdriver and a spare screw sit in the drawer.',
  },
  {
    key: 'wireends',
    name: 'the wire ends at the kitchen wall',
    place: 'kitchen',
    act: 'check_wires',
    activity: 'working on the wire ends at the kitchen wall',
    done: 'sleeved the bare wire ends at the kitchen wall',
    line: 'two wire ends stick out of the kitchen wall, bare. The power is off. A sleeve and tape are on the shelf.',
  },
  {
    key: 'porchjoint',
    name: 'the porch rail joint',
    place: 'porch',
    act: 'fasten_joint',
    activity: 'fastening the joint on the porch rail',
    done: 'fastened the porch rail joint. The post stands straight',
    line: 'the porch rail post leans away from its joint. A bolt and a brace are under the deck.',
  },
  {
    key: 'doorhinge',
    name: 'the front door hinge',
    place: 'porch',
    act: 'oil_hinge',
    activity: 'working on the front door hinge',
    done: 'set the front door straight on its hinge',
    line: 'the front door hangs low on one hinge and will not close. Oil and a pin are on the porch step.',
  },
  {
    key: 'windowpane',
    name: 'the cracked kitchen window',
    place: 'kitchen',
    act: 'patch_pane',
    activity: 'patching the kitchen window',
    done: 'patched the cracked kitchen window',
    line: 'a crack runs across the kitchen window. A strip of glass and putty are on the sill.',
  },
  {
    key: 'downpipe',
    name: 'the broken downpipe on the east wall',
    place: 'eastside',
    act: 'join_pipe',
    activity: 'joining the downpipe on the east wall',
    done: 'joined the broken downpipe on the east wall',
    line: 'the downpipe on the east wall is in two pieces and the rain runs down the wall. A collar and two screws are on the ground.',
  },
]

export const repairOf = (key: string): RepairDef | undefined => REPAIRS.find((r) => r.key === key)
