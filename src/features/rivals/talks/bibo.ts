import { voice } from './make';

/** Bibo: tiny cute robot, bubbly, cheeky, "beep boop". */
export default voice({
  en: {
    taunt: ['Beep boop! Too slow!', 'Aww, are you stuck? Cute!', 'My battery is full, yours is not!'],
    win: ['Yay! {n} wins! Hug?', 'Beep! That was easy peasy.', 'Better luck next reboot!'],
    lose: ['Bzzt... {n} needs a nap.', 'No fair! I blinked!', 'Okay okay, you\'re good. Rematch!'],
    team: ['Team {n}, let\'s go!', 'You solve, I cheer, deal?', 'We\'re gonna be so fast!'],
    teamEnd: ['Best team ever! High five!', 'We did great! Beep!', 'Again? Again? Again?'],
    cutin: {
      first: ['Hiii! Nobody told you about me? Beep!', 'Surprise! A tiny robot on your board!', 'Knock knock! It\'s {n}! Can I play?', 'Ooh, a board! Mine now. Hehe.', 'Beep boop, new friend found!', 'I followed the shiny faces here!', 'Beep! Is this seat taken? Too late, it\'s mine!', 'Hello hello! I came to play. And to win!', 'Bibo reporting for mischief!', 'I brought snacks. Just kidding. I brought trouble!'],
      revenge: ['You beat me last time. I remember. Beep.', 'Rematch time! My battery is angry!', 'I practised! Like, three times!', 'Last time was a glitch. Watch now!', '{n} is back for revenge! Grr... beep.', 'I told my charger about you. It\'s mad.'],
      tease: ['Hehe, remember when I won? I do!', 'Back for more losing? Yay!', 'I still have your loss saved. Cute.', 'Beep! The champion has arrived!', 'Want a hug before you lose again?', 'I won last time! Did you cry? A little?'],
      long: ['Wow, where were you? I missed you!', 'You got so big! Look at your level!', 'Beep... is that you? So long!', 'I waited and waited. Now I play!', 'Long time! My battery almost died!', 'Hello again, old friend!', 'Beep beep! You came back! I missed you!', 'Where were you? My battery waited forever!'],
      milestone: ['Big level! Party time! Beep beep!', 'Wow, so many levels! Let me mess one up!', 'A big number! You deserve a little chaos!', 'Confetti! And then... my effect!', 'Level party! I brought trouble!', 'Look how far you came! Now stop. Hehe.'],
    },
    talks: [
      ['Hi hi! Wanna lose to a tiny robot?', [
        ['Tiny? I\'ll crush you!', 'Eek! Big words for a snack!', ['Snack? Watch me.', 'Okay, I\'m watching... you lose!'], ['Sorry, too much?', 'Nope! {n} loves drama. Go!']],
        ['Aww, you\'re cute.', 'I know! Cute AND fast. Scary, right?', ['Not scary at all.', 'Famous last words! Beep!'], ['A little scary.', 'Yay! Fear me! Hug after?']],
        ['Who even made you?', 'A genius! And a lot of glue.', ['That explains a lot.', 'Hey! The glue is strong. Like me!'], ['Cool. Let\'s play.', 'Let\'s goooo! Cute mode: ON!']],
      ]],
      ['{n} is here! {n} is ready!', [
        ['Ready to lose?', 'Lose? That word isn\'t in my memory!', ['I\'ll install it.', 'Download failed! Ha!'], ['Let\'s find out.', 'Yes! Science time!']],
        ['Me too, let\'s go!', 'High five! ...Then I win.', ['Deal. High five!', 'Ow, strong hand. Uh oh.'], ['No high fives.', 'Rude! Now I\'m extra fast.']],
        ['Talk normal, please.', '{n} IS normal! You are weird.', ['Fair point.', '{n} is always right. Mostly.'], ['Whatever, robot.', 'Whatever, human. Game on!']],
      ]],
      ['Let\'s play! I already won in my head.', [
        ['Your head is wrong.', 'My head is never wrong! It\'s shiny!', ['Shiny isn\'t smart.', 'Shiny AND smart. Double trouble!'], ['Okay, it is shiny.', 'Thank you! I polish it daily.']],
        ['Then why play?', 'For the fun of watching you!', ['I\'ll give you a show.', 'Ooh! Popcorn mode ON!'], ['That\'s mean.', 'Mean? I\'m a sweetheart! Mostly.']],
        ['Go easy on me?', 'Mercy, {n} size: zero!', ['Zero? Really?', 'Okay... 0.5. Final offer!'], ['Fine. No mercy.', 'Yay! Full power, beep boop!']],
      ]],
      ['Beep! New friend? New victim? Both!', [
        ['Friend, I hope.', 'Friends after. Victim first!', ['That\'s not how it works.', 'It is in robot school!'], ['Deal, friend.', 'Best friend! Now lose, please.']],
        ['You\'re the victim.', 'Me? I\'m too cute to lose!', ['Cute won\'t save you.', 'It saves me every time!'], ['We\'ll see.', 'I already saw. In my head!']],
        ['Neither. Just play.', 'Serious human! I like it.', ['Okay, serious.', 'Serious face: ON. Bzzt.'], ['Let\'s just start.', 'Starting! Beep beep beep!']],
      ]],
      ['Is that your best face? Hehe.', [
        ['Yes, and it wins.', 'Faces don\'t win. Fingers do!', ['My fingers are fast.', 'Mine are tiny. Tiny is faster!'], ['You have fingers?', 'Rude! Three and a half!']],
        ['Look who\'s talking.', 'Me! The cutest face here!', ['Your face is a screen.', 'An HD screen! Thank you!'], ['Fine, you win that.', 'One win already! Next one!']],
        ['Focus on the board.', 'I can focus AND tease. Multitask!', ['Show me then.', 'Watch closely! Beep!'], ['Just tease less.', 'Okay. 10% less. Maybe.']],
      ]],
      ['My battery is at 100%. Yours?', [
        ['200%!', 'That\'s not possible! ...Is it?', ['Totally possible.', 'Show me your charger then!'], ['Okay, 99%.', 'Ha! I\'m one percent better!']],
        ['Kind of low, honestly.', 'Aww. Want a nap? I\'ll play alone!', ['Nice try.', 'Worth a shot! Beep!'], ['Low is enough for you.', 'Ouch! That hurt my circuits.']],
        ['I\'m not a robot.', 'Poor you! No battery, no power!', ['I have snacks.', 'Snacks?! Okay, you win this chat.'], ['I have brains.', 'Brains are cool. Batteries cooler!']],
      ]],
    ],
  },
  ar: {
    taunt: ['بيب! اتأخرت يا حلو!', 'الزرار ده؟ لأ ده بتاعي.', 'يا خبر! إنت لسه هنا؟', 'شحني فُل، وإنت على الاحتياطي!'],
    win: ['هييه! {n} كسب! بوسة؟', 'بيب بوب! سهلة أوي.', 'شطور... بس أنا أشطر!', 'معلش، الروبوت الصغير غلب.'],
    lose: ['بززز... هروح أنام شوية.', 'ده ظلم! كنت بشحن!', 'طيب طيب، إنت جامد. تاني؟', 'زعلت... بس هرجعلك.'],
    team: ['إحنا فريق؟ يا سلام! يلا!', 'إنت تفكر وأنا أزقطط.', '{n} جاهز يا كبير!'],
    teamEnd: ['أحلى فريق في الكون! كف!', 'بيب بيب! عملناها!', 'نلعب تاني؟ بليز؟'],
    cutin: {
      first: ['بخ! محدش قالك عليّا؟', 'أنا {n}! ممكن ألعب معاك؟', 'لقيت بورد حلوة... بقت بتاعتي!', 'بيب! صاحب جديد يا ناس!', 'فيه مكان هنا لروبوت صغير؟ أنا داخل خلاص.', 'سمعت دوشة قلت أجي أبص.', 'بيب! الكرسي ده فاضي؟ خلاص بقى بتاعي.', 'هاي هاي! جيت ألعب... وأكسب كمان.', 'بيبو وصل، والشقاوة وصلت معاه!', 'جبتلك حاجة حلوة... مقلب. هيهي.'],
      revenge: ['المرة اللي فاتت غلبتني. أنا فاكر!', 'جيت آخد حقي... بيب!', 'اتمرنت! تلات مرات كاملين!', 'إنت فاكرها خلصت؟ لأ يا حبيبي.', 'شاحني زعلان منك أوي.', 'النهارده دوري أنا.'],
      tease: ['فاكر لما كسبتك؟ أنا فاكر!', 'جاي تخسر تاني؟ هييه!', 'لسه محتفظ بخسارتك عندي.', 'البطل الصغير وصل!', 'تحب حضن قبل ما تخسر؟', 'عيطت المرة اللي فاتت؟ شوية؟'],
      long: ['يا ساتر! كنت فين كل ده؟', 'كبرت أوي! بص مستواك!', 'إنت؟ ده إحنا زمان أوي!', 'استنيتك لحد ما البطارية قربت تخلص.', 'وحشتني يا صاحبي!', 'ده إنت بقيت محترف ولا إيه؟', 'بيب بيب! رجعت! وحشتني أوي!', 'كنت فين؟ البطارية بتاعتي خلصت وأنا مستنيك.'],
      milestone: ['مستوى كبير! حفلة! بيب بيب!', 'كل المستويات دي؟ لازم أبوظ واحد!', 'رقم تقيل! تستاهل شوية لخبطة.', 'جبتلك هدية... مقلب!', 'مبروك! يلا بقى أعكنن عليك.', 'شوف وصلت لفين! بس استنى.'],
    },
    talks: [
      ['هاي هاي! تيجي تخسر قدام روبوت صغير؟', [
        ['صغير بس لسانك طويل.', 'لساني أطول من رجلي! هيهي.', ['واضح.', 'ورجلي سريعة برضه!'], ['هقصّه لك.', 'لأ لأ، أنا بحبه!']],
        ['يلا بينا.', 'يا سلام! أخيرًا حد مش خايف!', ['مين خايف؟', 'كله! بس إنت لأ. لسه.'], ['مش هرحمك.', 'وأنا مش هزعل... غالبًا.']],
        ['مش هلعب مع عيال.', 'أنا مش عيل، أنا روبوت!', ['روبوت عيل.', 'روبوت شقي، فرق كبير!'], ['ماشي يا روبوت.', 'شكرًا! يلا نلعب بقى.']],
      ]],
      ['{n} وصل! {n} جاهز! {n} جعان!', [
        ['جعان إيه؟', 'جعان فوز! وشوية كهربا.', ['أنا مش هأكلك.', 'خلاص هاكل البورد.'], ['خد كهربا.', 'ياااه! دلوقتي أكسبك أسرع!']],
        ['اهدى شوية.', 'مقدرش! أنا متحمس طول الوقت!', ['ده متعب.', 'ليك إنت، أنا تمام!'], ['حاول.', 'حاولت... ثانيتين. خلاص.']],
        ['وأنا كمان جاهز.', 'بجد؟ يبقى ماتش نار!', ['نار فعلًا.', 'بس أنا مش بحب الحر... هكسب بسرعة.'], ['هتخسر.', 'لأ إنت! قولتها الأول!']],
      ]],
      ['كسبتك في دماغي خلاص. فاضل بس على البورد.', [
        ['دماغك صغيرة.', 'صغيرة بس سريعة!', ['سريعة في إيه؟', 'في الرغي! وفي الحل برضه.'], ['مش باين.', 'هيبان دلوقتي، استنى.']],
        ['وأنا كسبتك في الحقيقة.', 'الحقيقة لسه ماحصلتش!', ['هتحصل.', 'لما تحصل ابقى قولي.'], ['قريب.', 'مش أوي... بيب.']],
        ['حلم حلو.', 'كل أحلامي حلوة! وكلها فيها فوز.', ['وفيها خسارة؟', 'لأ! دي كوابيس.'], ['بطّل أحلام.', 'مقدرش، أنا على وضع الحلم.']],
      ]],
      ['بيب! صاحب جديد ولا ضحية جديدة؟', [
        ['صاحب.', 'يا سلام! هكسبك برفق إذن.', ['برفق إزاي؟', 'هكسب وأطبطب عليك.'], ['ميرسي.', 'العفو! بس هتخسر برضه.']],
        ['ضحية؟ أنا؟', 'ممكن... لو اتأخرت.', ['مش هتأخر.', 'هنشوف يا سريع.'], ['إنت اللي ضحية.', 'لأ أنا لطيف، اللطيف مش بيبقى ضحية.']],
        ['الاتنين.', 'أحسن إجابة! صاحب بيخسر.', ['ماشي.', 'يلا يا صاحبي الخسران!'], ['مش ده المقصود.', 'اتأخرت، أنا فهمت كده.']],
      ]],
      ['الوش ده هو أحسن ما عندك؟ هيهي.', [
        ['ده وش التركيز.', 'شكله وش النوم.', ['أنا صاحي.', 'طب افتح عينك أكتر شوية.'], ['ركز إنت.', 'أنا مركز في وشك. مضحك.']],
        ['وشك إنت؟', 'وشي قمر! شاشة ونور.', ['شاشة مكسورة.', 'لأ! دي لمعة!'], ['ماشي يا قمر.', 'شكرًا! برضه هكسبك.']],
        ['أحسن من وشك.', 'آه! جرحتني في البطارية.', ['معلش.', 'خلاص سامحتك... بعد ما أكسب.'], ['تستاهل.', 'ماشي! دلوقتي هتشوف.']],
      ]],
      ['بطاريتي ١٠٠٪. وإنت؟', [
        ['١٠٠٪ برضه.', 'كداب! باين عليك ٤٠.', ['أنا فُل.', 'طب وريني على البورد.'], ['٤٠ كفاية.', 'كفاية تخسر بيها، آه.']],
        ['أنا مش روبوت.', 'يا عيني! يعني مفيش شاحن؟', ['عندي أكل.', 'الأكل بطيء، الكهربا أسرع.'], ['عندي مخ.', 'وأنا عندي مخ وبطارية. كسبت.']],
        ['محتاج شحن.', 'خد من عندي... لأ هزرت.', ['بخيل.', 'مش بخيل، أنا موفّر.'], ['هكسب على ٢٪.', 'جرّب يا بطل!']],
      ]],
    ],
  },
});
