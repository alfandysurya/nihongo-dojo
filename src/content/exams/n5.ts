// N5 practice exams. Every question is our own: the format follows the real test, the sentences do not come from it.
// options[0] is the right answer. Vocabulary order and counts: 7 kanji, 5 spelling, 6 context, 3 paraphrase.
import { grammar1, grammar2 } from './n5-grammar';
import type { ExamPartId, ExamQuestionSource } from '../../domain/exam';

const vocab1: ExamQuestionSource[] = [
  { type: 'kanji', word: '水', ja: 'この [水|みず]は つめたいです。', r: 'Kono {mizu} wa tsumetai desu.', en: 'This water is cold.', options: ['みず', 'き', 'ひ', 'つき'] },
  { type: 'kanji', word: '来週', ja: '[来週|らいしゅう] テストが あります。', r: '{Raishuu} tesuto ga arimasu.', en: 'There is a test next week.', options: ['らいしゅう', 'せんしゅう', 'こんしゅう', 'まいしゅう'] },
  { type: 'kanji', word: '山', ja: 'あの [山|やま]は とても たかいです。', r: 'Ano {yama} wa totemo takai desu.', en: 'That mountain is very high.', options: ['やま', 'かわ', 'もり', 'しま'] },
  { type: 'kanji', word: '新しい', ja: '[新しい|あたらしい] くつを かいました。', r: '{Atarashii} kutsu o kaimashita.', en: 'I bought new shoes.', options: ['あたらしい', 'あかるい', 'たのしい', 'やさしい'] },
  { type: 'kanji', word: '六つ', ja: 'りんごを [六つ|むっつ] ください。', r: 'Ringo o {muttsu} kudasai.', en: 'Six apples, please.', options: ['むっつ', 'やっつ', 'よっつ', 'みっつ'] },
  { type: 'kanji', word: '母', ja: '[母|はは]は ぎんこうで はたらいて います。', r: '{Haha} wa ginkou de hataraite imasu.', en: 'My mother works at a bank.', options: ['はは', 'ちち', 'あね', 'あに'] },
  { type: 'kanji', word: '九/く', ja: 'いま [九時|くじ]です。', r: 'Ima {kuji} desu.', en: "It is nine o'clock now.", options: ['くじ', 'きゅうじ', 'ここのじ', 'しちじ'] },
  { type: 'spelling', word: '電車', ja: 'きのう [電車|でんしゃ]で きました。', r: 'Kinou {densha} de kimashita.', en: 'I came by train yesterday.', options: ['電車', '雷車', '電東', '雷東'] },
  { type: 'spelling', word: '読む', ja: 'にほんごの ほんを [読みます|よみます]。', r: 'Nihongo no hon o {yomimasu}.', en: 'I read a Japanese book.', options: ['読みます', '話みます', '語みます', '買みます'] },
  { type: 'spelling', word: '右', ja: '[右|みぎ]に まがって ください。', r: '{Migi} ni magatte kudasai.', en: 'Please turn right.', options: ['右', '左', '石', '有'] },
  { type: 'spelling', word: '広い', ja: 'この へやは [広い|ひろい]です。', r: 'Kono heya wa {hiroi} desu.', en: 'This room is big.', options: ['広い', '店い', '度い', '床い'] },
  { type: 'spelling', word: '男', ja: 'あそこに [男|おとこ]の ひとが います。', r: 'Asoko ni {otoko} no hito ga imasu.', en: 'There is a man over there.', options: ['男', '町', '田', '界'] },
  { type: 'context', word: '閉める', ja: 'さむいですから、まどを ＿＿ ください。', r: 'Samui desu kara, mado o ___ kudasai.', en: 'It is cold, so please close the window.', options: ['しめて', 'あけて', 'つけて', 'けして'] },
  { type: 'context', word: 'コーヒー', ja: 'わたしは まいあさ ＿＿を のみます。', r: 'Watashi wa maiasa ___ o nomimasu.', en: 'I drink coffee every morning.', options: ['コーヒー', 'パン', 'たまご', 'やさい'] },
  { type: 'context', word: '傘', ja: 'あめが ふって います。＿＿を もって いきましょう。', r: "Ame ga futte imasu. ___ o motte ikimashou.", en: "It is raining. Let's take an umbrella.", options: ['かさ', 'とけい', 'ざっし', 'かびん'] },
  { type: 'context', word: '階', ja: 'わたしの へやは 2＿＿です。', r: 'Watashi no heya wa ni-___ desu.', en: 'My room is on the second floor.', options: ['かい', 'だい', 'まい', 'さつ'] },
  { type: 'context', word: '重い', ja: 'この かばんは とても ＿＿です。ふたりで もちましょう。', r: 'Kono kaban wa totemo ___ desu. Futari de mochimashou.', en: "This bag is very heavy. Let's carry it together.", options: ['おもい', 'かるい', 'うすい', 'やすい'] },
  { type: 'context', word: 'シャワー', ja: 'まいばん ＿＿を あびてから、ねます。', r: 'Maiban ___ o abite kara, nemasu.', en: 'Every night I take a shower and then go to bed.', options: ['シャワー', 'テレビ', 'ベッド', 'コップ'] },
  {
    type: 'paraphrase', word: 'つまらない', ja: 'その えいがは おもしろくなかったです。', r: 'Sono eiga wa omoshirokunakatta desu.', en: 'That movie was not interesting.',
    options: ['その えいがは つまらなかったです。', 'その えいがは ながかったです。', 'その えいがは みじかかったです。', 'その えいがは たのしかったです。'],
    optionsR: ['Sono eiga wa tsumaranakatta desu.', 'Sono eiga wa nagakatta desu.', 'Sono eiga wa mijikakatta desu.', 'Sono eiga wa tanoshikatta desu.'],
  },
  {
    type: 'paraphrase', word: '今朝', ja: 'けさ こうえんを さんぽしました。', r: 'Kesa kouen o sanpo shimashita.', en: 'I took a walk in the park this morning.',
    options: ['きょうの あさ こうえんを あるきました。', 'きょうの あさ こうえんを はしりました。', 'きのうの あさ こうえんを あるきました。', 'きのうの ばん こうえんを あるきました。'],
    optionsR: ['Kyou no asa kouen o arukimashita.', 'Kyou no asa kouen o hashirimashita.', 'Kinou no asa kouen o arukimashita.', 'Kinou no ban kouen o arukimashita.'],
  },
  {
    type: 'paraphrase', word: '両親', ja: 'ちちと ははは とうきょうに います。', r: 'Chichi to haha wa Toukyou ni imasu.', en: 'My father and mother are in Tokyo.',
    options: ['りょうしんは とうきょうに います。', 'きょうだいは とうきょうに います。', 'せんせいは とうきょうに います。', 'ともだちは とうきょうに います。'],
    optionsR: ['Ryoushin wa Toukyou ni imasu.', 'Kyoudai wa Toukyou ni imasu.', 'Sensei wa Toukyou ni imasu.', 'Tomodachi wa Toukyou ni imasu.'],
  },
];

