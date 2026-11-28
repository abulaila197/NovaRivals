import { voice } from './make';

/** Zenith: star pilot and show-off performer, loves the crowd, autographs, stage talk. */
export default voice({
  en: {
    taunt: ['Can you hear the crowd? Not for you.', 'Encore! For my win.', 'Stage is mine, rookie.'],
    win: ['And the crowd goes wild!', 'Take a bow. Not you, me.', 'Another hit single!'],
    lose: ['Whoa, you stole the show.', 'Okay, rock star. Respect.', 'That\'s just a warm-up act.'],
    team: ['Band\'s together! Let\'s rock!', 'You on lead, me on rhythm.', 'Let\'s give them a show!'],
    teamEnd: ['What a concert!', 'Standing ovation for us!', 'Best duet ever!'],
    cutin: {
      first: ['Ladies and gentlemen... {n}! Live on your board!', 'Surprise show! Front row seat, just for you!', 'I needed a stage. Your board will do.', 'Autographs later. First, a performance!', 'Lights! Camera! Me!', 'Is this the green room? Nice place!', 'Lights! Music! {n} takes the stage!', 'Is this the VIP area? It is now.', 'Hold your applause. Actually, don\'t.', 'A new show starts in your level. Starring me!'],
      revenge: ['You stole my show last time. Encore time!', 'The crowd wants a rematch!', 'I rehearsed for this all week!', 'Last show was a soundcheck. This is the real gig.', 'Back on tour. First stop: revenge.', 'You got applause once. My turn.'],
      tease: ['My biggest fan is back!', 'Want another front-row view of my win?', 'That last show was a hit! For me.', 'You were my opening act. Again?', 'I signed your loss. Want it?', 'Crowd remembers. They chanted my name.'],
      long: ['The tour went long! Did you miss me?', 'You were gone so long I did a world tour!', 'Welcome back to the show!', 'My fans asked where you went!', 'Long break! Time for a comeback concert!', 'The spotlight missed you. Just kidding, it missed me.', 'My favourite fan is back! Autograph?', 'Long time! The crowd kept asking for you.'],
      milestone: ['Big level! Drumroll, please!', 'A milestone deserves a show!', 'Encore! For your big number! And my effect!', 'Confetti cannon, ready!', 'Your big night! I\'m the guest star!', 'Give it up for... me, crashing your party!'],
    },
    talks: [
      ['The crowd came for me! Ready for the show?', [
        ['They came for me.', 'Ha! Check the posters, rookie.', ['Posters lie.', 'Mine have my face. Can\'t lie.'], ['I\'ll be on the next.', 'Maybe as my backup dancer!']],
        ['Ready!', 'That\'s the energy! Lights up!', ['And action!', 'Wrong show, but I love it!'], ['Let\'s rock!', 'Rock on! I\'m the lead!']],
        ['What show?', 'The {n} Show! Starring me!', ['And me?', 'Special guest. Small part.'], ['Never heard of it.', 'You will. Tonight!']],
      ]],
      ['Autographs later! First, your defeat.', [
        ['Sign my win.', 'I only sign my own wins.', ['Then sign nothing.', 'Ooh, spicy! I like you!'], ['Sign my shirt.', 'After I win. Collector\'s item!']],
        ['I don\'t want one.', 'Everyone wants one. Even you.', ['Not even a little.', 'Your eyes say yes!'], ['Okay, maybe one.', 'Knew it! Line up after!']],
        ['Big star, huh?', 'The biggest! Look up!', ['Stars fall.', 'Shooting stars make wishes!'], ['Shiny.', 'Thank you! I polish daily!']],
      ]],
      ['Can you hear that? The crowd is chanting my name.', [
        ['They\'re booing.', 'That\'s "encore" in star language!', ['Sure it is.', 'Trust me. I\'m famous.'], ['Ha! Nice save.', 'Stars always land on their feet.']],
        ['I hear my name.', 'Must be an echo of mine.', ['Loud echo.', 'Fame is loud, baby!'], ['Clear as day.', 'Then let\'s give them a duet!']],
        ['I hear nothing.', 'Turn up the volume! Louder!', ['Still nothing.', 'Tough crowd. I\'ll win them back!'], ['Okay, I hear it.', 'Told you! Now watch me shine!']],
      ]],
      ['Stage is mine, rookie. Try not to trip.', [
        ['I don\'t trip.', 'Everyone trips near a star!', ['Not this one.', 'Okay, okay! Show me your moves!'], ['Watch your step.', 'My steps are choreographed!']],
        ['Share the stage.', 'Hmm... you get the corner.', ['The middle.', 'Win it first!'], ['Fine, corner.', 'Great corner! Best view of me!']],
        ['Get off the stage.', 'Me? I AM the stage!', ['Then I\'ll stand on you.', 'Ouch! Not the costume!'], ['Okay, big ego.', 'Big ego, bigger talent!']],
      ]],
      ['Smile for the camera! This win goes on my channel.', [
        ['Film my win.', 'Ha! Wrong channel, friend!', ['My channel then.', 'How many followers? Three?'], ['Live stream it.', 'Already live! Wave hi!']],
        ['No cameras!', 'A star without cameras? Never!', ['Turn it off.', 'Okay... it\'s still recording.'], ['Fine, film.', 'Lights, camera, WIN!']],
        ['Cheese!', 'Great smile! Very "loser". Kidding!', ['Very funny.', 'I\'m also a comedian!'], ['Your turn, cheese.', 'Perfect smile. As always.']],
      ]],
      ['Encore! Encore! Oh wait, we haven\'t started.', [
        ['Start then.', 'Patience! Stars arrive late!', ['You\'re already here.', 'Fashionably here!'], ['I\'ll start without you.', 'Nooo! Wait for the star!']],
        ['Encore for me.', 'Ha! You haven\'t earned one!', ['I will.', 'Show me, rookie!'], ['Soon.', 'Soon is a good song title!']],
        ['Calm down, star.', 'Stars don\'t calm down. They shine!', ['Shine quietly.', 'That\'s called a dim star. No!'], ['Okay, shine.', 'Thank you! Brightness: max!']],
      ]],
    ],
  },
  ar: {
    taunt: ['الجمهور مش جاي عشانك.', 'سيب المسرح للمحترفين!', 'صقفة كبيرة... ليّا.', 'إنت الكورال، أنا المطرب.'],
    win: ['والجمهور ولّع!', 'اوتوجراف يا حبيبي؟', 'حفلة كاملة العدد!', 'إنحناءة للجمهور... ليّا أنا.'],
    lose: ['واو، خطفت الأضواء.', 'ماشي يا نجم، احترامي.', 'ده كان مجرد بروفة.', 'هرجع بحفلة أكبر.'],
    team: ['الفرقة اكتملت!', 'إنت صوت وأنا إيقاع.', 'يلا نعملهم شو!'],
    teamEnd: ['حفلة الموسم!', 'الجمهور واقف لينا!', 'أحلى دويتو!'],
    cutin: {
      first: ['سيداتي سادتي... {n}! على الهوا من عندك!', 'حفلة مفاجأة! كرسي قدام عشانك.', 'كنت محتاج مسرح، والبورد دي تنفع.', 'الأوتوجرافات بعدين. الأول العرض!', 'نور! كاميرا! أنا!', 'هي دي الكواليس؟ المكان حلو!', 'أنوار! مزيكا! {n} طالع على المسرح!', 'هي دي منطقة الـ VIP؟ بقت كده دلوقتي.', 'استنى بالتسقيف... لأ، سقّف دلوقتي.', 'عرض جديد في مستواك... والبطولة ليّا.'],
      revenge: ['سرقت الحفلة المرة اللي فاتت. وقت الإعادة!', 'الجمهور عايز ريماتش!', 'عملت بروفات طول الأسبوع عشان دي!', 'الحفلة اللي فاتت كانت ساوند تشيك.', 'رجعت للجولة. أول محطة: التار.', 'خدت تصقيف مرة. دوري أنا.'],
      tease: ['أكبر معجب عندي رجع!', 'عايز تتفرج على فوزي من الصف الأول تاني؟', 'الحفلة اللي فاتت كسّرت الدنيا... ليّا.', 'كنت فقرة الافتتاح. تاني؟', 'مضيتلك على خسارتك. تحبها؟', 'الجمهور فاكر... وكان بيهتف باسمي.'],
      long: ['الجولة طوّلت! وحشتك؟', 'غبت لدرجة إني لفيت العالم بحفلات.', 'أهلًا بيك في العرض تاني!', 'المعجبين سألوا عليك!', 'غيبة طويلة! يبقى حفلة رجوع!', 'الأضواء وحشتها... قصدي أنا.', 'أحلى معجب رجع! تحب أوتوجراف؟', 'من زمان! الجمهور كان بيسأل عليك.'],
      milestone: ['مستوى كبير! طبلة من فضلكم!', 'مناسبة زي دي تستاهل عرض!', 'إعادة! عشان رقمك الكبير... وعشان تأثيري.', 'مدفع الكونفيتي جاهز!', 'ليلتك الكبيرة! وأنا ضيف الشرف.', 'صقفة كبيرة... ليّا وأنا بقلب حفلتك!'],
    },
    talks: [
      ['النور ده عليّا ولا عليك؟', [
        ['عليّا.', 'يا حرام، النور بيتلخبط ساعات.', ['مش متلخبط.', 'هيتعدل لما أكسب.'], ['ماشي.', 'شكرًا يا جمهور.']],
        ['عليك.', 'أخيرًا حد فاهم!', ['بس هشيله.', 'جرّب تطوله.'], ['خليه.', 'كرم أخلاق.']],
        ['مفيش نور.', 'إزاي؟ أنا منور المكان!', ['نورك خافت.', 'ده عشان مش واخد بالك.'], ['هههه.', 'ضحكت؟ يبقى العرض نجح.']],
      ]],
      ['محتاج أوتوجراف قبل ما تخسر؟', [
        ['آه.', 'اسمك إيه؟ هكتب: للخسران المفضل.', ['لطيف.', 'أنا كده.'], ['غيّرها.', 'متأخرة، اتكتبت.']],
        ['لأ شكرًا.', 'هتندم بعد الماتش.', ['مش هندم.', 'المعجبين كلهم بيقولوا كده.'], ['خلاص هاته.', 'أيوه كده!']],
        ['إنت اللي محتاج.', 'أنا مضيت لنفسي ٣ مرات النهارده.', ['ده غريب.', 'ده اسمه نجومية.'], ['ماشي.', 'يلا العرض.']],
      ]],
      ['الجمهور جاهز. وإنت؟', [
        ['جاهز.', 'حلو، لأن الستارة اتفتحت.', ['ابدأ.', 'بدأت من ساعة ما دخلت.'], ['أنا البطل.', 'البطل اللي بيخسر في الآخر.']],
        ['أي جمهور؟', 'شايفهم؟ لأ؟ عشان بيبصوا عليّا.', ['مش موجودين.', 'هيوصلوا وأنا بكسب.'], ['ماشي يا نجم.', 'نجم الشباك.']],
        ['مش عايز جمهور.', 'متأخرة، التذاكر اتباعت.', ['رجّعها.', 'مفيش استرجاع في الفن.'], ['خلاص.', 'يلا على المسرح.']],
      ]],
      ['أنا جاي من حفلة في المريخ.', [
        ['وكانت حلوة؟', 'كاملة العدد! والمريخيين صرخوا.', ['من الفرحة؟', 'طبعًا.'], ['من الصوت؟', 'متتريقش على الفن.']],
        ['محصلش.', 'حصل! وفي فيديو.', ['وريني.', 'بعد الماتش.'], ['ماشي.', 'هتنبهر.']],
        ['وجاي هنا ليه؟', 'جولة عالمية... وإنت أول محطة.', ['شرف ليّا.', 'وخسارة ليك.'], ['ماشي.', 'يلا نبدأ الشو.']],
      ]],
      ['كل حركة بعملها لازم تتصور.', [
        ['أنا مش هصورك.', 'الكاميرات شغالة لوحدها.', ['مفيش كاميرات.', 'في، بس مخفية.'], ['مخيف.', 'ده إبداع مش خوف.']],
        ['ماشي، بصور.', 'حلو! خد الزاوية الحلوة.', ['مفيش زاوية حلوة.', 'كل زواياي حلوة.'], ['اتصورت.', 'هتبقى ترند.']],
        ['وأنا كمان.', 'هتبقى الكومبارس.', ['ليه مش بطل؟', 'البطل واحد بس.'], ['ماشي.', 'يلا يا كومبارس.']],
      ]],
      ['في نجم واحد بس على المسرح ده.', [
        ['أنا.', 'جريء! بحب الجرأة دي.', ['هتشوف.', 'هشوف من الصف الأول.'], ['شكرًا.', 'متشكرنيش، اكسب الأول.']],
        ['إنت.', 'أخيرًا حد واعي.', ['بس هغلبك.', 'النجوم مبتتغلبش.'], ['متتغرش.', 'ده مش غرور، ده بريق.']],
        ['مفيش نجوم.', 'بص فوق... ولا بص عليّا أحسن.', ['شايف ضلمة.', 'يبقى عينك محتاجة نور.'], ['ماشي.', 'يلا العرض.']],
      ]],
    ],
  },
});
