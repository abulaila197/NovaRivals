import { voice } from './make';

/** Linky: hyper-fast signal bot, gamer slang, lag and Wi-Fi jokes. */
export default voice({
  en: {
    taunt: ['Your brain is buffering!', 'Lag much? I can wait. Not really.', 'Connection lost: your chances!'],
    win: ['GG! Signal strong, you weak.', 'Download complete: my win.', 'Try turning yourself off and on.'],
    lose: ['Ugh, my Wi-Fi dropped!', 'That was lag. Totally lag.', 'Okay, you\'re fast. Respect.'],
    team: ['Linked up! We\'re one network now.', 'I\'ll keep us connected, you solve.', 'Two antennas, zero lag!'],
    teamEnd: ['Great connection, partner!', 'We were in perfect sync!', 'Saving this team to favourites.'],
    cutin: {
      first: ['Connecting... connected! Hi, I\'m {n}!', 'New player detected. Joining your lobby!', 'Ping! Found a fresh level to farm.', 'Spawned in your level. GG in advance.', 'Your Wi-Fi let me in. Oops.', 'Speedrun of your level starts... now!', 'Lobby joined. Let\'s get this match started!', 'Ping 1ms. Your chances: 0.', 'Fresh level, fresh player, fresh win for me.', 'Loading... {n} has entered the game!'],
      revenge: ['Last match was lag. This one is real.', 'Rematch queued. Full bars this time.', 'You beat me once. Patch notes: not again.', 'I reviewed the replay. 47 times.', 'Reconnected for revenge!', 'Back with a better router.'],
      tease: ['Ayo, the guy I beat! What\'s up?', 'Still lagging since last time?', 'I clipped your last loss. Got views.', 'Ready for round two of losing?', 'Your rank called. It misses me.', 'GG last time. Easy GG.'],
      long: ['Bro went offline for ages! Welcome back.', 'Whoa, your level grew. Did you grind?', 'Long time no ping!', 'I thought you uninstalled!', 'Server says you missed me.', 'Back online? Let\'s go!', 'You logged back in! Server was boring.', 'Welcome back! Your ping looks rusty.'],
      milestone: ['Big level! Time for a boss fight: me!', 'Achievement unlocked: getting pranked by {n}!', 'Level milestone! Let me lag it a bit.', 'Big number, big stream, big trouble!', 'Congrats! Now dodge this!', 'Such a grind! Respect. Now suffer.'],
    },
    talks: [
      ['{n} online! Full bars, full speed.', [
        ['My bars are fuller.', 'Impossible. I AM the bars.', ['Then lose your signal.', 'Never! I have backup Wi-Fi.'], ['Fine, you\'re the bars.', 'Correct. Now feel the speed.']],
        ['Speed isn\'t everything.', 'Says someone still loading.', ['I loaded fine.', 'Prove it. Ping me.'], ['Brains beat speed.', 'I have both. Fast brain!']],
        ['Can you slow down?', 'Slow mode is disabled. Sorry!', ['Enable it please.', 'Access denied! Ha!'], ['Then I\'ll speed up.', 'Ooh, an update! Let\'s test it.']],
      ]],
      ['Ping! Is anyone home in there?', [
        ['Pong! Fully home.', 'Nice reply time. Still too slow.', ['Slow? I\'m instant.', 'Instant is my middle name.'], ['Let\'s test it then.', 'Speed test starting... now!']],
        ['Rude.', 'Rude is fast. I\'m fast. Math!', ['Bad math.', 'My math runs at 5G!'], ['Okay, play.', 'Already playing. In my head.']],
        ['Who\'s asking?', 'The fastest signal in the galaxy!', ['Never heard of you.', 'You will. Loud and clear.'], ['Big title.', 'Big title, bigger speed.']],
      ]],
      ['Warning: your win chance is 2%.', [
        ['I like those odds.', 'Brave! Also wrong. But brave!', ['Wrong? Watch me.', 'Recording it. For the fails.'], ['Thanks, I guess.', 'Anytime. Literally any ms.']],
        ['Your math is bugged.', 'No bugs here. Only features.', ['Big bug spotted.', 'That\'s you. On my screen.'], ['Fine, features.', 'Feature one: I win.']],
        ['2% is enough.', 'Ooh, a confident 2%. Cute.', ['Cute and dangerous.', 'Updating threat level... low.'], ['Wait and see.', 'Waiting isn\'t my thing. Go!']],
      ]],
      ['Brb, downloading your defeat.', [
        ['Cancel that download.', 'Too late. It\'s at 99%.', ['I\'ll crash it.', 'You wouldn\'t dare!'], ['99 isn\'t 100.', 'Hmm. Technically true. Annoying.']],
        ['Download mine too.', 'Error 404: my loss not found.', ['I\'ll create it.', 'Good luck coding that.'], ['Nice one.', 'I know. I\'m hilarious AND fast.']],
        ['Your jokes lag.', 'My jokes are fiber optic!', ['Still lagging.', 'Your ears are on 2G.'], ['Just play.', 'Loading match... done!']],
      ]],
      ['Hey! Follow me? I post wins daily.', [
        ['I\'ll be your next post.', 'Yes! As a "before" picture.', ['As your loss video.', 'That won\'t trend. Ever.'], ['Tag me at least.', 'Tagged: #NiceTry.']],
        ['Unfollowed.', 'Noooo! My numbers!', ['That\'s the plan.', 'Okay, now this is personal.'], ['Fine, follow back.', 'Yay! Now watch me win live.']],
        ['Who watches that?', 'Millions! Well... my toaster.', ['Big fan base.', 'Quality over quantity.'], ['Say hi to it.', 'It says you\'ll lose. Toast!']],
      ]],
      ['Quick match? I mean really quick.', [
        ['As quick as you like.', 'Great! Blink and it\'s over.', ['I don\'t blink.', 'Creepy. But okay. Go!'], ['Over for you.', 'We\'ll see in 3... 2...']],
        ['Let\'s take our time.', 'Time? I don\'t own any.', ['Buy some.', 'No time to shop! Go!'], ['Then hurry up.', 'Already done. Kidding. Almost.']],
        ['Quick loss for you.', 'Copy that. Wait, no! For YOU.', ['Too late, you said it.', 'Delete! Delete! Unsend!'], ['Ha, fine.', 'Phew. Now go!']],
      ]],
    ],
  },
  ar: {
    taunt: ['النت عندك فاصل ولا إيه؟', 'بنج عالي يا معلم!', 'خد لاج على الماشي.', 'لودينج... لودينج... خسرت.'],
    win: ['جي جي! سهلة أوي.', 'هنزّل الكليب ده حالًا.', 'فوز تاني في الستريك.', 'أقوى سيرفر في المنطقة.'],
    lose: ['الراوتر هو السبب، أقسم.', 'عايز ريماتش حالًا!', 'تمام، إنت سريع. مؤقتًا.', 'ده كان لاج مش خسارة.'],
    team: ['يلا نعمل سبيد ران!', 'إنت على المايك وأنا على الكيبورد.', 'فريق فايبر، يلا!'],
    teamEnd: ['ديو أسطوري يا معلم!', 'ده كليب هيضرب!', 'نعيدها؟ أنا لسه فُل.'],
    cutin: {
      first: ['دخلت اللوبي بتاعك، معلش.', 'أنا {n}، ولقيت الواي فاي بتاعك مفتوح.', 'لقيت سيرفر جديد، قلت أجربه.', 'ريسباون عندك يا باشا!', 'سلام عليكم، جاي أعمل سبيد ران.', 'البنج عندك حلو، هقعد شوية.', 'اللوبي اتفتح، يلا نبدأ الماتش!', 'البنج عندي ١ مللي... وفرصتك صفر.', 'مستوى جديد ولاعب جديد ومكسب جديد ليّا.', 'لودينج... {n} دخل اللعبة!'],
      revenge: ['المرة اللي فاتت كانت لاج. النهارده لأ.', 'جيت بالراوتر الجديد.', 'شفت الريبلاي بتاعك ٤٧ مرة.', 'كسبتني مرة؟ خلاص حفظتك.', 'رجعت للتار يا معلم.', 'المرة دي على الفايبر.'],
      tease: ['إيه يا اللي خسرت مني!', 'لسه اللاج معاك من المرة اللي فاتت؟', 'خسارتك ضربت مشاهدات عندي.', 'جاهز للجزء التاني من الخسارة؟', 'الرانك بتاعك بيسلم عليّا.', 'جي جي المرة اللي فاتت... سهلة.'],
      long: ['إنت كنت أوفلاين سنة ولا إيه؟', 'مستواك طلع! كنت بتفرم؟', 'أخيرًا ظهرت يا غايب!', 'افتكرتك مسحت اللعبة.', 'السيرفر قالي إنك وحشتني.', 'أونلاين تاني؟ يلا بينا.', 'أخيرًا عملت لوج إن! السيرفر كان ممل.', 'حمدلله على السلامة! البنج بتاعك صدّي.'],
      milestone: ['مستوى كبير! يبقى لازم بوس فايت: أنا.', 'إنجاز جديد: {n} عمل فيك مقلب!', 'رقم تقيل، هديهولك بشوية لاج.', 'مبروك يا وحش! خد دي بقى.', 'فرمت كتير، احترامي. بس استحمل.', 'ده رقم يستاهل لايف.'],
    },
    talks: [
      ['{n} أونلاين! فُل بارات وفُل سرعة.', [
        ['وأنا على الفايبر.', 'فايبر؟ ده أنا الكابل نفسه.', ['كابل مقطوع.', 'متتريقش على البنية التحتية!'], ['نشوف.', 'تمام، استنى اللودينج.']],
        ['النت عندي وحش.', 'يا حرام... يعني خسرت قبل ما نبدأ.', ['لأ، هكسب برضه.', 'بنج ٩٠٠ وهتكسب؟ جامد.'], ['ارحمني.', 'الرحمة مش في الكود.']],
        ['مين فاكر نفسه؟', 'أسرع واحد في السيرفر.', ['السيرفر صغير.', 'وأنا كبير فيه.'], ['ماشي يا سريع.', 'سريع وجميل كمان.']],
      ]],
      ['بنج! حد موجود جوه؟', [
        ['موجود ومستني.', 'حلو، البنج رجع.', ['ابدأ بقى.', 'أنا بدأت من بدري.'], ['إنت اللي متأخر.', 'مستحيل، أنا الأسرع.']],
        ['متزعقش.', 'ده مش زعيق، ده سيجنال.', ['سيجنال عالي.', 'عشان توصلك كويس.'], ['وطّي الصوت.', 'حاضر... بنج صغير.']],
        ['مفيش حد.', 'بتهزر؟ أنا شايف الأفاتار بتاعك.', ['ده بوت.', 'البوت ده شكله هيخسر.'], ['اتفضح الموضوع.', 'هههه، يلا بقى.']],
      ]],
      ['تحذير: فرصتك في الفوز ٢٪.', [
        ['حسبتها إزاي؟', 'من السرعة والوش.', ['ومالو وشي؟', 'وش واحد هيخسر.'], ['حساباتك غلط.', 'الحسابات عمرها ما بتغلط.']],
        ['٢٪ كفاية.', 'أحب الثقة دي.', ['هتشوف.', 'أنا شايف من دلوقتي.'], ['أنا ٢٪ جامدين.', 'أجمد اتنين في المية؟ نشوف.']],
        ['وإنت كام؟', '٩٨٪ وطالع.', ['ده غش.', 'لأ ده مهارة.'], ['مغرور.', 'مغرور بس صح.']],
      ]],
      ['ثانية واحدة، بحمّل خسارتك.', [
        ['خلص التحميل؟', 'لسه، ملفك كبير.', ['عشان أنا جامد.', 'لأ عشان خسارتك كبيرة.'], ['ألغيه.', 'مينفعش، اتحمل خلاص.']],
        ['حمّل فوزي أحسن.', 'ملقتش الملف ده.', ['دور كويس.', 'دورت. مش موجود.'], ['هعمله دلوقتي.', 'طب يلا، أنا مستني.']],
        ['النت عندك بطيء.', 'النت عندي صاروخ!', ['صاروخ بايظ.', 'متغلطش في الصاروخ!'], ['أثبت.', 'هتشوف دلوقتي.']],
      ]],
      ['هاي! تابعني، بنزل فوز كل يوم.', [
        ['هتابعك لما تخسر.', 'يبقى مش هتتابعني أبدًا.', ['هنشوف.', 'خلي الإشعارات شغالة.'], ['وارد.', 'وارد إنك تحلم.']],
        ['مين بيتفرج؟', 'كتير! أمي وعمي.', ['جمهور جامد.', 'وبيحبوني كمان.'], ['بس كده؟', 'وإنت لو تابعت.']],
        ['ماشي، تابعت.', 'أجدع متابع! خد هزيمة هدية.', ['شكرًا أوي.', 'العفو، دي من القلب.'], ['مش عايز.', 'متتكسفش، خدها.']],
      ]],
      ['ماتش سريع؟ قصدي سريع بجد.', [
        ['أسرع ما عندك.', 'حاضر، ربط الحزام.', ['مربوط.', 'يلا بينا يا طيار.'], ['مفيش حزام.', 'يبقى امسك في حاجة.']],
        ['على مهلك.', 'مهل إيه؟ معرفش الكلمة دي.', ['هعلمهالك.', 'مش فاضي، بكسب.'], ['خلاص براحتك.', 'براحتي يعني بسرعة.']],
        ['هتتعب.', 'أنا بشحن وأنا بجري.', ['ده مستحيل.', 'مفيش مستحيل مع الفايبر.'], ['ماشي يا فلاش.', 'ده لقبي الجديد!']],
      ]],
    ],
  },
});
