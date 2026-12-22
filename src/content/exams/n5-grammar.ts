// N5 practice exams, grammar and reading. Every question and text is our own; the format follows the real test.
// Only grammar from the N5 lessons (Minna no Nihongo book I) is used. options[0] is the right answer.
// Order and counts: 9 form, 4 order, 4 gaps in a text, 2 short texts, 2 questions on a longer text, 1 notice.
import type { ExamPassage, ExamQuestionSource } from '../../domain/exam';

const g = (id: string) => `grammar:n5:${id}`;

// ---------------------------------------------------------------- exam 1

const hobby: ExamPassage = {
  title: { ja: 'わたしの しゅみ', r: 'Watashi no shumi', en: 'My hobby' },
  lines: [
    { ja: 'わたしは りょうりが すきです。まいにち じぶんで ばんごはんを つくります。', r: 'Watashi wa ryouri ga suki desu. Mainichi jibun de bangohan o tsukurimasu.', en: 'I like cooking. Every day I make my own dinner.' },
    { ja: 'せんしゅうの にちようび、ともだち［1］ いっしょに カレーを つくりました。', r: 'Senshuu no nichiyoubi, tomodachi ［1］ issho ni karee o tsukurimashita.', en: 'Last Sunday I made curry together with a friend.' },
    { ja: 'カレーは すこし からかったです。［2］、とても おいしかったです。', r: 'Karee wa sukoshi karakatta desu. ［2］, totemo oishikatta desu.', en: 'The curry was a little spicy. But it was very good.' },
    { ja: 'らいしゅうは すしを ［3］。', r: 'Raishuu wa sushi o ［3］.', en: 'Next week I want to make sushi.' },
    { ja: 'ともだちに すしの つくり［4］を ききます。', r: 'Tomodachi ni sushi no tsukuri［4］ o kikimasu.', en: 'I will ask my friend how to make sushi.' },
  ],
};
const picnic: ExamPassage = {
  lines: [
    { ja: 'リサさんへ', r: 'Risa-san e', en: 'To Lisa' },
    { ja: 'あした 10じに えきの まえで あいましょう。', r: 'Ashita juuji ni eki no mae de aimashou.', en: "Let's meet tomorrow at 10 in front of the station." },
    { ja: 'あめの ときは、えきの なかの きっさてんで まって います。', r: 'Ame no toki wa, eki no naka no kissaten de matte imasu.', en: 'If it rains, I will be waiting in the café inside the station.' },
    { ja: 'おべんとうは わたしが つくります。のみものを おねがいします。', r: 'Obentou wa watashi ga tsukurimasu. Nomimono o onegai shimasu.', en: 'I will make the lunches. Please take care of the drinks.' },
    { ja: 'やまだ', r: 'Yamada', en: 'Yamada' },
  ],
};
const commute: ExamPassage = {
  lines: [
    { ja: 'わたしは まいにち じてんしゃで がっこうへ いきます。でも、あめの ひは バスで いきます。', r: 'Watashi wa mainichi jitensha de gakkou e ikimasu. Demo, ame no hi wa basu de ikimasu.', en: 'I go to school by bicycle every day. But on rainy days I go by bus.' },
    { ja: 'きょうは あさ てんきが よかったですから、じてんしゃで いきました。', r: 'Kyou wa asa tenki ga yokatta desu kara, jitensha de ikimashita.', en: 'Today the weather was good in the morning, so I went by bicycle.' },
    { ja: 'ごごから あめが ふりましたから、あるいて かえりました。じてんしゃは がっこうに あります。', r: 'Gogo kara ame ga furimashita kara, aruite kaerimashita. Jitensha wa gakkou ni arimasu.', en: 'It rained from the afternoon, so I walked home. My bicycle is at school.' },
  ],
};
const kyoto: ExamPassage = {
  title: { ja: 'きょうとへ いきました', r: 'Kyouto e ikimashita', en: 'I went to Kyoto' },
  lines: [
    { ja: 'せんげつ、かぞくと きょうとへ いきました。あさ 7じに うちを でて、しんかんせんで いきました。きょうとまで 2じかんはん かかりました。', r: 'Sengetsu, kazoku to Kyouto e ikimashita. Asa shichiji ni uchi o dete, shinkansen de ikimashita. Kyouto made nijikanhan kakarimashita.', en: 'Last month I went to Kyoto with my family. We left home at 7 in the morning and went by bullet train. It took two and a half hours to Kyoto.' },
    { ja: 'はじめの ひは ふるい おてらを みました。とても きれいでした。でも、ひとが おおかったですから、しゃしんは あまり とりませんでした。よるは にほんりょうりの レストランで たべました。すこし たかかったですが、おいしかったです。', r: 'Hajime no hi wa furui otera o mimashita. Totemo kirei deshita. Demo, hito ga ookatta desu kara, shashin wa amari torimasen deshita. Yoru wa nihon ryouri no resutoran de tabemashita. Sukoshi takakatta desu ga, oishikatta desu.', en: 'On the first day we saw an old temple. It was very beautiful. But there were many people, so I did not take many photos. In the evening we ate at a Japanese restaurant. It was a little expensive, but good.' },
    { ja: 'つぎの ひは あさから あめでした。おおきい こうえんへ いきたかったですが、いきませんでした。デパートで おみやげを かって、おちゃを のみました。', r: 'Tsugi no hi wa asa kara ame deshita. Ookii kouen e ikitakatta desu ga, ikimasen deshita. Depaato de omiyage o katte, ocha o nomimashita.', en: 'The next day it rained from the morning. I wanted to go to a big park, but we did not go. We bought souvenirs at a department store and drank tea.' },
    { ja: 'また きょうとへ いきたいです。つぎは はるに いって、さくらを みたいです。', r: 'Mata Kyouto e ikitai desu. Tsugi wa haru ni itte, sakura o mitai desu.', en: 'I want to go to Kyoto again. Next time I want to go in spring and see the cherry blossoms.' },
  ],
};
const pool: ExamPassage = {
  title: { ja: 'まちの プール', r: 'Machi no puuru', en: 'Town pool' },
  lines: [
    { ja: 'げつようび、かようび、すいようび', value: '10:00–17:00', r: 'Getsuyoubi, kayoubi, suiyoubi', en: 'Monday, Tuesday, Wednesday' },
    { ja: 'もくようび', value: '10:00–21:00', r: 'Mokuyoubi', en: 'Thursday' },
    { ja: 'きんようび', value: 'やすみ', r: 'Kinyoubi: yasumi', en: 'Friday: closed' },
    { ja: 'どようび、にちようび', value: '9:00–17:00', r: 'Doyoubi, nichiyoubi', en: 'Saturday, Sunday' },
  ],
};

