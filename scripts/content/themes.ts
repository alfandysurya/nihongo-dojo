// Keyword rules that seed a theme for each word from its meaning (hand overrides live in curated/themes.csv).
export const THEMES = ['Phrases', 'Actions', 'Describing', 'Numbers', 'Time & calendar', 'People & family', 'Food & drink', 'Places & travel', 'Nature & weather', 'Body & health', 'School & work', 'Home & things', 'General'] as const

const rules: [string, RegExp][] = [
  ['Numbers', /\b(one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million|zero|how many|how much|counter|number|half|first|second|third|times|degrees?|yen|dozen)\b/],
  ['Time & calendar', /\b(day|days|week|weekday|month|months|year|years|time|o'clock|morning|evening|night|today|tomorrow|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|hour|minute|minutes|season|spring|summer|autumn|fall|winter|now|always|usually|sometimes|often|calendar|birthday|early|late|already|still|soon|afternoon|noon|date|weekend|past|future|before|after|since|period|moment|ago)\b/],
  ['People & family', /\b(father|mother|brother|sister|family|friend|person|people|man|woman|child|children|boy|girl|teacher|student|husband|wife|parent|parents|uncle|aunt|grand\w*|everyone|someone|somebody|who|i|me|you|he|she|they|we|baby|adult|guest|customer|master|mr|mrs|ms|miss|gentleman|lady|oneself|myself|sibling|son|daughter|member|speaker)\b/],
  ['Food & drink', /\b(eat|drink|food|rice|meal|breakfast|lunch|dinner|water|tea|coffee|milk|beer|sake|alcohol|meat|fish|vegetables?|fruit|egg|bread|cook|cooking|restaurant|cup|bottle|delicious|tasty|sweet|salt|sugar|beef|pork|chicken|soup|noodles|cake|candy|juice|menu|taste|hungry|thirsty|dish|kitchen|spoon|knife|fork|chopsticks)\b/],
  ['Places & travel', /\b(country|city|town|village|station|train|bus|car|taxi|airplane|plane|road|street|bridge|hotel|airport|trip|travel|journey|map|east|west|north|south|left|right|front|behind|inside|outside|shop|store|bank|post office|park|embassy|place|here|there|where|abroad|overseas|foreign|ward|district|prefecture|corner|intersection|traffic|ticket|ship|bicycle|elevator|stairs|entrance|exit|direction|near|far|side|opposite|beside|between|next to|center|centre)\b/],
  ['Nature & weather', /\b(weather|rain|snow|wind|cloud|sun|moon|star|sky|sea|ocean|river|mountain|tree|flower|animal|dog|cat|bird|nature|forest|garden|grass|rock|stone|earth|world|typhoon|storm|sunny|cloudy|humid|temperature|pond|lake|island|insect|plant|hot|cold|warm|cool)\b/],
  ['Body & health', /\b(body|head|face|eye|eyes|ear|mouth|hand|foot|leg|arm|nose|tooth|teeth|hair|throat|stomach|back|sick|ill|illness|disease|fever|health|healthy|medicine|hospital|pain|doctor|heart|finger|voice|neck|chest|belly|injured|wound|clinic|dentist|exercise|sleep|tired)\b/],
  ['School & work', /\b(school|study|class|lesson|homework|exam|test|book|read|write|pen|pencil|paper|dictionary|university|college|work|company|job|office|business|meeting|library|language|english|japanese|learn|teach|student|notebook|exercise|question|answer|subject|course|grade|graduate|department|factory|worker|employee|company|profession|occupation|newspaper|letter|writing|text|report|essay|composition)\b/],
  ['Home & things', /\b(house|home|room|door|window|table|desk|chair|bed|key|clothes|clothing|shirt|shoes|hat|bag|umbrella|camera|television|tv|telephone|phone|clock|watch|money|gift|present|picture|photo|photograph|kitchen|toilet|light|bath|stuff|thing|things|tool|machine|computer|radio|movie|film|music|song|game|sport|ball|toy|flower vase|furniture|floor|wall|roof|garden|lamp|knife|scissors|glasses|pocket|wallet|ring|coat|shirt|trousers|pants|skirt|suit|socks|cloth|material|box|bottle|cup|plate|dish|spoon|stove|refrigerator|washing)\b/],
]

const NA_ADJ = new Set(['きれい', 'しずか', 'げんき', 'ゆうめい', 'べんり', 'ひま', 'すき', 'きらい', 'じょうず', 'へた', 'だいじょうぶ', 'にぎやか', 'たいせつ', 'たいへん', 'いろいろ', 'ていねい', 'しんせつ', 'じゆう', 'ざんねん', 'ふべん', 'すてき', 'まじめ', 'らく', 'いや', 'だめ', 'そっくり', 'ひつよう', 'むり', 'しあわせ', 'かんたん', 'ふくざつ', 'とくべつ', 'だいすき', 'とくい', 'にがて', 'じょうぶ', 'あんぜん', 'ゆたか', 'じゅうぶん', 'べつ', 'おなじ', 'ほんとう'])
const PHRASE = /\b(hello|good morning|good evening|good night|thank|sorry|excuse|please|goodbye|welcome|congratulations|pardon|yes|no|well|um|oh|ah|hey|let's|here you are|take care|you're welcome|how are|nice to meet)\b|!|\?/

export function seedTheme(w: { written: string; reading: string; meaning: string; meanings: string[]; affix: string; kanaOnly: boolean }): string {
  const m = w.meaning.toLowerCase()
  const first = w.meanings[0] ?? ''
  if (w.affix) return /counter|~ (o'clock|minutes|hours|days|years|months|weeks|old|times)|month|day|year|hour|minute|age|first|second/.test(m) ? (/counter|degree|yen|times|old|minutes|hours/.test(m) ? 'Numbers' : 'Time & calendar') : 'General'
  if (PHRASE.test(m) && !/^to /.test(m)) return 'Phrases'
  if (/^to /.test(m) || /^\(to\)/.test(m)) return 'Actions'
  const iAdj = /い$/.test(w.reading) && /い$/.test(w.written) && w.reading.length > 2 && !/\b(city|school|house|water|person|bank|shop|store)\b/.test(m)
  if (NA_ADJ.has(w.reading) || iAdj) return 'Describing'
  for (const [theme, re] of rules) {
    if (re.test(first) || (theme !== 'Time & calendar' && re.test(m))) return theme
  }
  return 'General'
}