const vocab2: ExamQuestionSource[] = [
  { type: 'kanji', word: '火曜日', ja: '[火曜日|かようび]に プールへ いきます。', r: '{Kayoubi} ni puuru e ikimasu.', en: 'I go to the pool on Tuesday.', options: ['かようび', 'もくようび', 'どようび', 'きんようび'] },
  { type: 'kanji', word: '車', ja: 'あの [車|くるま]は だれのですか。', r: 'Ano {kuruma} wa dare no desu ka.', en: 'Whose car is that?', options: ['くるま', 'いえ', 'かさ', 'いぬ'] },
  { type: 'kanji', word: '午後', ja: '[午後|ごご] 3じに あいましょう。', r: '{Gogo} sanji ni aimashou.', en: "Let's meet at 3 in the afternoon.", options: ['ごご', 'ごぜん', 'こご', 'ごこ'] },
  { type: 'kanji', word: '南', ja: '[南|みなみ]の くにへ いきたいです。', r: '{Minami} no kuni e ikitai desu.', en: 'I want to go to a southern country.', options: ['みなみ', 'きた', 'ひがし', 'にし'] },
  { type: 'kanji', word: '百', ja: 'この ざっしは [八百円|はっぴゃくえん]です。', r: 'Kono zasshi wa {happyakuen} desu.', en: 'This magazine is 800 yen.', options: ['はっぴゃくえん', 'はちひゃくえん', 'はちびゃくえん', 'はっひゃくえん'] },
  { type: 'kanji', word: '前/まえ', ja: 'がっこうの [前|まえ]に こうえんが あります。', r: 'Gakkou no {mae} ni kouen ga arimasu.', en: 'There is a park in front of the school.', options: ['まえ', 'うしろ', 'よこ', 'となり'] },
  { type: 'kanji', word: '開ける', ja: 'ドアを [開けて|あけて] ください。', r: 'Doa o {akete} kudasai.', en: 'Please open the door.', options: ['あけて', 'しめて', 'かけて', 'とめて'] },
  { type: 'spelling', word: '新聞', ja: 'まいにち [新聞|しんぶん]を よみます。', r: 'Mainichi {shinbun} o yomimasu.', en: 'I read the newspaper every day.', options: ['新聞', '新問', '新間', '親聞'] },
  { type: 'spelling', word: '天気', ja: 'きょうは いい [天気|てんき]ですね。', r: 'Kyou wa ii {tenki} desu ne.', en: 'Nice weather today, right?', options: ['天気', '夫気', '矢気', '元気'] },
  { type: 'spelling', word: '書く', ja: 'ともだちに てがみを [書きます|かきます]。', r: 'Tomodachi ni tegami o {kakimasu}.', en: 'I write a letter to a friend.', options: ['書きます', '昼きます', '事きます', '言きます'] },
  { type: 'spelling', word: '花', ja: 'にわに [花|はな]が さいて います。', r: 'Niwa ni {hana} ga saite imasu.', en: 'Flowers are blooming in the garden.', options: ['花', '茶', '草', '薬'] },
  { type: 'spelling', word: '会社', ja: 'あねは おおきい [会社|かいしゃ]で はたらいて います。', r: 'Ane wa ookii {kaisha} de hataraite imasu.', en: 'My older sister works at a big company.', options: ['会社', '会車', '今社', '合社'] },
  { type: 'context', word: 'つける', ja: 'くらいですから、でんきを ＿＿ ください。', r: 'Kurai desu kara, denki o ___ kudasai.', en: 'It is dark, so please turn on the light.', options: ['つけて', 'けして', 'しめて', 'あけて'] },
  { type: 'context', word: '冊', ja: 'としょかんで ほんを 2＿＿ かりました。', r: 'Toshokan de hon o ni-___ karimashita.', en: 'I borrowed two books at the library.', options: ['さつ', 'まい', 'だい', 'ひき'] },
  { type: 'context', word: '危ない', ja: 'この みちは くるまが おおいですから、＿＿です。', r: 'Kono michi wa kuruma ga ooi desu kara, ___ desu.', en: 'This road is dangerous because there are many cars.', options: ['あぶない', 'あまい', 'おいしい', 'わかい'] },
  { type: 'context', word: '切手', ja: 'ゆうびんきょくで ＿＿を かいました。', r: 'Yuubinkyoku de ___ o kaimashita.', en: 'I bought stamps at the post office.', options: ['きって', 'きっぷ', 'くすり', 'にく'] },
  { type: 'context', word: '靴', ja: '＿＿を ぬいで、へやに はいって ください。', r: '___ o nuide, heya ni haitte kudasai.', en: 'Please take off your shoes and come into the room.', options: ['くつ', 'めがね', 'とけい', 'かばん'] },
  { type: 'context', word: '上手', ja: 'やまださんは うたが ＿＿です。みんな やまださんの うたが すきです。', r: 'Yamada-san wa uta ga ___ desu. Minna Yamada-san no uta ga suki desu.', en: "Yamada is good at singing. Everyone likes Yamada's songs.", options: ['じょうず', 'ひま', 'べんり', 'じょうぶ'] },
  {
    type: 'paraphrase', word: '暗い', ja: 'この へやは くらいです。', r: 'Kono heya wa kurai desu.', en: 'This room is dark.',
    options: ['この へやは あかるくないです。', 'この へやは ひろくないです。', 'この へやは きれいじゃないです。', 'この へやは しずかじゃないです。'],
    optionsR: ['Kono heya wa akarukunai desu.', 'Kono heya wa hirokunai desu.', 'Kono heya wa kirei janai desu.', 'Kono heya wa shizuka janai desu.'],
  },
  {
    type: 'paraphrase', word: '教える', ja: 'やまださんは わたしに えいごを おしえました。', r: 'Yamada-san wa watashi ni eigo o oshiemashita.', en: 'Yamada taught me English.',
    options: ['わたしは やまださんに えいごを ならいました。', 'やまださんは わたしに えいごを ならいました。', 'わたしは やまださんに えいごを おしえました。', 'わたしは やまださんと えいごを はなしました。'],
    optionsR: ['Watashi wa Yamada-san ni eigo o naraimashita.', 'Yamada-san wa watashi ni eigo o naraimashita.', 'Watashi wa Yamada-san ni eigo o oshiemashita.', 'Watashi wa Yamada-san to eigo o hanashimashita.'],
  },
  {
    type: 'paraphrase', word: '一昨日', ja: 'おととい かいものに いきました。', r: 'Ototoi kaimono ni ikimashita.', en: 'I went shopping the day before yesterday.',
    options: ['ふつかまえに かいものに いきました。', 'いちにちまえに かいものに いきました。', 'みっかまえに かいものに いきました。', 'よっかまえに かいものに いきました。'],
    optionsR: ['Futsuka mae ni kaimono ni ikimashita.', 'Ichinichi mae ni kaimono ni ikimashita.', 'Mikka mae ni kaimono ni ikimashita.', 'Yokka mae ni kaimono ni ikimashita.'],
  },
];

/** Exam 1 and exam 2. A part that is missing here is shown as not ready yet. */
export const N5_EXAMS: Partial<Record<ExamPartId, ExamQuestionSource[]>>[] = [{ vocab: vocab1, grammar: grammar1 }, { vocab: vocab2, grammar: grammar2 }];