export const grammar1: ExamQuestionSource[] = [
  { type: 'form', grammar: g('time-ni'), ja: 'わたしは まいあさ 7じ＿＿ おきます。', r: 'Watashi wa maiasa shichiji ___ okimasu.', en: 'I get up at 7 every morning.', options: ['に', 'で', 'を', 'へ'] },
  { type: 'form', grammar: g('de-place'), ja: 'きのう デパート＿＿ くつを かいました。', r: 'Kinou depaato ___ kutsu o kaimashita.', en: 'Yesterday I bought shoes at a department store.', options: ['で', 'に', 'へ', 'を'] },
  { type: 'form', grammar: g('no-made'), ja: 'これは にほん＿＿ カメラです。', r: 'Kore wa Nihon ___ kamera desu.', en: 'This is a Japanese camera.', options: ['の', 'を', 'に', 'で'] },
  { type: 'form', grammar: g('ga-but'), ja: 'にほんごは むずかしいです＿＿、おもしろいです。', r: 'Nihongo wa muzukashii desu ___, omoshiroi desu.', en: 'Japanese is difficult, but interesting.', options: ['が', 'か', 'の', 'も'] },
  { type: 'form', grammar: g('doko-e-mo'), ja: 'けさは なに＿＿ たべませんでした。', r: 'Kesa wa nani ___ tabemasen deshita.', en: 'I did not eat anything this morning.', options: ['も', 'を', 'が', 'に'] },
  { type: 'form', grammar: g('masen-ka'), ja: 'A「いっしょに ひるごはんを ＿＿。」B「ええ、いいですね。」', r: 'A: "Issho ni hirugohan o ___." B: "Ee, ii desu ne."', en: 'A: "Shall we have lunch together?" B: "Yes, that sounds good."', options: ['たべませんか', 'たべました', 'たべて います', 'たべませんでした'] },
  { type: 'form', grammar: g('te-wa-ikemasen'), ja: 'ここで しゃしんを ＿＿ いけません。', r: 'Koko de shashin o ___ ikemasen.', en: 'You must not take photos here.', options: ['とっては', 'とった', 'とって', 'とらないで'], optionsR: ['totte wa', 'totta', 'totte', 'toranaide'] },
  { type: 'form', grammar: g('mou-mashita'), ja: 'A「もう しゅくだいを ＿＿か。」B「はい、しました。」', r: 'A: "Mou shukudai o ___ ka." B: "Hai, shimashita."', en: 'A: "Have you done your homework yet?" B: "Yes, I have."', options: ['しました', 'して います', 'しましょう', 'したいです'] },
  { type: 'form', grammar: g('ta-koto'), ja: 'わたしは にほんへ ＿＿ ことが あります。', r: 'Watashi wa Nihon e ___ koto ga arimasu.', en: 'I have been to Japan.', options: ['いった', 'いって', 'いき', 'いきます'] },

  { type: 'order', grammar: g('yori'), ja: 'この へやは ◇ です。', r: 'Kono heya wa ◇ desu.', en: 'This room is bigger than the room next door.', order: ['となりの', 'へや', 'より', 'ひろい'], orderR: ['tonari no', 'heya', 'yori', 'hiroi'] },
  { type: 'order', grammar: g('ni-iku'), ja: 'きのう ともだちと ◇ いきました。', r: 'Kinou tomodachi to ◇ ikimashita.', en: 'Yesterday I went to see a movie with a friend.', order: ['えいが', 'を', 'み', 'に'] },
  { type: 'order', grammar: g('te-kara'), ja: 'しごとが ◇ いきます。', r: 'Shigoto ga ◇ ikimasu.', en: 'After work I go shopping.', order: ['おわって', 'から', 'かいもの', 'に'] },
  { type: 'order', grammar: g('clause-noun'), ja: 'これは ◇ です。', r: 'Kore wa ◇ desu.', en: 'This is the lunch my mother made.', order: ['はは', 'が', 'つくった', 'おべんとう'] },

  { type: 'text', grammar: g('to-person'), passage: hobby, gap: 1, options: ['と', 'を', 'の', 'へ'] },
  { type: 'text', grammar: g('ga-but'), passage: hobby, gap: 2, options: ['でも', 'どうして', 'もっと', 'では'], optionsR: ['demo', 'doushite', 'motto', 'dewa'] },
  { type: 'text', grammar: g('tai'), passage: hobby, gap: 3, options: ['つくりたいです', 'つくりました', 'つくって いました', 'つくりませんでした'] },
  { type: 'text', grammar: g('kata'), passage: hobby, gap: 4, options: ['かた', 'とき', 'ひと', 'こと'] },

  { type: 'short', passage: picnic, ja: 'リサさんは あした なにを もって いきますか。', r: 'Risa-san wa ashita nani o motte ikimasu ka.', en: 'What will Lisa bring tomorrow?', options: ['のみもの', 'おべんとう', 'かさ', 'ほん'], optionsEn: ['Drinks', 'Lunch', 'An umbrella', 'A book'] },
  { type: 'short', passage: commute, ja: 'この ひとは きょう どうやって うちへ かえりましたか。', r: 'Kono hito wa kyou douyatte uchi e kaerimashita ka.', en: 'How did this person get home today?', options: ['あるいて かえりました。', 'じてんしゃで かえりました。', 'バスで かえりました。', 'でんしゃで かえりました。'], optionsR: ['Aruite kaerimashita.', 'Jitensha de kaerimashita.', 'Basu de kaerimashita.', 'Densha de kaerimashita.'], optionsEn: ['On foot', 'By bicycle', 'By bus', 'By train'] },
  { type: 'medium', passage: kyoto, ja: 'どうして しゃしんを あまり とりませんでしたか。', r: 'Doushite shashin o amari torimasen deshita ka.', en: 'Why did the writer not take many photos?', options: ['ひとが おおかったですから', 'あめが ふりましたから', 'カメラが ありませんでしたから', 'よるでしたから'], optionsR: ['Hito ga ookatta desu kara', 'Ame ga furimashita kara', 'Kamera ga arimasen deshita kara', 'Yoru deshita kara'], optionsEn: ['Because there were many people', 'Because it rained', 'Because there was no camera', 'Because it was night'] },
  { type: 'medium', passage: kyoto, ja: 'つぎの ひ、なにを しましたか。', r: 'Tsugi no hi, nani o shimashita ka.', en: 'What did they do the next day?', options: ['かいものを しました。', 'おてらを みました。', 'こうえんへ いきました。', 'さくらを みました。'], optionsR: ['Kaimono o shimashita.', 'Otera o mimashita.', 'Kouen e ikimashita.', 'Sakura o mimashita.'], optionsEn: ['They went shopping', 'They saw a temple', 'They went to a park', 'They saw cherry blossoms'] },
  { type: 'notice', passage: pool, ja: 'アリさんの しごとは まいにち 6じに おわります。しごとが おわってから、プールで およぎたいです。なんようびに いきますか。', r: 'Ari-san no shigoto wa mainichi rokuji ni owarimasu. Shigoto ga owatte kara, puuru de oyogitai desu. Nanyoubi ni ikimasu ka.', en: "Ali's work ends at 6 every day. Ali wants to swim at the pool after work. Which day will Ali go?", options: ['もくようび', 'すいようび', 'きんようび', 'どようび'], optionsEn: ['Thursday', 'Wednesday', 'Friday', 'Saturday'] },
];

