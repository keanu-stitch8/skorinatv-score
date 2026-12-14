import { positionLabel } from '../lib/positions.js';

const sides = ['home', 'away'];
const slots = (count) => Array.from({ length: count }, (_, i) => i + 1);
/** Fixed so the columns never change between matches. 15 is the largest bench FIFA allows. */
const starterSlots = slots(11);
const substituteSlots = slots(15);

/** Columns of one side in GT order, each with how to read it. Names follow the other vMix rows. */
function sideColumns(side) {
  const player = (prefix, group, slot) => [
    [`${side}-${prefix}${slot}-number.Text`, ({ team }) => team?.[group][slot - 1]?.number],
    [`${side}-${prefix}${slot}-name.Text`, ({ team }) => team?.[group][slot - 1]?.name],
    [`${side}-${prefix}${slot}-position.Text`, ({ team }) => team?.[group][slot - 1] && positionLabel(team[group][slot - 1].position)],
  ];
  return [
    [`${side}-name.Text`, ({ match }) => match?.[`${side}Name`]],
    [`${side}-logo.Source`, ({ match, origin }) => {
      const url = match?.[`${side}LogoUrl`];
      return url && new URL(url, origin).href;
    }],
    [`${side}-coach.Text`, ({ team }) => team?.coach],
    ...starterSlots.flatMap((slot) => player('', 'starters', slot)),
    ...substituteSlots.flatMap((slot) => player('sub-', 'substitutes', slot)),
  ];
}

const columns = sides.map((side) => [side, sideColumns(side)]);
export const lineupColumns = columns.flatMap(([, list]) => list.map(([name]) => name));

/**
 * One row for the line-up GT title. Columns are GT field names: layer + ".Text", or + ".Source" for images,
 * so vMix Auto mapping binds by name. Unknown values are empty. Logos become absolute URLs on `origin`.
 */
export function toVmixLineupRow({ match, lineup }, origin) {
  return Object.fromEntries(columns.flatMap(([side, list]) => list
    .map(([name, read]) => [name, read({ match, origin, team: lineup?.[side] }) || ''])));
}
