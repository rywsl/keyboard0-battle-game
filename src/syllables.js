// Spelling-aligned pronunciation groups. ability follows the player's approved
// a / bi / li / ty alignment. Silent letters stay with their spoken group.
const TABLE={
  ability:'a bi li ty',energy:'en er gy',protect:'pro tect',victory:'vic to ry',
  flight:'flight',signal:'sig nal',bridge:'bridge',travel:'trav el',light:'light',
  power:'pow er',guard:'guard',force:'force',attack:'at tack',defend:'de fend',
  charge:'charge',speed:'speed',metal:'met al',crystal:'crys tal',engine:'en gine',
  steel:'steel',stone:'stone',battle:'bat tle',strike:'strike',blade:'blade',
  supply:'sup ply',future:'fu ture',balance:'bal ance',control:'con trol',
  advance:'ad vance',focus:'fo cus',limit:'lim it',danger:'dan ger',impact:'im pact',
  rapid:'rap id',brave:'brave',rescue:'res cue',skill:'skill',dream:'dream',
  explore:'ex plore',search:'search',silver:'sil ver',forest:'for est',
  station:'sta tion',planet:'plan et',weapon:'weap on',target:'tar get',
  handle:'han dle',escape:'es cape',switch:'switch',remain:'re main',motion:'mo tion',
  active:'ac tive',quick:'quick',phase:'phase',track:'track',range:'range',
  courage:'cour age',wisdom:'wis dom',secret:'se cret',strong:'strong',
  moment:'mo ment',journey:'jour ney',surface:'sur face',machine:'ma chine',
  memory:'mem o ry',mission:'mis sion',repair:'re pair',return:'re turn',
  enemy:'en e my',equal:'e qual',amount:'a mount',ready:'read y',system:'sys tem',
  value:'val ue',vision:'vi sion',tunnel:'tun nel',effort:'ef fort',
  special:'spe cial',reason:'rea son',tower:'tow er',global:'glo bal',
  magic:'mag ic',unique:'u nique',wonder:'won der',change:'change',choice:'choice',
  quiet:'qui et',action:'ac tion',damage:'dam age',rocket:'rock et',ocean:'o cean',
  river:'riv er',yellow:'yel low'
};
export const GROUPS=Object.fromEntries(Object.entries(TABLE).map(([w,s])=>[w,Object.freeze(s.split(' '))]));
export function groupsFor(word){
  if(!GROUPS[word])throw new Error('Missing pronunciation groups for '+word);
  return GROUPS[word];
}