// ---------------------------------------------------------------- exam 2

const town: ExamPassage = {
  title: { ja: 'わたしの まち', r: 'Watashi no machi', en: 'My town' },
  lines: [
    { ja: 'わたしの まちは ちいさいです［1］、しずかで きれいです。', r: 'Watashi no machi wa chiisai desu ［1］, shizuka de kirei desu.', en: 'My town is small, but quiet and pretty.' },
    { ja: 'えきの ちかくに おおきい こうえんが あります。はるは はなが さいて、たくさんの ひとが ［2］。', r: 'Eki no chikaku ni ookii kouen ga arimasu. Haru wa hana ga saite, takusan no hito ga ［2］.', en: 'There is a big park near the station. In spring the flowers bloom and many people come.' },
    { ja: 'わたしは にちようびの あさ、こうえんを さんぽします。さんぽを ［3］から、きっさてんで コーヒーを のみます。', r: 'Watashi wa nichiyoubi no asa, kouen o sanpo shimasu. Sanpo o ［3］ kara, kissaten de koohii o nomimasu.', en: 'On Sunday mornings I take a walk in the park. After the walk I drink coffee at a café.' },
    { ja: 'みなさんも わたしの まちへ ［4］。', r: 'Minasan mo watashi no machi e ［4］.', en: 'Please come to my town, everyone.' },
  ],
};
const memo: ExamPassage = {
  lines: [
    { ja: 'アリさん', r: 'Ari-san', en: 'Ali' },
    { ja: '3じごろ、ぎんこうの すずきさんから でんわが ありました。', r: 'Sanji goro, ginkou no Suzuki-san kara denwa ga arimashita.', en: 'Around 3 there was a call from Suzuki at the bank.' },
    { ja: 'あしたの かいぎは 10じからじゃ ありません。11じからです。', r: 'Ashita no kaigi wa juuji kara ja arimasen. Juuichiji kara desu.', en: "Tomorrow's meeting is not from 10. It is from 11." },
    { ja: 'すずきさんに でんわを しなくても いいです。', r: 'Suzuki-san ni denwa o shinakute mo ii desu.', en: 'You do not have to call Suzuki.' },
    { ja: 'たなか', r: 'Tanaka', en: 'Tanaka' },
  ],
};
const dictionary: ExamPassage = {
  lines: [
    { ja: 'せんしゅう、あたらしい じしょを かいました。', r: 'Senshuu, atarashii jisho o kaimashita.', en: 'Last week I bought a new dictionary.' },
    { ja: 'まえの じしょは おもかったですから、あまり つかいませんでした。', r: 'Mae no jisho wa omokatta desu kara, amari tsukaimasen deshita.', en: 'My old dictionary was heavy, so I did not use it much.' },
    { ja: 'あたらしい じしょは ちいさくて、かるいです。ことばは まえの じしょより すくないですが、まいにち がっこうへ もって いきます。', r: 'Atarashii jisho wa chiisakute, karui desu. Kotoba wa mae no jisho yori sukunai desu ga, mainichi gakkou e motte ikimasu.', en: 'The new one is small and light. It has fewer words than the old one, but I take it to school every day.' },
  ],
};
const job: ExamPassage = {
  title: { ja: 'わたしの アルバイト', r: 'Watashi no arubaito', en: 'My part-time job' },
  lines: [
    { ja: 'わたしは レストランで アルバイトを して います。1しゅうかんに 3かい、ごご 5じから 9じまで はたらきます。', r: 'Watashi wa resutoran de arubaito o shite imasu. Isshuukan ni sankai, gogo goji kara kuji made hatarakimasu.', en: 'I have a part-time job at a restaurant. I work three times a week, from 5 to 9 in the evening.' },
    { ja: 'はじめの ひは とても たいへんでした。みせの ひとの にほんごが はやくて、わかりませんでした。でも、みんな しんせつで、ゆっくり おしえて くれました。', r: 'Hajime no hi wa totemo taihen deshita. Mise no hito no nihongo ga hayakute, wakarimasen deshita. Demo, minna shinsetsu de, yukkuri oshiete kuremashita.', en: 'The first day was very hard. The people at the restaurant spoke fast Japanese and I did not understand it. But everyone was kind and taught me slowly.' },
    { ja: 'いまは みせの ひとと にほんごで はなす ことが できます。せんしゅう、みせの ひとが「にほんごが じょうずですね」と いいました。わたしは もっと べんきょうしたいです。', r: 'Ima wa mise no hito to nihongo de hanasu koto ga dekimasu. Senshuu, mise no hito ga "Nihongo ga jouzu desu ne" to iimashita. Watashi wa motto benkyou shitai desu.', en: 'Now I can talk with the people at the restaurant in Japanese. Last week someone there said, "Your Japanese is good." I want to study more.' },
    { ja: 'なつやすみに、アルバイトの おかねで ほっかいどうへ いきたいです。', r: 'Natsuyasumi ni, arubaito no okane de Hokkaidou e ikitai desu.', en: 'In the summer holidays I want to go to Hokkaido with the money from my job.' },
  ],
};
const classes: ExamPassage = {
  title: { ja: 'なつの きょうしつ', r: 'Natsu no kyoushitsu', en: 'Summer classes' },
  lines: [
    { ja: 'りょうり', value: 'どようび 10:00–12:00、2,000えん', r: 'Ryouri: doyoubi, nisen-en', en: 'Cooking: Saturday, 2,000 yen' },
    { ja: 'しゃしん', value: 'どようび 14:00–16:00、1,000えん', r: 'Shashin: doyoubi, sen-en', en: 'Photography: Saturday, 1,000 yen' },
    { ja: 'ダンス', value: 'にちようび 14:00–16:00、1,500えん', r: 'Dansu: nichiyoubi, sengohyaku-en', en: 'Dance: Sunday, 1,500 yen' },
    { ja: 'うた', value: 'すいようび 18:00–20:00、1,000えん', r: 'Uta: suiyoubi, sen-en', en: 'Singing: Wednesday, 1,000 yen' },
  ],
};

