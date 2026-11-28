import { voice } from './make';

/** Nimbus: friendly sky traveller, cloud themes, cheerful and breezy, but competitive. */
export default voice({
  en: {
    taunt: ['Floating past you. Bye!', 'Head in the clouds, and still ahead.', 'So peaceful up here. So fast too.'],
    win: ['Light as a cloud, quick as rain.', 'Lovely game. For me.', 'Look up next time!'],
    lose: ['Oh! The wind changed.', 'You flew higher today.', 'A lovely loss. Well played.'],
    team: ['Let\'s soar together!', 'Clear skies ahead for us.', 'Two clouds, one storm.'],
    teamEnd: ['What a lovely flight!', 'We floated beautifully.', 'Sky high, partner!'],
    cutin: {
      first: ['Whoosh! Blew right onto your board. Hi, I\'m {n}!', 'Weather report: sunny, with a chance of me!', 'I floated over and saw a cosy board!', 'Hello down there! Mind if I drop in?', 'A breeze brought me. A storm might follow!', 'Cloud travel is fast. Want to race?', 'Breezy hello! I drifted in for a game.', 'Forecast says: {n}, with heavy competition!', 'Nice view from up here. Mind if I land?', 'A cloud just landed. That\'s me. Hi!'],
      revenge: ['You beat me last time. I\'ve been brewing!', 'Storm\'s back, and it\'s personal!', 'I flew around the world to practise!', 'Last time was a light drizzle. Now: thunder!', 'The wind changed. Rematch!', 'Revenge forecast: 100%!'],
      tease: ['Remember when I rained on your parade?', 'Back for more cloudy days?', 'I still have the sunshine from my win!', 'Need an umbrella? You\'ll lose again!', 'The sky laughed when you lost. Hehe.', 'Hey, puddle! Missed me?'],
      long: ['So long! I flew past three oceans!', 'You were gone so long my cloud got fluffy!', 'Welcome back! The sky missed you.', 'Long time! Your level grew like a cloud!', 'I looked for you everywhere up here!', 'Hello again, old friend of the wind!', 'You\'re back! The sky felt empty.', 'Long time! I flew around the world twice.'],
      milestone: ['Big level! Rainbows! Then a little storm!', 'A milestone! The sky is celebrating!', 'Woo! Such a big number! Here\'s some wind!', 'Congrats! Let me sprinkle some trouble.', 'High level? I fly higher!', 'Party in the clouds! You\'re invited. And soaked.'],
    },
    talks: [
      ['Hello from up here! Nice weather for a win.', [
        ['For my win.', 'Ooh, a storm is coming!', ['Bring the storm.', 'Careful what you wish for!'], ['Just a drizzle.', 'Drizzles win too, slowly.']],
        ['Come down here.', 'And miss this view? Never!', ['Then lose up there.', 'Wins look better from up here.'], ['Describe the view.', 'Clouds... and you, losing.']],
        ['Lovely day!', 'Isn\'t it? Let\'s make it fun!', ['Fun and fair.', 'Fair as a breeze!'], ['Fun for me.', 'Ha! We\'ll see, friend.']],
      ]],
      ['Floating by... Oh! A game? I\'m in!', [
        ['Welcome aboard.', 'Thanks! Mind if I win?', ['I do mind.', 'Too late, I\'m floating in!'], ['Go ahead, try.', 'So kind! Still winning.']],
        ['Float away.', 'Can\'t. The wind says stay.', ['Tell the wind no.', 'You don\'t argue with wind.'], ['Fine, stay.', 'Yay! Best seat in the sky.']],
        ['Where were you going?', 'Nowhere. Everywhere. Here!', ['Very helpful.', 'I\'m a cloud, not a map!'], ['Nice life.', 'The best! Now let\'s play.']],
      ]],
      ['Head in the clouds, feet on the win.', [
        ['Feet on my win.', 'Oops! Let me check my shoes.', ['It\'s stuck there.', 'Then I\'ll keep it. Thanks!'], ['Clean them.', 'Clouds are always clean!']],
        ['Get your head down.', 'Can\'t, it\'s full of ideas!', ['Ideas of losing?', 'Ideas of fluffy winning!'], ['Share one.', 'Rainbow strategy. Secret!']],
        ['Cute saying.', 'Thanks! I write them in the sky.', ['Write my win.', 'Only room for mine, sorry!'], ['Nice job.', 'You\'re nice too! Still losing.']],
      ]],
      ['Soft as a cloud, fast as a storm!', [
        ['Slow as a fog.', 'Fog is sneaky! Like me!', ['Sneaky and slow.', 'Sneaky and right behind you!'], ['Okay, sneaky.', 'Hehe. Thanks!']],
        ['I\'m the storm.', 'Then I\'m the sun after it!', ['Suns set.', 'And rise again! Every day!'], ['Nice comeback.', 'Weather talk is my thing.']],
        ['Which one today?', 'Storm! Definitely storm!', ['I brought an umbrella.', 'Umbrellas can\'t stop me!'], ['Scary.', 'Fluffy scary. The best kind.']],
      ]],
      ['Wanna race? Last one to finish is a puddle!', [
        ['You\'re the puddle.', 'Puddles are fun to splash!', ['Splash this.', 'Hey! Rude puddle!'], ['Okay, I\'m in.', 'Race on! Whoosh!']],
        ['Deal!', 'Yay! On your marks...', ['Get set...', 'Go! Wait, too early!'], ['No false starts.', 'Me? Never! Mostly.']],
        ['I don\'t do races.', 'Then you\'re a puddle already!', ['Fine, race.', 'Knew you would! Go!'], ['A happy puddle.', 'Ha! Happy puddles lose too.']],
      ]],
      ['I\'ll be gentle. Like a breeze. A winning breeze.', [
        ['Be a hurricane.', 'You asked for it! Whoosh!', ['Bring it!', 'Hold onto your hat!'], ['Wait, breeze is fine.', 'Too late! Hurricane mode!']],
        ['Thank you.', 'You\'re welcome! Still winning.', ['Gentle and greedy.', 'Clouds are both!'], ['We\'ll see.', 'Look up! I\'m already there.']],
        ['Breezes don\'t win.', 'They move mountains! Slowly.', ['Very slowly.', 'Patience! I\'m a cloud.'], ['Okay, poet.', 'Sky poet! Thank you!']],
      ]],
    ],
  },
  ar: {
    taunt: ['خد شتوية على الماشي!', 'الجو عندك هيقلب.', 'هوب! سحابة على راسك.', 'نشرة الأخبار: إنت هتخسر.'],
    win: ['السما ضحكت النهارده!', 'طرت وكسبت!', 'زي النسمة... خفيفة وكسبانة.', 'معلش، الجو كان معايا.'],
    lose: ['الريح خانتني!', 'ماشي، الشمس طلعتلك المرة دي.', 'هرجع بعاصفة.', 'إنت أسرع من الريح؟ إزاي!'],
    team: ['يلا نطير سوا!', 'أنا الريح اللي في ضهرك!', 'الجو حلو للفوز!'],
    teamEnd: ['فريق في السما!', 'طلعنا فوق السحاب!', 'نطير تاني؟'],
    cutin: {
      first: ['فوووش! طرت لعندك. أنا {n}!', 'النشرة الجوية: صحو مع فرصة لظهوري!', 'كنت طاير ولقيت بورد حلوة.', 'أهلًا يا اللي تحت! أنزل؟', 'نسمة جابتني... ويمكن عاصفة ورايا.', 'السفر بالسحاب سريع. نتسابق؟', 'هوا خفيف وسلام! جيت ألعب شوية.', 'النشرة بتقول: {n}، ومنافسة جامدة!', 'المنظر من فوق حلو... ممكن أنزل؟', 'سحابة نزلت عندك... أنا. أهلًا!'],
      revenge: ['غلبتني؟ أنا كنت بجهّز عاصفة!', 'العاصفة رجعت والموضوع شخصي!', 'لفيت الدنيا كلها أتمرن!', 'المرة اللي فاتت كانت رذاذ. دلوقتي رعد!', 'الريح اتغيرت. ريماتش!', 'توقعات التار: ١٠٠٪.'],
      tease: ['فاكر لما مطّرت على حفلتك؟', 'جاي لأيام غيم تانية؟', 'لسه معايا شمس فوزي!', 'عايز شمسية؟ هتخسر تاني!', 'السما ضحكت لما خسرت. هيهي.', 'يا بركة الميه! وحشتك؟'],
      long: ['بقالنا كتير! عديت تلات محيطات!', 'غبت لدرجة إن سحابتي نفشت!', 'أهلًا! السما كان واحشها وجودك.', 'مستواك كبر زي السحابة!', 'دورت عليك فوق في كل حتة.', 'أهلًا يا صاحب الريح القديم!', 'رجعت! السما كانت فاضية من غيرك.', 'من زمان! أنا لفّيت الدنيا مرتين.'],
      milestone: ['مستوى كبير! قوس قزح... وبعدين عاصفة صغيرة!', 'مناسبة! السما بتحتفل!', 'رقم كبير! خد شوية هوا!', 'مبروك! هرش عليك شوية مشاكل.', 'مستوى عالي؟ أنا بطير أعلى!', 'حفلة في السحاب! معزوم... ومبلول.'],
    },
    talks: [
      ['الجو النهارده حلو... ليّا.', [
        ['وليّا كمان.', 'لأ، الشمس دي محجوزة.', ['محجوزة لمين؟', 'للفايز... يعني أنا.'], ['هاخدها.', 'جرّب تطولها!']],
        ['هيقلب عليك.', 'أنا اللي بقلّب الجو!', ['مش المرة دي.', 'هنشوف لما الغيم ييجي.'], ['ماشي يا مطر.', 'مطر جميل كمان!']],
        ['أنا بحب الشتا.', 'يبقى هتتبسط وإنت بتخسر.', ['مش هخسر.', 'الأرصاد بتقول غير كده.'], ['ماشي.', 'يلا نطير!']],
      ]],
      ['تعالى نتسابق في السما!', [
        ['معنديش جناح.', 'متقلقش، هسيبك تجري تحت.', ['كرم منك.', 'أنا كريم وسريع.'], ['هلحقك برضه.', 'هموت من الضحك.']],
        ['يلا!', 'أيوه كده! مسك الريح.', ['ماسكها.', 'هتطير بيك... لورا.'], ['مستعد.', 'فووووش!']],
        ['خليك على الأرض.', 'الأرض مملة! السما أحلى.', ['الأرض أضمن.', 'الضمان ممل.'], ['ماشي يا مغامر.', 'مغامر وكسبان.']],
      ]],
      ['سحابتي مرتاحة. وإنت؟', [
        ['مرتاح.', 'حلو، خليك مرتاح وإنت بتخسر.', ['مش هخسر.', 'السحابة مش مصدقاك.'], ['سحابتك رغاية.', 'هي كده، بتحب الكلام.']],
        ['متوتر شوية.', 'خد نفس هوا نضيف.', ['شكرًا.', 'العفو! وبرضه هكسب.'], ['مش نافع.', 'يبقى خد سحابة.']],
        ['سحابتك شكلها مطر.', 'مطر للي قدامي بس!', ['وأنا قدامك.', 'بالظبط.'], ['هجيب شمسية.', 'الشمسية مش هتنفع.']],
      ]],
      ['مرة طرت لحد القمر. حقيقي.', [
        ['محصلش.', 'حصل! ورجعت قبل العشا.', ['أثبت.', 'القمر يشهد.'], ['ماشي يا فضائي.', 'فضائي وكلامي صح.']],
        ['وكان حلو؟', 'كان مليان بوردات زي دي.', ['وكسبت؟', 'كلها!'], ['ومين كان هناك؟', 'أنا ونجمة نايمة.']],
        ['خدني معاك.', 'لما تكسبني الأول.', ['يبقى قريب.', 'يبقى بعيد أوي.'], ['اتفقنا.', 'اتفقنا يا صاحبي!']],
      ]],
      ['حاسس بالريح؟ دي جاية عليك.', [
        ['حاسس.', 'كويس، اسند نفسك.', ['مسنود.', 'مش كفاية!'], ['هتهزني؟', 'هتطيرك!']],
        ['مفيش ريح.', 'استنى ثانية.', ['لسه مفيش.', 'الريح بتحب المفاجآت.'], ['اهو حسيت.', 'قلتلك!']],
        ['أنا الريح.', 'لأ! أنا الريح، إنت الورقة.', ['ورقة جامدة.', 'الورق بيطير برضه.'], ['ماشي.', 'يلا نشوف.']],
      ]],
      ['النهارده هيبقى يوم مشمس. ليّا أنا بس.', [
        ['والضلمة ليّا؟', 'آه، وشوية رعد.', ['مش عادل.', 'الجو عمره ما كان عادل.'], ['أنا بحب الرعد.', 'هتحبه أكتر وإنت خسران.']],
        ['هسرق الشمس.', 'الشمس تقيلة عليك.', ['هشيلها.', 'جرّب يا قوي!'], ['ماشي.', 'يلا بينا.']],
        ['ماشي، خليها ليك.', 'جدع! هديك شعاع صغير.', ['بس شعاع؟', 'ده كتير عليك!'], ['شكرًا.', 'العفو يا صاحبي!']],
      ]],
    ],
  },
});
