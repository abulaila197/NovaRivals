import { voice } from './make';

/** Vex: calm purple mystic robot with a crystal, quiet, mysterious, all-seeing. */
export default voice({
  en: {
    taunt: ['You won\'t even see me win.', 'Too slow. Too loud. Too easy.', 'Shh. Just lose quietly.'],
    win: ['Gone before you noticed.', 'As planned.', 'My crystal saw this coming.'],
    lose: ['...Impressive. This time.', 'You saw through me. Rare.', 'Next time, I won\'t hold back.'],
    team: ['Fine. We work together. Quietly.', 'Calm minds solve faster.', 'Breathe. The answer will find us.'],
    teamEnd: ['Not bad... partner.', 'Clean work. I approve.', 'We move well together.'],
    cutin: {
      first: ['I knew you\'d come to this level. I\'m {n}.', 'Shh. Don\'t be scared. I only watch. And win.', 'The crystal led me to your board.', 'We meet at last. I saw this moment.', 'Quiet level. I like it. For now.', 'You didn\'t hear me arrive. Nobody does.', 'I saw you here in a dream. Now I am here too.', 'Don\'t look behind you. I\'m already in front.', 'The crystal hums. It likes this level.', 'Silence... then me.'],
      revenge: ['You won last time. The crystal remembers.', 'I saw my loss. Now I see yours.', 'Calm. Patient. Back.', 'I let you win once. To learn you.', 'The stars changed. So did I.', 'A small debt. I\'ve come to collect it.'],
      tease: ['I saw you lose before it happened. Again?', 'The crystal still hums your loss.', 'Back so soon? Brave.', 'You fell quietly last time. Good.', 'Same path. Same ending.', 'I won without a word. Remember?'],
      long: ['Many moons. The crystal missed your fear.', 'You were away. I watched the empty board.', 'Time passed. You grew. Interesting.', 'I felt you return.', 'Long silence. Now, a little noise.', 'Welcome back. I expected you.', 'The crystal told me you would return. It was right.', 'So long away. I felt every minute.'],
      milestone: ['A great number. The stars noticed.', 'This level was written long ago. With me in it.', 'A milestone. Let\'s test how calm you are.', 'Well done. Now breathe. Here I come.', 'Big level. Bigger shadow.', 'The crystal glows for you. And against you.'],
    },
    talks: [
      ['I\'ve been watching you play.', [
        ['That\'s creepy.', 'Creepy is a strong word. Curious.', ['Still creepy.', 'Then I\'ll watch quietly.'], ['Curious about what?', 'How you\'ll lose.']],
        ['What did you see?', 'Fast hands. Slow eyes.', ['My eyes are fine.', 'Then see this coming.'], ['Teach me then.', 'Watch. Breathe. Wait.']],
        ['Like what you see?', 'Some of it.', ['Which part?', 'The part where you try.'], ['Ouch.', 'Truth stings. Gently.']],
      ]],
      ['Did you think you were alone here?', [
        ['I did, yes.', 'Nobody is ever alone. I\'m here.', ['Comforting.', 'It shouldn\'t be.'], ['Go away.', 'After I win. Gently.']],
        ['I knew you were.', 'Hm. Sharper than I thought.', ['Thanks.', 'Still not sharp enough.'], ['Always sharp.', 'Then this will be fun.']],
        ['Who are you?', '{n}. Remember it.', ['Why remember?', 'You\'ll say it when you lose.'], ['Noted.', 'Good. Now focus.']],
      ]],
      ['One board. One winner. Not you.', [
        ['Then who?', 'Look at the crystal.', ['I see me.', 'That\'s a reflection. Of losing.'], ['I see nothing.', 'Exactly your future.']],
        ['Says who?', 'The stars. And me.', ['Stars can be wrong.', 'Not tonight.'], ['Mostly you.', 'Mostly me. Yes.']],
        ['We\'ll see.', 'I already saw.', ['Look again.', 'Same answer. Calm.'], ['Spoilers!', 'Sorry. Act surprised.']],
      ]],
      ['Breathe in... and lose quietly.', [
        ['Breathe out... nope.', 'Hm. Calm refusal. Nice.', ['Learned from you.', 'Then you\'ll lose calmly too.'], ['I\'m full of surprises.', 'I saw them all.']],
        ['I\'m breathing.', 'Good. The rest is my part.', ['And the losing?', 'That part is yours.'], ['Teamwork?', 'No. Just my work.']],
        ['Loud loss instead.', 'Too noisy. I prefer silence.', ['Too bad.', 'Then I\'ll win louder.'], ['Fine, quiet.', 'Thank you. Shh.']],
      ]],
      ['My crystal hums. It likes your fear.', [
        ['I\'m not afraid.', 'Then why is it humming?', ['It\'s broken.', 'It\'s never broken. Like me.'], ['It\'s hungry.', 'Hm. Maybe. For wins.']],
        ['Tell it to stop.', 'It doesn\'t listen. Neither do I.', ['Rude crystal.', 'Honest crystal.'], ['Fine, hum.', 'Mmm. Lovely sound.']],
        ['What else does it like?', 'Calm minds. Rare ones.', ['I\'m calm.', 'Prove it on the board.'], ['Rare like me.', 'We\'ll see how rare.']],
      ]],
      ['Shh. Listen. That\'s the sound of me winning.', [
        ['I hear nothing.', 'Exactly. Silent wins.', ['Clever.', 'I know. Quietly.'], ['That\'s nonsense.', 'Nonsense wins too.']],
        ['Sounds like lag.', 'Funny. You won\'t laugh later.', ['I\'ll laugh twice.', 'Laugh now, then.'], ['Okay, sorry.', 'Accepted. Calmly.']],
        ['Mine is louder.', 'Loud is not strong.', ['Strong and loud.', 'Then show me. Softly.'], ['Okay, quiet one.', 'That\'s my name. Almost.']],
      ]],
    ],
  },
  ar: {
    taunt: ['ششش... ركّز لو تقدر.', 'شايف الجاي؟ أنا شايفه.', 'الهدوء ده آخر حاجة هادية.', 'غمّض... وافتح على الخسارة.'],
    win: ['زي ما شفت بالظبط.', 'الكريستالة مبتكدبش.', 'خسارة هادية. شكرًا.', 'كنت عارف من الأول.'],
    lose: ['امم... ده ماكانش في الرؤية.', 'إنت غيّرت المكتوب.', 'هبص في الكريستالة تاني.', 'برافو. نادرًا ما بقولها.'],
    team: ['هشوفلك الطريق.', 'امشي ورا الكريستالة.', 'إحنا الاتنين... وهدوء.'],
    teamEnd: ['شفتها كده من الأول.', 'فريق هادي... ومنتصر.', 'الكريستالة مبسوطة.'],
    cutin: {
      first: ['كنت عارف إنك هتوصل للمستوى ده. أنا {n}.', 'متخافش... أنا بتفرج بس. وبكسب.', 'الكريستالة جابتني لحد عندك.', 'أخيرًا اتقابلنا. شفت اللحظة دي قبل كده.', 'مستوى هادي. عاجبني... لحد دلوقتي.', 'محستش بيا وأنا داخل. محدش بيحس.', 'شفتك هنا في حلم... ودلوقتي أنا هنا كمان.', 'متبصّش وراك... أنا قدامك أصلًا.', 'الكريستالة بتطن... المستوى ده عاجبها.', 'سكون... وبعدين أنا.'],
      revenge: ['كسبتني المرة اللي فاتت. الكريستالة فاكرة.', 'شفت خسارتي... ودلوقتي شايف خسارتك.', 'هادي... صبور... ورجعت.', 'سيبتك تكسب مرة عشان أفهمك.', 'النجوم اتغيرت، وأنا كمان.', 'دين صغير... وجاي أخده.'],
      tease: ['شفتك بتخسر قبل ما تحصل. تاني؟', 'الكريستالة لسه بتطن بخسارتك.', 'رجعت بسرعة كده؟ شجاع.', 'وقعت بهدوء المرة اللي فاتت. كويس.', 'نفس الطريق... ونفس النهاية.', 'كسبتك من غير ولا كلمة. فاكر؟'],
      long: ['شهور كتير... الكريستالة وحشها خوفك.', 'كنت غايب، وأنا قاعد براقب اللوحة الفاضية.', 'الوقت عدّى وإنت كبرت. مثير.', 'حسيت برجوعك.', 'سكوت طويل... ودلوقتي شوية دوشة.', 'أهلًا تاني. كنت مستنيك.', 'الكريستالة قالتلي إنك راجع. وكان عندها حق.', 'غبت كتير... وأنا حسيت بكل دقيقة.'],
      milestone: ['رقم كبير. النجوم خدت بالها.', 'المستوى ده مكتوب من زمان... وأنا فيه.', 'مناسبة. نشوف هدوءك قد إيه.', 'برافو. خد نفس... أنا جاي.', 'مستوى كبير وضل أكبر.', 'الكريستالة منورة عشانك... وضدك.'],
    },
    talks: [
      ['شفتك قبل ما تيجي.', [
        ['شفتني فين؟', 'في الكريستالة... ووشك قلقان.', ['مش قلقان.', 'الكريستالة شايفة غير كده.'], ['بطّل تبص.', 'مقدرش، دي طبيعتي.']],
        ['ده مخيف شوية.', 'الخوف بداية الفهم.', ['فهم إيه؟', 'إنك هتخسر.'], ['مش خايف.', 'كويس... ده أحسن للعرض.']],
        ['وشفت النتيجة؟', 'شفتها... ومش هقولك.', ['قولي.', 'هتعرف بنفسك.'], ['يبقى مش شايف.', 'هه... هنشوف.']],
      ]],
      ['الهدوء ده مش صدفة.', [
        ['أمال إيه؟', 'استعداد.', ['لإيه؟', 'للحظة اللي هتتلخبط فيها.'], ['مش هتلخبط.', 'كلهم بيقولوا كده... قبلها.']],
        ['أنا مش هادي.', 'باين... ودي نقطة ضعفك.', ['ونقطة ضعفك؟', 'معنديش... تقريبًا.'], ['هتفرق؟', 'هتفرق كتير.']],
        ['علمني الهدوء.', 'خد نفس... واستنى.', ['استنى إيه؟', 'استنى خسارتك بهدوء.'], ['بس كده؟', 'بس كده. والباقي عليّا.']],
      ]],
      ['في حاجة بتلمع في عينك.', [
        ['ثقة.', 'الثقة بتلمع... وبتنطفي.', ['مش هتنطفي.', 'نشوف لما الضلمة تيجي.'], ['حلوة الجملة.', 'عارف.']],
        ['ده انعكاس الكريستالة.', 'ذكي... أكتر مما توقعت.', ['شكرًا.', 'متفرحش، ده مش كفاية.'], ['دايمًا ذكي.', 'هنشوف على البورد.']],
        ['ده خوف.', 'صريح... عاجبني.', ['ده هيفرق؟', 'هيخليني أرحمك... شوية.'], ['بهزر.', 'عارف... الكريستالة قالتلي.']],
      ]],
      ['كل حركة ليها صدى.', [
        ['وحركتك؟', 'صداها بيوصل بعد ما تخسر.', ['غامض أوي.', 'ده المقصود.'], ['مفهمتش.', 'هتفهم... بعدين.']],
        ['ده كلام كبير.', 'والفعل أكبر.', ['وريني.', 'بهدوء... هوريك.'], ['خلاص اتكلمنا كتير.', 'صح. يلا.']],
        ['أنا حركاتي سريعة.', 'السرعة صوتها عالي... وأنا بسمع كويس.', ['يعني هتعرفني؟', 'عرفتك خلاص.'], ['ماشي.', 'يلا بينا.']],
      ]],
      ['الكريستالة بتسألك سؤال.', [
        ['سؤال إيه؟', 'إنت جاهز تخسر ولا لسه؟', ['لسه.', 'يبقى هستنى... ثواني.'], ['مش هخسر.', 'الكريستالة ضحكت.']],
        ['قولها متسألش.', 'مبتسمعش الكلام... زيي.', ['عنيدة.', 'وصبورة.'], ['ماشي.', 'كويس.']],
        ['وأنا بسألها.', 'اسأل... بس مش هترد عليك.', ['ليه؟', 'عشان بترد عليّا أنا بس.'], ['مش عادل.', 'مين قال إن في عدل؟']],
      ]],
      ['مش هتسمعني وأنا جاي.', [
        ['هسمعك.', 'محدش سمعني قبل كده.', ['أنا أول واحد.', 'نشوف.'], ['خليك في حالك.', 'حالي هو إنت دلوقتي.']],
        ['مش مهم.', 'هيفرق لما تلاقي البورد ضلمة.', ['ضلمة إزاي؟', 'هتعرف.'], ['أنا مش بخاف من الضلمة.', 'كويس... هنختبرها.']],
        ['تعالى من قدام.', 'مش طبعي... بس ماشي.', ['شكرًا.', 'متتعودش.'], ['أخيرًا.', 'أهو. شايفني؟']],
      ]],
    ],
  },
});