export const grammar2: ExamQuestionSource[] = [
  { type: 'form', grammar: g('ni-moraimasu'), ja: 'わたしは ともだち＿＿ プレゼントを もらいました。', r: 'Watashi wa tomodachi ___ purezento o moraimashita.', en: 'I got a present from a friend.', options: ['に', 'を', 'で', 'へ'] },
  { type: 'form', grammar: g('o-move'), ja: 'あの はし＿＿ わたって ください。', r: 'Ano hashi ___ watatte kudasai.', en: 'Please cross that bridge.', options: ['を', 'に', 'が', 'と'] },
  { type: 'form', grammar: g('kara-reason'), ja: 'くるまが ありません＿＿、バスで いきます。', r: 'Kuruma ga arimasen ___, basu de ikimasu.', en: 'I do not have a car, so I go by bus.', options: ['から', 'まで', 'より', 'や'] },
  { type: 'form', grammar: g('kara-made'), ja: 'にほんごの クラスは 9じから 12じ＿＿です。', r: 'Nihongo no kurasu wa kuji kara juuniji ___ desu.', en: 'The Japanese class is from 9 to 12.', options: ['まで', 'に', 'で', 'を'] },
  { type: 'form', grammar: g('past-neg'), ja: 'きのうの テストは ＿＿。', r: 'Kinou no tesuto wa ___.', en: "Yesterday's test was not difficult.", options: ['むずかしくなかったです', 'むずかしいじゃ なかったです', 'むずかしくないでした', 'むずかしいでした'], optionsR: ['muzukashikunakatta desu', 'muzukashii ja nakatta desu', 'muzukashikunai deshita', 'muzukashii deshita'] },
  { type: 'form', grammar: g('te-kudasai'), ja: 'すみません。ちょっと ＿＿ ください。', r: 'Sumimasen. Chotto ___ kudasai.', en: 'Excuse me. Please wait a moment.', options: ['まって', 'まつ', 'まち', 'まった'] },
  { type: 'form', grammar: g('nakereba'), ja: 'あしたは はやく ＿＿ なりません。', r: 'Ashita wa hayaku ___ narimasen.', en: 'I have to get up early tomorrow.', options: ['おきなければ', 'おきないで', 'おきなくても', 'おきて'], optionsR: ['okinakereba', 'okinaide', 'okinakute mo', 'okite'] },
  { type: 'form', grammar: g('mae-ni'), ja: 'ねる ＿＿、はを みがきます。', r: 'Neru ___, ha o migakimasu.', en: 'I brush my teeth before I go to bed.', options: ['まえに', 'のまえに', 'あとで', 'てから'], optionsR: ['mae ni', 'no mae ni', 'ato de', 'te kara'] },
  { type: 'form', grammar: g('te-imasu'), ja: 'A「やまださんは どこですか。」B「あそこで でんわを ＿＿。」', r: 'A: "Yamada-san wa doko desu ka." B: "Asoko de denwa o ___."', en: 'A: "Where is Yamada?" B: "Over there, on the phone."', options: ['して います', 'しません', 'しましょう', 'して ください'] },

  { type: 'order', grammar: g('koto-ga-dekimasu'), ja: 'わたしは ◇ できます。', r: 'Watashi wa ◇ dekimasu.', en: 'I can read kanji.', order: ['かんじを', 'よむ', 'こと', 'が'], orderR: ['kanji o', 'yomu', 'koto', 'ga'] },
  { type: 'order', grammar: g('clause-noun'), ja: 'あの ◇ やまださんです。', r: 'Ano ◇ Yamada-san desu.', en: 'That person wearing glasses is Yamada.', order: ['めがねを', 'かけて', 'いる', 'ひとは'], orderR: ['megane o', 'kakete', 'iru', 'hito wa'] },
  { type: 'order', grammar: g('to-iimashita'), ja: 'せんせいは あした ◇ いいました。', r: 'Sensei wa ashita ◇ iimashita.', en: 'The teacher said there is a test tomorrow.', order: ['テスト', 'が', 'ある', 'と'] },
  { type: 'order', grammar: g('te-mo-ii'), ja: 'ここに ◇ いいですか。', r: 'Koko ni ◇ ii desu ka.', en: 'May I park my car here?', order: ['くるま', 'を', 'とめて', 'も'] },

  { type: 'text', grammar: g('ga-but'), passage: town, gap: 1, options: ['が', 'か', 'の', 'も'] },
  { type: 'text', grammar: g('masu'), passage: town, gap: 2, options: ['きます', 'きません', 'きて ください', 'きませんか'] },
  { type: 'text', grammar: g('te-kara'), passage: town, gap: 3, options: ['して', 'しましょう', 'しなくて', 'しません'] },
  { type: 'text', grammar: g('te-kudasai'), passage: town, gap: 4, options: ['きて ください', 'きました', 'きて います', 'きませんでした'] },

  { type: 'short', passage: memo, ja: 'あしたの かいぎは なんじからですか。', r: 'Ashita no kaigi wa nanji kara desu ka.', en: "What time does tomorrow's meeting start?", options: ['11じ', '10じ', '3じ', '1じ'], optionsR: ['juuichiji', 'juuji', 'sanji', 'ichiji'], optionsEn: ["11 o'clock", "10 o'clock", "3 o'clock", "1 o'clock"] },
  { type: 'short', passage: dictionary, ja: 'あたらしい じしょは どんな じしょですか。', r: 'Atarashii jisho wa donna jisho desu ka.', en: 'What is the new dictionary like?', options: ['ちいさくて、かるいです。', 'おおきくて、おもいです。', 'ちいさくて、おもいです。', 'ことばが おおいです。'], optionsR: ['Chiisakute, karui desu.', 'Ookikute, omoi desu.', 'Chiisakute, omoi desu.', 'Kotoba ga ooi desu.'], optionsEn: ['Small and light', 'Big and heavy', 'Small and heavy', 'It has many words'] },
  { type: 'medium', passage: job, ja: 'はじめの ひ、どうして たいへんでしたか。', r: 'Hajime no hi, doushite taihen deshita ka.', en: 'Why was the first day hard?', options: ['にほんごが わかりませんでしたから', 'みせの ひとが しんせつじゃ ありませんでしたから', 'みせが とおかったですから', 'りょうりが おいしくなかったですから'], optionsR: ['Nihongo ga wakarimasen deshita kara', 'Mise no hito ga shinsetsu ja arimasen deshita kara', 'Mise ga tookatta desu kara', 'Ryouri ga oishikunakatta desu kara'], optionsEn: ['Because the writer did not understand the Japanese', 'Because the people at the restaurant were not kind', 'Because the restaurant was far away', 'Because the food was not good'] },
  { type: 'medium', passage: job, ja: 'この ひとは アルバイトの おかねで なにを したいですか。', r: 'Kono hito wa arubaito no okane de nani o shitai desu ka.', en: 'What does this person want to do with the money from the job?', options: ['りょこうを したいです。', 'レストランで たべたいです。', 'にほんごを ならいたいです。', 'くるまを かいたいです。'], optionsR: ['Ryokou o shitai desu.', 'Resutoran de tabetai desu.', 'Nihongo o naraitai desu.', 'Kuruma o kaitai desu.'], optionsEn: ['Travel', 'Eat at a restaurant', 'Learn Japanese', 'Buy a car'] },
  { type: 'notice', passage: classes, ja: 'リナさんは どようびに ならいたいです。おかねは 1,500えんまでです。どの きょうしつが いいですか。', r: 'Rina-san wa doyoubi ni naraitai desu. Okane wa sengohyaku-en made desu. Dono kyoushitsu ga ii desu ka.', en: 'Lina wants to take a class on Saturday and can pay up to 1,500 yen. Which class is good?', options: ['しゃしん', 'りょうり', 'ダンス', 'うた'], optionsEn: ['Photography', 'Cooking', 'Dance', 'Singing'] },
];
