import { voice } from './make';

/** Pixel: retro arcade gamer in sunglasses, 8-bit slang, high scores. */
export default voice({
  en: {
    taunt: ['Noob detected. 8-bit noob.', 'Game over is coming for you.', 'Even my sunglasses play better.'],
    win: ['New high score! Not yours.', 'Insert coin to try again.', 'Flawless victory. Too cool.'],
    lose: ['What?! My controller lagged!', 'Okay, you unlocked respect.', 'Saving... retry incoming.'],
    team: ['Co-op mode unlocked!', 'Two players, one high score.', 'Let\'s speedrun this, partner.'],
    teamEnd: ['GG, partner. Top team.', 'Achievement: best duo.', 'Save file: legends.'],
    cutin: {
      first: ['Player 2 has entered the game!', 'Insert coin... just kidding, I\'m free. Hi!', 'New level found. Time to speedrun it!', 'I\'m {n}. Highest score in this arcade.', 'Bonus stage! I\'m the bonus.', 'Press start for trouble!', 'Player 2 has joined. Press start!', 'New level! High score incoming. Mine.', 'Insert coin? Nah, I play for free.', 'Bonus stage found! The bonus is me.'],
      revenge: ['You beat my high score. Not again.', 'Continue? YES. 10, 9, 8...', 'I studied your moves frame by frame.', 'Last time was a glitch in the cartridge.', 'Second life. Full health.', 'Boss rematch: unlocked.'],
      tease: ['Game over last time, remember?', 'Your name isn\'t on the high score board. Mine is.', 'Want an extra life? You\'ll need it.', 'Same player, same loss?', 'I saved my win to the memory card.', 'Ha! The pixel king returns.'],
      long: ['Whoa, you\'ve been away for 8 bits of time!', 'Long time! Your level went up like a power-up.', 'The arcade missed you.', 'Thought you quit at the title screen!', 'Welcome back, player one.', 'Dusty cartridge, fresh game!', 'Continue? Yes! Player 1 is back!', 'Long pause! Your save file got dusty.'],
      milestone: ['Big level! That deserves a boss fight.', 'Achievement unlocked! Here\'s a challenge.', 'High level, high score, high trouble!', 'Level up fanfare! Now dodge.', 'So many levels! Time for a secret stage.', 'Big number! Let\'s glitch it a bit.'],
    },
    talks: [
      ['Player 2 has entered the game.', [
        ['I\'m Player 1.', 'Cute. I\'m the high score.', ['Not for long.', 'Insert coin to try.'], ['High score, huh?', 'Since 1987. Unbeaten.']],
        ['Press start then.', 'Pressed. You\'re already behind.', ['That\'s cheating.', 'That\'s skill. 8-bit skill.'], ['Let\'s go.', 'Level one: your defeat.']],
        ['Game over, Player 2.', 'We haven\'t even started!', ['Spoiler alert.', 'Ha! Bold. I like bold.'], ['Just warming up.', 'Warm up fast. I don\'t wait.']],
      ]],
      ['These shades? They stay on. Even indoors.', [
        ['You can\'t see then.', 'I see pixels. That\'s enough.', ['See this pixel lose.', 'That\'s you. Low resolution.'], ['Cool trick.', 'Cool is my default setting.']],
        ['Take them off.', 'Never. Too much power.', ['I can handle it.', 'Nobody can. Not even me.'], ['Fine, keep them.', 'Thank you. Respect unlocked.']],
        ['Nice shades.', 'Rare drop. Level 99 boss.', ['Can I have them?', 'Beat me first. Good luck.'], ['Mine are better.', 'Bold claim. Show me later.']],
      ]],
      ['New challenger? Okay. Easy mode loading.', [
        ['Hard mode, please.', 'Ooh. Hard mode it is.', ['Bring it.', 'Hope you have extra lives.'], ['Wait, maybe normal.', 'No take-backs in arcade!']],
        ['Easy mode is for you.', 'Ha! You got jokes. Low score jokes.', ['High score jokes.', 'Prove it on the board.'], ['Okay, my bad.', 'Accepted. Now press start.']],
        ['Just pick any mode.', 'Then: pixel-perfect mode.', ['Sounds hard.', 'For you. For me it\'s Tuesday.'], ['Sounds fun.', 'That\'s the spirit. Go!']],
      ]],
      ['Fun fact: I never lose. Ever.', [
        ['There\'s a first time.', 'Not this thing. Nope.', ['We\'ll see.', 'Saved my game already.'], ['Big ego.', 'Big skill. Ego\'s just a skin.']],
        ['Not even once?', 'Once. Power went out.', ['That counts.', 'It does NOT count!'], ['Ha, unlucky.', 'Never speak of it again.']],
        ['Cool story.', 'Coolest story. True, too.', ['Doubt it.', 'Doubt all you want. Still true.'], ['Let\'s play.', 'Story mode: your loss.']],
      ]],
      ['Combo ready. Hope your thumbs are too.', [
        ['My thumbs are legend.', 'Legend? Mine have their own fan club.', ['Mine have a trophy.', 'Plastic, I bet.'], ['Nice. Thumb war?', 'After I win this. Deal.']],
        ['Thumbs are warmed up.', 'Good. Cold thumbs lose faster.', ['Warm thumbs win.', 'Not against mine.'], ['Let\'s see your combo.', 'Up, up, down, down... win!']],
        ['What combo?', 'Exactly. You\'ll never see it.', ['I\'ll see it.', 'Then you\'ll see it twice.'], ['Spooky.', 'Spooky and pixel-sharp.']],
      ]],
      ['Last challenger lasted 8 seconds. Beat that.', [
        ['I\'ll last forever.', 'Forever is long. I\'m fast.', ['Then race me.', 'Race accepted. Ready?'], ['Okay, 9 seconds.', 'New record! Almost proud.']],
        ['He let you win.', 'Nobody LETS me. I TAKE.', ['Take this then.', 'Gladly. Watch the replay.'], ['Tough talk.', 'Tough game. Tougher me.']],
        ['I\'m not him.', 'True. You\'re shorter.', ['Hey!', 'Shorter, not weaker. Maybe.'], ['And better.', 'We\'ll check the scoreboard.']],
      ]],
    ],
  },
  ar: {
    taunt: ['جيم أوفر يا كابتن!', 'خلصت الأرواح يا بطل.', 'كونتنيو؟ لأ مفيش.', 'الهاي سكور بتاعي يا حبيبي.'],
    win: ['نيو هاي سكور! كالعادة.', 'جيم أوفر ليك.', 'بيكسل كسب بالبيكسل.', 'ده المستوى السهل أصلًا.'],
    lose: ['الجويستيك علّق!', 'عايز كوين تاني.', 'ماشي، إنت لعيب. المرة دي.', 'هرجعلك في الليفل الجاي.'],
    team: ['بلاير ١ وبلاير ٢، يلا!', 'كو أوب يا معلم.', 'إنت على اليمين وأنا على الشمال.'],
    teamEnd: ['أحسن ديو في الأركيد!', 'هاي سكور جماعي!', 'نلعب ليفل كمان؟'],
    cutin: {
      first: ['بلاير ٢ دخل اللعبة!', 'من غير كوين... أنا مجاني. أهلًا.', 'لقيت ليفل جديد، هعمله سبيد ران.', 'أنا {n}، صاحب أعلى سكور هنا.', 'مرحلة بونص! أنا البونص.', 'دوس ستارت وخد مقلب.', 'بلاير ٢ وصل. دوس ستارت!', 'مستوى جديد! والسكور العالي ليّا.', 'أحط كوين؟ لأ يا عم، أنا بلعب ببلاش.', 'لقيت مرحلة بونص... والبونص هو أنا.'],
      revenge: ['كسرت الهاي سكور بتاعي. مش تاني.', 'كونتنيو؟ آه! ١٠، ٩، ٨...', 'ذاكرت حركاتك فريم فريم.', 'المرة اللي فاتت الشريط كان مهنّج.', 'روح جديدة وصحة فُل.', 'ريماتش البوس اتفتح.'],
      tease: ['جيم أوفر المرة اللي فاتت، فاكر؟', 'اسمك مش في لوحة الأبطال. اسمي أنا.', 'عايز روح زيادة؟ هتحتاجها.', 'نفس اللعيب ونفس الخسارة؟', 'حافظ فوزي على الميموري كارد.', 'ملك البيكسل رجع!'],
      long: ['يااه، غبت كتير يا بلاير.', 'مستواك طلع زي الباور أب.', 'الأركيد وحشه وجودك.', 'افتكرتك قفلت من شاشة البداية.', 'أهلًا تاني يا بلاير ١.', 'الشريط عليه تراب بس اللعبة جديدة.', 'كونتينيو؟ أيوه! بلاير ١ رجع!', 'بوز طويل! ملف السيف بتاعك اتغبّر.'],
      milestone: ['مستوى كبير! يستاهل بوس فايت.', 'إنجاز جديد! وخد تحدي هدية.', 'ليفل عالي وسكور عالي ومقلب عالي.', 'مزيكا الليفل أب! دلوقتي اهرب.', 'مستويات كتير! جه وقت المرحلة السرية.', 'رقم كبير، هعمله جليتش صغير.'],
    },
    talks: [
      ['بلاير ٢، دوس ستارت لو تقدر.', [
        ['دوست.', 'تمام، اللعبة بدأت وإنت ورا.', ['ورا إزاي؟', 'أنا بدأت من التحميل.'], ['ده غش.', 'ده سبيد ران يا فندم.']],
        ['مش لاقي الزرار.', 'ده أول ليفل وإنت تايه؟', ['اللعبة صعبة.', 'اللعبة سهلة، إنت اللي لسه.'], ['لقيته خلاص.', 'برافو، خد نجمة.']],
        ['أنا بلاير ١.', 'لأ، أنا دايمًا ١.', ['مين قال؟', 'الهاي سكور قال.'], ['خلاص نتقسم.', 'ماشي، إنت ١ وأنا الكسبان.']],
      ]],
      ['النضارة دي مش ستايل. دي درع.', [
        ['درع ضد إيه؟', 'ضد نور فوزي.', ['فوزك مش منور.', 'منور جدًا، بس إنت مش شايف.'], ['فهمت.', 'شاطر يا بلاير.']],
        ['شيلها.', 'مستحيل، دي جزء من الشخصية.', ['ورا منها إيه؟', 'سر... ٨ بت.'], ['ماشي يا كول.', 'كول جدًا، شكرًا.']],
        ['شكلها قديم.', 'قديم يعني ريترو، وريترو يعني جامد.', ['جامد إزاي؟', 'زيي بالظبط.'], ['ماشي يا جدو.', 'جدو هيكسبك.']],
      ]],
      ['عندي ٩٩ روح. وإنت؟', [
        ['واحدة بس.', 'يبقى خلي بالك منها.', ['كفاية عليك.', 'نشوف لما تخلص.'], ['هتكفي.', 'الثقة حلوة.']],
        ['٩٩ برضه.', 'كداب! الشاشة بتقول ٣.', ['الشاشة بايظة.', 'الشاشة عمرها ما بتكدب.'], ['٣ كفاية.', 'هنشوف.']],
        ['الأرواح مش مهمة.', 'إزاي؟ دي أهم حاجة!', ['المهارة أهم.', 'وأنا عندي الاتنين.'], ['خلاص اتفقنا.', 'يلا يا بلاير.']],
      ]],
      ['ده ليفل سهل. تتوقعه إزاي؟', [
        ['سهل برضه.', 'جميل، يبقى مستني منك سكور كبير.', ['هتشوف.', 'أنا شايف كل حاجة.'], ['متستناش كتير.', 'متأخرة، خلاص اتوقعت.']],
        ['صعب شوية.', 'ده عشان لسه متعلمتش الكومبو.', ['علمني.', 'لما تخسر الأول.'], ['مش محتاج.', 'هنشوف يا شاطر.']],
        ['إنت هتتعب.', 'أنا خلصت اللعبة دي ١٠٠ مرة.', ['والمرة الـ١٠١؟', 'هخلصها برضه.'], ['كفاية فشخرة.', 'دي مش فشخرة، دي داتا.']],
      ]],
      ['الكوين بتاعي في الجيب. جاهز.', [
        ['أنا جاهز من زمان.', 'يبقى مستني إيه؟', ['مستنيك.', 'أنا هنا من أول الليفل.'], ['يلا بقى.', 'يلا يا بلاير.']],
        ['سلفني كوين.', 'مفيش، الكوين ده للفوز.', ['بخيل.', 'لأ، أنا مركز.'], ['خلاص.', 'متزعلش، هتكسب كوين لما تكبر.']],
        ['اللعبة ببلاش.', 'ببلاش بس الخسارة غالية.', ['غالية عليك.', 'هنشوف مين يدفع.'], ['ماشي.', 'يلا بينا.']],
      ]],
      ['في سر في الليفل ده. عارفه؟', [
        ['قولي.', 'السر إني هكسب.', ['ده مش سر.', 'لأ، ده سر معروف.'], ['سر بايخ.', 'السر مش لازم يبقى حلو.']],
        ['عارفه.', 'بجد؟ طب إيه هو؟', ['مش هقول.', 'يعني مش عارف.'], ['إنك هتخسر.', 'ده سر غلط.']],
        ['مش مهتم.', 'غلطان، السر فيه بونص.', ['بونص إيه؟', 'إني أكسب أسرع.'], ['برضه مش مهتم.', 'براحتك، الخسارة عليك.']],
      ]],
    ],
  },
});
