#!/usr/bin/env node
// Author the 22 plate briefs (2 opening states + 20 scenes) and write prompts + manifest.
// Usage: node tools/author-assets.mjs plan
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/home/user/Monarch.Stickman/video_law1_b4';
const SKILL = '/home/user/Monarch.Stickman/.agents/skills/directing-stickman-videos';
const REF = n => path.join(SKILL, 'assets/b4', n);
const STYLE = fs.readFileSync(path.join(SKILL, 'assets/b4/style-lock.txt'), 'utf8').trim();

const NIGHT = 'Palette: deep indigo shadows, cool slate stone, warm amber candlelight accents.';
const DAY = 'Palette: warm cream stone, soft gold light, cool blue sky through the windows.';
const DUSK = 'Palette: violet dusk sky, rose-lit stone, warm window glow.';

// Every brief: scene sentence, then the shared style lock verbatim (gate requirement).
const PLATES = [
  {id: 'open-plate-a', ref: 'reference-01-motor-room.png',
   brief: `Empty 17th-century French Baroque throne room at dusk. HARD COMPOSITION RULE: the LEFT HALF of the frame is one broad quiet carved stone wall panel in soft warm shadow — no throne, no crown emblem, no window, no table, no characters, because a title block is composited there. All story furniture lives in the RIGHT HALF: raised stone dais with three steps, heavy gilded throne, large ornate carved gold crown emblem on the wall directly above the throne, two tall arched mullioned windows letting cold blue dusk light across a polished stone floor, one small side table with two lit candles. No people. ${DUSK}`},
  {id: 'open-plate-b', ref: 'reference-01-motor-room.png',
   brief: `EXACTLY the same throne room, same camera, same framing and same lighting as the first state: same left-half quiet wall panel, same dais, throne, crown emblem, windows, side table and candles. THE ONLY CHANGE: a flat indigo crowned king's shadow now falls across the RIGHT HALF of the back wall and floor beside/behind the throne — a huge simple silhouette of a crowned head and shoulders, no facial detail, no other new object, no people. ${DUSK}`},
  {id: 'p-warning-wall', ref: 'reference-04-street.png',
   brief: `Close shot of a carved stone palace corridor wall at late afternoon, raking warm light from the right. A hand-painted wooden warning sign hangs on an iron bracket in the upper middle: a plain cream board with a bold amber triangle and exclamation mark, slightly weathered, one drip of paint. Below it an arched passage leads into deeper corridor shadow. No people, no letters. ${DAY}`},
  {id: 'p-law-book', ref: 'reference-01-motor-room.png',
   brief: `Overhead shot of an enormous old leather-bound book lying open on a dark carved wooden reading table, the open pages completely blank cream parchment, thick page block, brass corner bosses, a folded ribbon marker. A pewter inkstand and a quill sit at the top edge. Light falls from the upper left, the book gutter in deep shadow. No letters, no people. ${NIGHT}`},
  {id: 'p-law-page', ref: 'reference-01-motor-room.png',
   brief: `Extreme close shot of one open page of a heavy old book on a dark wooden table: BLANK aged parchment, warm cream, visible fibre texture, a soft fold at the lower corner, a brass corner boss catching a highlight, a faint crown watermark pressed into the paper near the centre. Light from a high window at the upper left, the book gutter falling into deep shadow. A few dust motes in the light. No letters, no numerals, no people. ${NIGHT}`},
  {id: 'p-stair-hall', ref: 'reference-01-motor-room.png',
   brief: `Low-angle shot inside a stone palace hall: a stepped stone platform of three broad tiers across the lower frame, worn treads, a carved balustrade running up the right side, tall shadowed arches behind. The top step is empty and lit by a single shaft of warm light from the left. No people. ${DAY}`},
  {id: 'p-throne-side', ref: 'reference-05-opposite-rooftop.png',
   brief: `Medium shot of an ornate Baroque throne on a dais at screen-right, seen from the side: high gilded back with a carved crown crest, crimson velvet upholstery, scrolled armrests, two shallow steps. The throne faces left into the room. Behind it a panelled wall with a dim sconce; foreground floor in soft shadow. No people. ${NIGHT}`},
  {id: 'p-corridor-ledge', ref: 'reference-01-motor-room.png',
   brief: `Wide shot of a long palace gallery corridor at dusk: tall arched mullioned windows along the left wall throwing cold blue light and window-shafts across a polished marble floor, a crimson carpet runner down the centre to a lit archway at the far end, panelled right wall with a single gilded bench and two wall sconces. Deep one-point perspective. No people. ${DUSK}`},
  {id: 'p-chateau-build', ref: 'reference-04-street.png',
   brief: `Wide exterior of a half-built French château in 1661: pale stone facade with wooden scaffolding poles and ladders, one wing finished with tall windows, the other still bare stone and open arches, a gravel forecourt across the lower third, a low garden hedge at the left, cranes and stacked blocks at the right. Bright afternoon, long shadows. No people. ${DAY}`},
  {id: 'p-salon', ref: 'reference-01-motor-room.png',
   brief: `Medium shot inside a lantern-lit château salon: a broad table at centre covered with a large unrolled parchment plan and scattered drawings, carved chairs, a marble fireplace at the left, tall shuttered windows at the right with warm evening light leaking through, three hanging lanterns overhead. Floor clear across the lower third for characters. No people. ${NIGHT}`},
  {id: 'p-carriage', ref: 'reference-03-driver.png',
   brief: `Ornate royal carriage on a gravel courtyard in bright daylight: lacquered black body with gold filigree, a crown on the door panel, tall spoked wheels, two grey horses in harness at the left, a stone palace arch behind. Camera at eye level, carriage filling the middle of the frame, courtyard floor free across the bottom. No people. ${DAY}`},
  {id: 'p-palace-dusk', ref: 'reference-02-rooftop.png',
   brief: `Grand wide shot of a completed French Baroque palace seen across its formal gardens at blue hour: long symmetrical facade, hundreds of lit windows, a central dome, clipped hedges and gravel paths receding in the foreground, still reflecting canal at the right. The garden terrace across the lower quarter is clear. No people. ${DUSK}`},
  {id: 'p-garden-party', ref: 'reference-05-opposite-rooftop.png',
   brief: `Wide night shot of a grand garden party at the palace: facade lit warm gold behind, long tables with white cloths and candelabra under a trellis at the left, strings of small lanterns overhead, clipped hedges and a gravel terrace filling the lower half. Empty of people so the cast can be staged. ${NIGHT}`},
  {id: 'p-court-medallion', ref: 'reference-05-opposite-rooftop.png',
   brief: `Medium night shot in a palace gallery: a cluster of courtiers in silhouette and three-quarter view at the left and centre, dark gowns and coats, fans and a single plumed hat, faces turned away or in shadow; a lit sconce above them, deep gallery behind. Space at the right for a principal figure to be staged. ${NIGHT}`},
  {id: 'p-study', ref: 'reference-01-motor-room.png',
   brief: `Medium night shot of a dim palace study: a broad desk with an open ledger, a pewter inkstand, a stack of sealed letters and a heavy brass-handled seal on the blotter; a tall bookcase behind at the left, a single candle lantern at the right, heavy curtains. Floor clear in front of the desk. No people. ${NIGHT}`},
  {id: 'p-cell', ref: 'reference-01-motor-room.png',
   brief: `Medium night shot of a stone prison cell: a narrow barred window high at screen-right casting a hard shaft of moonlight across the floor, rough hewn walls, a straw pallet at the left, an iron ring bolt, a bucket. The floor across the lower half is bare stone for a kneeling figure. No people. ${NIGHT}`},
  {id: 'p-cell-door', ref: 'reference-04-street.png',
   brief: `Close shot of a heavy studded iron prison door seen from inside the cell: hammered iron plates, rows of rivets, a small barred grille at eye height, massive hinges at the left, rust streaks, a stone frame. Cold moonlight from the right, deep shadow at the edges. No people. ${NIGHT}`},
  {id: 'p-workshop', ref: 'reference-01-motor-room.png',
   brief: `Medium night shot of a palace workshop: a broad workbench across the frame with hand tools, chisels, a vice, curls of wood shavings, a hanging oil lamp above at the left; shelves of jars and rolled plans behind. Floor clear across the bottom. No people. ${NIGHT}`},
  {id: 'p-gallery-records', ref: 'reference-01-motor-room.png',
   brief: `Shot of a palace record gallery: two long rows of open ledgers on slanted reading desks under pools of light from hooded lamps, tall shelves of bound volumes behind, a receding colonnade. A clear aisle down the centre for figures. No people. ${NIGHT}`},
  {id: 'p-business-chart', ref: 'reference-01-motor-room.png',
   brief: `Pale parchment business chart nailed to a wooden wall with four iron tacks: a clean ruled grid in faint brown ink, a rising line, a few small crown marks in the corners, edges slightly curled. Warm lamp light from the left, wall boards visible around it. Deliberately no legible words or numerals, only ruled shapes. ${NIGHT}`},
  {id: 'p-throne-hall-day', ref: 'reference-05-opposite-rooftop.png',
   brief: `Wide shot of the same throne room in warm morning light: cream stone walls, tall arched windows with pale gold sunbeams, the gilded throne on its dais at screen-right, polished floor reflecting the window light, the crown emblem above. The centre and left of the floor are clear for characters. No people. ${DAY}`},
  {id: 'p-night-corridor', ref: 'reference-04-street.png',
   brief: `Wide shot of a palace corridor at deep night: one guttering wall torch at screen-right throwing a small pool of orange light, long cold blue shadows down the panelled walls, an arched doorway at the far end, a strip of moonlight across the floor. Mostly dark with a clear floor for figures. No people. ${NIGHT}`},
];

fs.mkdirSync(path.join(ROOT, 'prompts'), {recursive: true});
fs.mkdirSync(path.join(ROOT, 'ledger'), {recursive: true});
const manifest = [];
for (const p of PLATES) {
  const body = `${p.brief}\n\nDRAWING AUTHORITY: attach ${p.ref.replace('reference-', 'reference-').replace('.png', '')} from the installed B4 pack.\n\n${STYLE}\n`;
  fs.writeFileSync(path.join(ROOT, 'prompts', `${p.id}.txt`), body);
  manifest.push({id: p.id, ref: p.ref, ref_path: REF(p.ref), brief: p.brief, prompt_file: `prompts/${p.id}.txt`});
}
fs.writeFileSync(path.join(ROOT, 'ledger/asset-briefs.json'), JSON.stringify(manifest, null, 1) + '\n');
console.log(JSON.stringify({plates: manifest.length, dir: 'prompts'}));
