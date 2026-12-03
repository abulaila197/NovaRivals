import { voice } from './make';

/** Bloop: sleepy chill blob from space, slow talker, says "bloop". */
export default voice({
  en: {
    taunt: ['Mmm... you\'re slower than me. And I\'m sleepy.', 'Relax... you lost already.', 'Bloop. That\'s the sound of you losing.'],
    win: ['Bloop. Told you. Goodnight.', 'Didn\'t even wake up for that.', 'Chill always wins.'],
    lose: ['Hm. I was dreaming anyway.', 'You woke me up for this?', 'Okay... you\'re quick. Zzz.'],
    team: ['Let\'s float through this together.', 'You do the fast part, okay?', 'Calm minds, quick hands.'],
    teamEnd: ['Nice... now we nap.', 'Good team. Very relaxing.', 'Bloop of approval.'],
    cutin: {
      first: ['Bloop... oh. Is this your spot? Comfy.', 'I floated in by mistake. Staying though.', 'Hi... I\'m {n}... I nap here now.', 'Your board looked like a nice pillow.', 'Shh... I\'m new. Bloop.', 'I followed a snack smell. It was you.', 'Bloop... I rolled in. Can\'t roll out now.', 'Hi... I\'m {n}... five more minutes here.', 'So quiet here. Perfect nap spot. Bloop.', 'I didn\'t plan to come. I just... floated.'],
      revenge: ['You beat me... I dreamed about it. Bloop.', 'I woke up just to win this one.', 'Last time I was half asleep. Now... a third.', 'Revenge... after a tiny nap.', 'I remember you. Slowly, but I do.', 'Bloop. That means rematch.'],
      tease: ['Mmm... you again. You lost to a sleepy blob.', 'I beat you yawning. Remember?', 'Still sad? Have a snack.', 'Back for another slow loss?', 'I won in my sleep. Literally.', 'Bloop... the winner says hi.'],
      long: ['Mmm... was I asleep that long? You grew.', 'Long nap... nice to see you.', 'You left... I napped... you\'re back.', 'Wow, your level. I slept through it.', 'Bloop... welcome home.', 'It\'s been ages. Or one nap. Same thing.', 'Bloop... you\'re back. I slept the whole time.', 'Oh... hi again. Was I dreaming of you?'],
      milestone: ['Big level... that\'s worth waking up for.', 'Bloop! Party... then nap.', 'So many levels. I\'m tired just looking.', 'Congrats... here\'s a little trouble.', 'Big number. Slow clap. Bloop.', 'You worked so hard. Let me mess it up.'],
    },
    talks: [
      ['Bloop... oh, hi. Let\'s do this fast, I wanna nap.', [
        ['Nap after you lose.', 'Losing is tiring. So... no.', ['Then wake up!', 'Mmm... five more minutes.'], ['Fair enough.', 'See? We get along. Bloop.']],
        ['Sleep now, I\'ll win.', 'I can win while sleeping.', ['Prove it.', 'Zzz... see? Already ahead.'], ['That\'s scary.', 'Shh. Scary is too loud.']],
        ['You\'re so slow.', 'Slow outside... fast inside.', ['Inside where?', 'Deep in the jelly.'], ['Show me the inside.', 'Okay... watch closely. Bloop.']],
      ]],
      ['Why is everyone so loud? Bloop.', [
        ['I\'m not loud!', 'You used an exclamation mark.', ['Sorry.', 'Forgiven. Quietly.'], ['Deal with it!', 'Ugh. Now I have to win.']],
        ['Calm down, blob.', 'I am the calmest thing ever.', ['Calm and losing.', 'Calm and winning. Big difference.'], ['Teach me calm.', 'Step one: breathe. Step two: lose.']],
        ['Wanna whisper-play?', 'Ooh... yes. Best idea today.', ['Shhh... go.', 'Shhh... you\'re going down.'], ['Okay, fun\'s over.', 'Wait, no! I liked it.']],
      ]],
      ['I float, I solve, I win. Simple.', [
        ['I walk and still win.', 'Walking? So much work.', ['That\'s called effort.', 'Never heard of it. Bloop.'], ['Floating is lazy.', 'Lazy is a skill.']],
        ['Teach me to float.', 'Step one: be a blob.', ['Can\'t do that.', 'Then you can\'t win either.'], ['I\'ll try.', 'Good. Wobble a little.']],
        ['Too simple for me.', 'Simple is hard. Mmm. Deep.', ['That\'s not deep.', 'It is for a blob.'], ['Wow. Deep.', 'Thank you. I\'ll nap now.']],
      ]],
      ['Shh... the board is sleeping. Don\'t wake it.', [
        ['I\'ll wake it up!', 'Noo... it gets cranky.', ['Cranky like you?', 'I\'m not cranky. I\'m chill. Bloop.'], ['I\'ll be gentle.', 'Good human. Gentle wins.']],
        ['Boards don\'t sleep.', 'Mine do. Lucky boards.', ['That\'s silly.', 'Silly is my second job.'], ['Lucky indeed.', 'Right? Now hush and play.']],
        ['Then we play quietly.', 'Finally. Someone gets it.', ['Of course.', 'You can stay. Bloop.'], ['But I\'ll still win.', 'Quietly losing is okay too.']],
      ]],
      ['Is it snack time? Every time is snack time.', [
        ['Win first, snack later.', 'Or snack first. Then nap.', ['Then you lose.', 'Worth it. Bloop.'], ['Snack, nap, play?', 'You understand life.']],
        ['I brought snacks.', 'Best rival ever. Still winning.', ['Then share the win.', 'I share snacks. Not wins.'], ['Fair enough.', 'Mmm. Crunchy. Let\'s go.']],
        ['No snacks here.', 'Then why are we here...', ['To play!', 'Fine. Hungry blob mode.'], ['To lose.', 'Rude. Now I\'m awake.']],
      ]],
      ['Bloop bloop. Translation: you\'re in trouble.', [
        ['Translate this: no.', 'Bloop. That means "yes".', ['It doesn\'t!', 'It does in blob.'], ['Okay, yes.', 'See? Easy language.']],
        ['Teach me blob.', 'Lesson one: bloop.', ['Bloop.', 'Perfect accent. Still losing.'], ['That\'s all?', 'It\'s a short language.']],
        ['Trouble for you.', 'Bloop? Bloop bloop.', ['Meaning?', '"We\'ll see." But slower.'], ['Whatever.', 'Also a word in blob.']],
      ]],
    ],
  },
  ar: {
    taunt: ['ببطء... وبرضه أسرع منك.', 'بلوب... بطّل تزن.', 'نام شوية وإنت هتلحق.', 'إيه الدوشة دي؟ خلص.'],
    win: ['بلوب... كسبت وأنا نايم.', 'هأكل وأنام بقى.', 'كانت سهلة... وأنا كسلان.', 'متزعلش... خد بسكوت.'],
    lose: ['خسرت؟ عادي... هنام.', 'صحّوني لما يبقى في ماتش تاني.', 'إنت سريع... ده متعب.', 'بلوب... مش مهم.'],
    team: ['إحنا فريق؟ تمام... بالراحة.', 'إنت اجري وأنا أطفو.', 'بلوب... جاهز تقريبًا.'],
    teamEnd: ['عملناها... دلوقتي نوم.', 'فريق حلو... وهادي.', 'بلوب بلوب... مبسوط.'],
    cutin: {
      first: ['بلوب... هو ده مكانك؟ طري ومريح.', 'طفيت هنا بالغلط... بس هقعد.', 'أنا {n}... وهنام هنا من النهارده.', 'البورد بتاعتك شكلها مخدة حلوة.', 'شششش... أنا جديد.', 'شميت ريحة أكل... طلعت إنت.', 'بلوب... اتدحرجت لحد هنا ومش قادر أقوم.', 'أهلًا... أنا {n}... هريّح هنا شوية.', 'المكان هادي... ينفع أنام فيه. بلوب.', 'مكنتش ناوي آجي... أنا بس طفيت لحد هنا.'],
      revenge: ['غلبتني... حلمت بيها كمان.', 'صحيت مخصوص عشان دي.', 'المرة اللي فاتت كنت نص نايم.', 'هاخد حقي... بعد غفوة صغيرة.', 'فاكرك... ببطء، بس فاكرك.', 'بلوب... يعني ريماتش.'],
      tease: ['إنت تاني؟ خسرت من واحد نايم.', 'غلبتك وأنا بتاوب، فاكر؟', 'لسه زعلان؟ خد ساندوتش.', 'جاي تخسر بالبطيء تاني؟', 'كسبتك وأنا نايم... حرفيًا.', 'الكسبان بيسلم عليك... بلوب.'],
      long: ['هو أنا نمت كل ده؟ إنت كبرت.', 'غفوة طويلة... بس وحشتني.', 'إنت مشيت... أنا نمت... إنت رجعت.', 'مستواك طلع وأنا نايم.', 'بلوب... أهلًا بيك تاني.', 'بقالنا كتير... أو غفوة واحدة. نفس الحاجة.', 'بلوب... رجعت؟ أنا كنت نايم من ساعتها.', 'إيه ده... إنت تاني؟ كنت بحلم بيك ولا إيه؟'],
      milestone: ['مستوى كبير... يستاهل أصحى عشانه.', 'بلوب! حفلة... وبعدين نوم.', 'كل المستويات دي؟ تعبت وأنا ببص.', 'مبروك... خد شوية لخبطة.', 'رقم كبير... تصقيف بطيء.', 'تعبت أوي... سيبني أبوظها شوية.'],
    },
    talks: [
      ['بلوب... أهلًا. بسرعة عشان عايز أنام.', [
        ['نام دلوقتي.', 'مينفعش... لازم أكسب الأول.', ['هتنام خسران.', 'النوم حلو في الحالتين.'], ['اكسب نايم.', 'بعملها كتير.']],
        ['مش هتنام النهارده.', 'إنت شرير... بلوب.', ['آه.', 'طيب... هكسب بزعل.'], ['بهزر.', 'الحمد لله... ونمت.']],
        ['هخلص عليك بسرعة.', 'أحسن... عشان أنام بدري.', ['إنت مش فارق معاك؟', 'فارق... بس النوم أهم.'], ['ماشي يا كسلان.', 'كسلان وكسبان.']],
      ]],
      ['ليه كله بيزعق كده؟', [
        ['أنا مش بزعق.', 'صوت أفكارك عالي.', ['أفكاري هادية.', 'لأ... بتعمل دوشة.'], ['ده تركيز.', 'التركيز بيوجع ودني.']],
        ['ده حماس.', 'الحماس متعب... جربت الهدوء؟', ['مش بحبه.', 'يبقى هتخسر بحماس.'], ['هجرب.', 'شاطر... كده أحسن.']],
        ['عشان إنت بطيء.', 'بطيء بس واصل.', ['واصل امتى؟', 'لما أوصل.'], ['هسبقك.', 'جرّب... أنا مستني.']],
      ]],
      ['بطفو... بحل... بكسب. بسيطة.', [
        ['وأنا بجري.', 'الجري ملوش لازمة.', ['ليه؟', 'عشان الطفو أسهل.'], ['هتشوف.', 'هشوف... لو صحيت.']],
        ['علمني أطفو.', 'خد نفس... وفكّها.', ['وبعدين؟', 'وبعدين اخسر بهدوء.'], ['مش نافع.', 'عشان لسه متوتر.']],
        ['بسيطة عليك.', 'كل حاجة بسيطة لو مش مستعجل.', ['أنا مستعجل.', 'باين... وده غلط.'], ['ماشي يا حكيم.', 'حكيم ونعسان.']],
      ]],
      ['شششش... البورد نايمة. متصحيهاش.', [
        ['هصحيها.', 'لأ! هتزعل وهتصعب.', ['مش هتصعب.', 'هتشوف... بلوب.'], ['ماشي، بالراحة.', 'كده... بالراحة خالص.']],
        ['البورد مش بتنام.', 'كل حاجة بتنام لو حبيتها.', ['ده كلام غريب.', 'أنا غريب... عادي.'], ['حبيتها.', 'شوفت؟ نامت.']],
        ['إنت اللي نايم.', 'وبكسب برضه.', ['محظوظ.', 'لأ... مرتاح.'], ['صحصح.', 'لما أخلص.']],
      ]],
      ['هو وقت الأكل؟ كل وقت وقت أكل.', [
        ['لأ، وقت اللعب.', 'اللعب بيجوّع... يبقى أكل.', ['بعد الماتش.', 'ماشي... بس بسرعة.'], ['دايمًا جعان؟', 'دايمًا.']],
        ['معايا شيبسي.', 'بجد؟ أنا معاك للآخر.', ['هتسيبني أكسب؟', 'لأ... بس هحبك.'], ['مش هديك.', 'يبقى هكسبك وأنا جعان.']],
        ['كل وخلاص.', 'أكلت... دلوقتي نعسان.', ['يبقى خسرت.', 'لأ... أنا بكسب وأنا نعسان.'], ['صحصح بقى.', 'بلوب... حاضر.']],
      ]],
      ['بلوب بلوب. يعني إنت في مشكلة.', [
        ['مشكلة إيه؟', 'إني هكسب... بالبطيء.', ['بالبطيء؟', 'عشان الوجع يطول.'], ['مش خايف.', 'المفروض تخاف شوية.']],
        ['ترجم تاني.', 'بلوب... يعني تاني مشكلة.', ['مش فاهم.', 'عادي... محدش بيفهم.'], ['خلاص فهمت.', 'شاطر... يلا بقى.']],
        ['إنت اللي في مشكلة.', 'أنا؟ أنا مرتاح خالص.', ['هتتعب.', 'التعب مش بيعرف عنواني.'], ['هنشوف.', 'هنشوف... بعد غفوة.']],
      ]],
    ],
  },
});
