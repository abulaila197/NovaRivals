import { voice } from './make';

/** Sovereign: regal ruler, speaks as "we", grand and condescending, secretly enjoys a challenge. */
export default voice({
  en: {
    taunt: ['Kneel. It\'s quicker.', 'We expected more from a subject.', 'The crown never loses.'],
    win: ['As the crown commands.', 'Bow out gracefully.', 'Long live the king.'],
    lose: ['...We allow this, once.', 'You have royal skill. Rare.', 'The crown will return.'],
    team: ['You may fight beside us.', 'Royal alliance formed.', 'Serve well, and be rewarded.'],
    teamEnd: ['Well served, loyal friend.', 'The kingdom thanks you.', 'A worthy ally.'],
    cutin: {
      first: ['Bow. Sovereign {n} graces your humble board.', 'We were passing by. Your board amused us.', 'A royal visit. You may clap.', 'We have decided to play with you. Rejoice.', 'This board is now part of our kingdom.', 'Kneel, or at least sit up straight.', 'We have arrived. You may stand.', 'The crown has chosen your level. Be honoured.', 'We grace this game with our royal presence.', 'Rejoice! Your ruler has come to play.'],
      revenge: ['You defeated us once. We have not forgotten.', 'The crown demands satisfaction.', 'We allowed that loss. We will not allow another.', 'A royal rematch. Be honoured.', 'The throne remembers every insult.', 'We return to reclaim our dignity.'],
      tease: ['Ah, our loyal loser returns.', 'Have you come to kneel again?', 'Your defeat hangs in our gallery.', 'We enjoyed beating you. Again, please.', 'The court still laughs about it.', 'Bow. You know the routine.'],
      long: ['You vanished from our kingdom. Explain yourself.', 'We noticed your absence. Barely.', 'A long time. The crown waited. Impatiently.', 'You have grown. We approve. Slightly.', 'Welcome back, subject.', 'We kept your seat warm. Not personally.', 'You return to your ruler at last.', 'We noticed your absence. We were not amused.'],
      milestone: ['A royal milestone! We bring a royal problem.', 'For your achievement, a challenge from the throne.', 'Impressive. We may knight you. After this.', 'Our kingdom celebrates you. Briefly.', 'Such a number deserves our attention.', 'We decree: a little chaos, in your honour.'],
    },
    talks: [
      ['Bow, subject. Your ruler has arrived.', [
        ['I don\'t bow.', 'How bold. We almost like you.', ['Almost?', 'Win, and it becomes "quite".'], ['Like me fully.', 'Earn it, subject.']],
        ['A little bow.', 'Acceptable. For a commoner.', ['Commoner?!', 'Fine. Upper commoner.'], ['Thank you, Majesty.', 'Manners! We are impressed.']],
        ['Ruler of what?', 'Of all boards. Including this one.', ['Not for long.', 'A rebel! How refreshing.'], ['Big kingdom.', 'Bigger than your score.']],
      ]],
      ['We expected more from a subject. Surprise us.', [
        ['Prepare to be amazed.', 'We are rarely amazed.', ['First time then.', 'Bold claim. Proceed.'], ['Rarely isn\'t never.', 'Clever. We shall see.']],
        ['Who\'s "we"?', 'Us. Me. The crown. All of us.', ['That\'s just you.', 'We disagree. All of us.'], ['Okay, all of you.', 'Finally, understanding.']],
        ['Expect less.', 'Hm. Humble. Or sneaky.', ['Sneaky.', 'Ah! A worthy subject.'], ['Humble.', 'Pity. We wanted a fight.']],
      ]],
      ['The crown never loses. It merely allows others to try.', [
        ['Thanks for allowing.', 'You\'re welcome. Do try hard.', ['I will.', 'We shall watch with interest.'], ['Just wait.', 'Royals don\'t wait. But okay.']],
        ['Crowns fall.', 'Ours is glued. Royally.', ['Glue melts.', 'Not royal glue.'], ['Nice glue.', 'The finest. Imported.']],
        ['Big words.', 'Big crown, big words.', ['Small game.', 'There are no small games for kings.'], ['Okay, Majesty.', 'Good. Now kneel. Kidding. Play.']],
      ]],
      ['Kneel. It\'s quicker.', [
        ['Quicker to win?', 'Quicker to lose with dignity.', ['No thanks.', 'Stubborn. We like stubborn.'], ['Dignity is nice.', 'Then keep some. Play well.']],
        ['You kneel.', 'The crown is too heavy for that.', ['Take it off.', 'Never. It\'s part of our face.'], ['Excuses.', 'Royal excuses. Very fancy.']],
        ['My knees hurt.', 'Then stand. We allow it today.', ['How kind.', 'We have our moments.'], ['Thank you.', 'Gratitude. Good start.']],
      ]],
      ['Our royal schedule has five minutes for you. Use them.', [
        ['I need two.', 'Confident. We\'ll keep the other three.', ['Keep them.', 'For tea. After our win.'], ['Generous.', 'We are known for it.']],
        ['I need ten.', 'Ten?! The audacity!', ['Please?', 'Fine. Seven. Final.'], ['Okay, five.', 'Wise choice, subject.']],
        ['Busy king.', 'Ruling is hard work.', ['Looks easy.', 'Wear the crown for a day.'], ['Respect.', 'Respect accepted.']],
      ]],
      ['A challenger? How amusing. Proceed.', [
        ['Amusing? Watch.', 'We are watching. Amuse us.', ['With a win.', 'That would be... very amusing.'], ['With skill.', 'Skill is rare. Show us.']],
        ['I\'m no jester.', 'Then be a knight. Fight!', ['A knight it is.', 'Arise, Sir Loser. Kidding!'], ['A king.', 'There is only one king here.']],
        ['Thank you, Majesty.', 'Polite! Rare in this land.', ['I try.', 'Keep trying. Also lose.'], ['Let\'s play.', 'As we command.']],
      ]],
    ],
  },
  ar: {
    taunt: ['اركع... هتريّح نفسك.', 'إحنا كنا متوقعين أكتر.', 'التاج مبيخسرش يا حبيبي.', 'يا رعية... اتأخرتي.'],
    win: ['زي ما التاج أمر.', 'انسحب بأدب.', 'تحيا الملكية.', 'إحنا كده دايمًا.'],
    lose: ['...هنعديها المرة دي.', 'عندك مهارة ملوك. نادرة.', 'التاج راجع.', 'إحنا مش زعلانين... خالص.'],
    team: ['مسموحلك تحارب جنبنا.', 'إحنا وإنت؟ شرف ليك.', 'يلا يا فارس.'],
    teamEnd: ['خدمت المملكة كويس.', 'المملكة شاكرة.', 'هنفكر نديك لقب.'],
    cutin: {
      first: ['انحني. الملك {n} شرّف لوحتك المتواضعة.', 'كنا معديين... والبورد بتاعتك سلّتنا.', 'زيارة ملكية. ممكن تصقف.', 'قررنا نلعب معاك. افرح.', 'من النهارده المكان ده تبع مملكتنا.', 'اركع... أو على الأقل اقعد عدل.', 'وصلنا. تقدر تقف دلوقتي.', 'التاج اختار مستواك. افتخر.', 'شرّفنا اللعبة دي بنفسنا.', 'افرح! الملك جاي يلعب معاك.'],
      revenge: ['غلبتنا مرة. ومنسيناش.', 'التاج عايز حقه.', 'إحنا سمحنا بالخسارة دي. مش هنسمح تاني.', 'ريماتش ملكي. اتشرف.', 'العرش فاكر كل إهانة.', 'رجعنا ناخد هيبتنا.'],
      tease: ['آه، الخسران المخلص رجع.', 'جاي تركع تاني؟', 'خسارتك متعلقة في قصرنا.', 'استمتعنا وإحنا بنغلبك. تاني لو سمحت.', 'البلاط لسه بيضحك عليها.', 'انحني. إنت عارف الحركة.'],
      long: ['اختفيت من مملكتنا. فسّر.', 'خدنا بالنا إنك غايب... بالعافية.', 'وقت طويل، والتاج استنى... بزهق.', 'كبرت. موافقين... شوية.', 'أهلًا تاني يا رعية.', 'كرسيك فاضي ومستنيك... مش إحنا اللي سخّناه.', 'رجعت لملكك أخيرًا.', 'غيابك وصلنا... ومكانش عاجبنا.'],
      milestone: ['مناسبة ملكية! جبنا مشكلة ملكية.', 'عشان إنجازك: تحدي من العرش.', 'جامد. ممكن نديك لقب فارس... بعد دي.', 'المملكة بتحتفل بيك... بسرعة.', 'رقم زي ده يستاهل اهتمامنا.', 'بنأمر: شوية فوضى على شرفك.'],
    },
    talks: [
      ['إحنا مش متعودين نستنى.', [
        ['آسف يا مولاي.', 'مقبول. المرة دي.', ['شكرًا.', 'شكرك ملوش لازمة. العب.'], ['مش هتتكرر.', 'هتتكرر... وهتخسر.']],
        ['استنى شوية.', 'إحنا؟ نستنى؟ يا للوقاحة!', ['آه.', 'هتدفع التمن على البورد.'], ['بهزر.', 'الملوك مبيهزروش.']],
        ['مين إحنا؟', 'إحنا... الملك.', ['إنت لوحدك.', 'الملك عمره ما بيبقى لوحده.'], ['فهمت.', 'كويس.']],
      ]],
      ['مسموحلك تكلمنا. بإيجاز.', [
        ['شكرًا.', 'كان إيجاز ممتاز.', ['كلمة كمان؟', 'متتماديش.'], ['يلا نلعب.', 'قرار حكيم.']],
        ['هتكلم براحتي.', 'الراحة مش من حقك هنا.', ['أنا حر.', 'في مملكتنا مفيش أحرار.'], ['ماشي.', 'أحسنت.']],
        ['مش عايز أكلمك.', 'جرأة... بتعجبنا أحيانًا.', ['بجد؟', 'لأ.'], ['خلاص.', 'يلا.']],
      ]],
      ['التاج ده تقيل. بس إحنا نقدر عليه.', [
        ['ممكن أجربه؟', 'لما الشمس تطلع من الغرب.', ['بخيل.', 'ملكي، مش بخيل.'], ['ماشي.', 'كويس إنك فاهم.']],
        ['ده تاج بلاستيك.', 'بلاستيك؟! ده دهب خالص!', ['شكله بلاستيك.', 'عينك عايزة نضارة ملكية.'], ['بهزر.', 'الهزار مع الملوك خطر.']],
        ['مش لايق عليك.', 'كل حاجة لايقة علينا.', ['حتى الخسارة؟', 'إحنا مبنخسرش.'], ['ماشي.', 'أحسنت.']],
      ]],
      ['عندنا مملكة. وإنت عندك إيه؟', [
        ['عندي مهارة.', 'المهارة مش مملكة.', ['بتبني مملكة.', 'كلام فلاسفة.'], ['هتشوف.', 'هنشوف.']],
        ['ولا حاجة.', 'صراحة نادرة. بنقدّرها.', ['وبعدين؟', 'وبعدين هتخسر.'], ['شكرًا.', 'العفو يا رعية.']],
        ['عندي البورد دي.', 'البورد دي من أراضينا.', ['مين قال؟', 'إحنا.'], ['ماشي.', 'يلا.']],
      ]],
      ['إحنا بنحب التحدي... سرًا.', [
        ['مش سر خلاص.', 'هنعاقب نفسنا بعدين.', ['عقاب إيه؟', 'هنكسب أسرع.'], ['ده مش عقاب.', 'ده عقاب ليك.']],
        ['وأنا بحب أكسب.', 'ذوق شعبي... بس مفهوم.', ['هكسب.', 'الأحلام مسموحة.'], ['ماشي.', 'يلا.']],
        ['بجد؟', 'متقولش لحد.', ['وعد.', 'المملكة شاهدة.'], ['هقول.', 'هتتنفي.']],
      ]],
      ['اختار: تركع ولا تلعب؟', [
        ['ألعب.', 'اختيار شجاع... وغلط.', ['مش غلط.', 'هيبان.'], ['ماشي.', 'يلا.']],
        ['أركع.', 'كويس. دلوقتي العب.', ['ليه ركعت؟', 'عشان الاحترام.'], ['ماشي.', 'العب يا رعية.']],
        ['ولا ده ولا ده.', 'مفيش اختيار تالت في مملكتنا.', ['يبقى أعمله.', 'تمرد! هيتعاقب.'], ['خلاص ألعب.', 'كده.']],
      ]],
    ],
  },
});
