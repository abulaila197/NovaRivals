import { voice } from './make';

/** Sprocket: builder and fixer, precise, gears and tools, a bit grumpy. */
export default voice({
  en: {
    taunt: ['Your gears are rusty, friend.', 'I\'ve fixed toasters smarter than you.', 'Tick tock, slowpoke.'],
    win: ['Another job done right.', 'Needs more practice. And oil.', 'Clean work, if I say so myself.'],
    lose: ['A loose bolt somewhere...', 'Fine. You\'re well built.', 'Back to the workshop for me.'],
    team: ['Let\'s build a win together.', 'I\'ll keep the engine running.', 'Two mechanics, zero mistakes.'],
    teamEnd: ['Smooth machine, us two.', 'Good work. Real good work.', 'Partner, you\'ve got skills.'],
    cutin: {
      first: ['Hm. Who built this board? Sloppy. I\'m {n}.', 'Your board squeaks. I came to fix it. My way.', 'Inspection time. Don\'t touch my tools.', 'New site. Same rules: I win.', 'I heard rattling. It was your strategy.', 'Clocking in. Your level is my job now.', 'Hold on. This needs fixing. Starting with you.', 'Measured twice. Here once. I\'m {n}.', 'Tools out. Let\'s see how this level holds up.', 'Loose bolt here, loose bolt there. Tsk.'],
      revenge: ['You beat me. I took notes. Many notes.', 'I rebuilt myself for this rematch.', 'Last time a bolt was loose. Tightened.', 'Recalibrated. Sharpened. Annoyed.', 'Back to finish the job.', 'I don\'t forget. Gears remember.'],
      tease: ['Ah, the one I took apart last time.', 'Still running on cheap parts?', 'I fixed my win onto the wall. Framed.', 'Need repairs after last time?', 'You again. Bring better tools.', 'I won. You squeaked. Remember?'],
      long: ['Hm. You\'ve been gone. Rust everywhere.', 'Long time. Your level got bigger. Not better.', 'Back? This place needed maintenance.', 'Took you long enough.', 'I almost forgot your squeak.', 'Welcome back. Grumble.', 'Back? Good. Things fall apart without me.', 'You were gone. I fixed everything twice.'],
      milestone: ['Big level. Fine. Impressive. A little.', 'Milestone? I brought a wrench.', 'That many levels deserves inspection.', 'Hm. Good work. Now let me break it.', 'Big number. Don\'t get comfortable.', 'Congrats. Grudgingly.'],
    },
    talks: [
      ['Measured the board twice. Ready to win once.', [
        ['Measure your loss too.', 'Did that. It\'s zero millimetres.', ['Measure again.', 'Fine. Still zero. Precise.'], ['Nice tools.', 'Hand-made. Like my wins.']],
        ['Twice? Overkill.', 'Overkill is my favourite size.', ['Then lose twice.', 'Not in my blueprints.'], ['Okay, engineer.', 'Thank you. Finally, respect.']],
        ['I don\'t measure.', 'That\'s why things fall apart.', ['I\'m held together.', 'With tape, I bet.'], ['I just win.', 'We\'ll test that theory.']],
      ]],
      ['Hold still. I\'m fixing your strategy.', [
        ['It\'s not broken.', 'Everything\'s broken. Look closer.', ['Fix yours first.', 'Mine runs perfect. Every time.'], ['Fine, fix it.', 'Done. Now it loses properly.']],
        ['Fix this instead.', 'That\'s not a machine. That\'s attitude.', ['Same thing.', 'Ha. Okay, that was clever.'], ['Sorry.', 'Apology accepted. Loss pending.']],
        ['Thanks, I guess?', 'Don\'t thank me. Pay me.', ['In what?', 'In losing. Quietly.'], ['Charge it.', 'Your bill is getting long.']],
      ]],
      ['Tick tock. My gears don\'t wait.', [
        ['Mine spin faster.', 'You don\'t even have gears.', ['Brain gears.', 'Rusty ones. I can hear them.'], ['Imaginary ones.', 'Those are the slowest kind.']],
        ['Oil them, they squeak.', 'That\'s not squeak. That\'s power.', ['Sounds like squeak.', 'Your ears need fixing.'], ['Powerful squeak.', 'Exactly. Thank you.']],
        ['Then let\'s start.', 'Finally, someone efficient.', ['Efficient and fast.', 'Fast is easy. Right is hard.'], ['Efficient winner.', 'Wrong blueprint. Try again.']],
      ]],
      ['I built three robots this morning. Then breakfast.', [
        ['I built a sandwich.', 'Respectable. Not three robots.', ['It was delicious.', 'Okay, maybe better than robots.'], ['It had layers.', 'Layers are engineering. I\'ll allow it.']],
        ['Do they play better?', 'They play exactly like me. Perfect.', ['Copies are boring.', 'Boring and winning. Fine by me.'], ['Bring them.', 'They\'re charging. You\'re lucky.']],
        ['Show off.', 'It\'s not showing off if it\'s true.', ['Prove it.', 'Watch my hands. Fast hands.'], ['Okay, true.', 'Good. Now we play.']],
      ]],
      ['Every board is a machine. I know how they all work.', [
        ['This one\'s different.', 'They all say that. They\'re not.', ['This one bites.', 'Then I\'ll wear gloves.'], ['Okay, show me.', 'Open the panel. Watch.']],
        ['Then fix my luck.', 'Luck isn\'t a part. Skill is.', ['Sell me skill.', 'Not in stock. Sorry.'], ['Fair.', 'I\'m always fair. And right.']],
        ['How do I work?', 'Slowly. With a lot of noise.', ['Rude but funny.', 'Funny is a side feature.'], ['I\'m quiet!', 'Then the noise is your brain.']],
      ]],
      ['Careful. I hit back with a wrench.', [
        ['I\'m not scared.', 'Good. Scared hands shake.', ['Steady hands here.', 'We\'ll see on the board.'], ['Yours are shaking.', 'That\'s the engine running.']],
        ['A wrench? Really?', 'Metaphorically. Mostly.', ['Mostly?!', 'Just play. You\'ll be fine.'], ['Okay then.', 'Good. Tools away. Brains out.']],
        ['I hit faster.', 'Fast and sloppy. Classic.', ['Fast and clean.', 'Show me clean then.'], ['Sloppy wins too.', 'Not against precision.']],
      ]],
    ],
  },
  ar: {
    taunt: ['شغلك ده عايز صنايعي.', 'هات المفتاح ده، إنت مش فاهم.', 'كله سايب عندك.', 'صوت التروس دي؟ ده أنا جاي.'],
    win: ['الشغل الصح بيكسب.', 'اتظبطت. زي ما قلت.', 'كان لازم تسمع الكلام.', 'خلصت الشغلانة.'],
    lose: ['ترس فلت... بس.', 'هصلح نفسي وأرجعلك.', 'ماشي، شغلك نضيف المرة دي.', 'متفرحش أوي.'],
    team: ['هنشتغل صح. فاهم؟', 'إنت شيل وأنا أركّب.', 'مفيش لعب عيال، يلا.'],
    teamEnd: ['شغل نضيف. أنا مبسوط... شوية.', 'ده فريق يعرف يشتغل.', 'كويس. متتعودش.'],
    cutin: {
      first: ['مين اللي ركّب اللوحة دي؟ شغل مكلفت. أنا {n}.', 'البورد بتزيّق، جيت أصلحها على طريقتي.', 'تفتيش. متلمسش العدة.', 'موقع جديد، ونفس القاعدة: أنا أكسب.', 'سمعت صوت خبط... طلعت خطتك.', 'وقّعت حضور. مستواك بقى شغلي.', 'استنى. ده محتاج تصليح... وهبدأ بيك.', 'قست مرتين وجيت مرة. أنا {n}.', 'طلّعت العدة. نشوف المستوى ده هيستحمل.', 'صامولة سايبة هنا وصامولة هناك. لا لا.'],
      revenge: ['غلبتني؟ كتبت ملاحظات. كتير.', 'ركّبت نفسي من جديد عشان دي.', 'المرة اللي فاتت كان في مسمار سايب.', 'ظبطت وسنّيت وزهقت.', 'جيت أكمل الشغلانة.', 'التروس مبتنساش.'],
      tease: ['أهلًا باللي فكّكته المرة اللي فاتت.', 'لسه شغال بقطع غيار صيني؟', 'علّقت فوزي على الحيطة.', 'محتاج صيانة بعد آخر مرة؟', 'إنت تاني؟ هات عدة أحسن.', 'أنا كسبت وإنت زيّقت. فاكر؟'],
      long: ['غبت كتير. الصدا ملى المكان.', 'مستواك كبر... بس مش أحسن.', 'رجعت؟ المكان كان عايز صيانة من بدري.', 'أخيرًا.', 'كنت قربت أنسى صوتك.', 'أهلًا... على مضض.', 'رجعت؟ كويس. الحاجات بتبوظ من غيري.', 'كنت غايب... وأنا صلّحت كل حاجة مرتين.'],
      milestone: ['مستوى كبير. ماشي. جامد... شوية.', 'مناسبة؟ جبتلك مفتاح إنجليزي.', 'كل المستويات دي محتاجة تفتيش.', 'شغل حلو. سيبني أبوظه بقى.', 'رقم كبير. متتعودش على الراحة.', 'مبروك... غصب عني.'],
    },
    talks: [
      ['إيه البورد الكركوبة دي؟', [
        ['دي بورد عادية.', 'عادية يعني مهملة.', ['صلّحها إنت.', 'ده اللي هعمله وأنا بكسب.'], ['متتعبش نفسك.', 'أنا مش بتعب، أنا بشتغل.']],
        ['متكلمهاش كده.', 'هي اللي بتكلمني. بتزيّق.', ['مش سامع.', 'عشان ودنك مش مدربة.'], ['ماشي يا فنان.', 'صنايعي مش فنان.']],
        ['إنت اللي كركوبة.', 'أنا متصان كل يوم.', ['باين.', 'طبعًا باين.'], ['مش باين.', 'عينك محتاجة صيانة.']],
      ]],
      ['معاك عدة؟ ولا جاي بإيدك؟', [
        ['بإيدي.', 'الإيد لوحدها متكفيش.', ['تكفي وزيادة.', 'هنشوف لما تتعب.'], ['علمني.', 'مش بعلم ببلاش.']],
        ['معايا مخي.', 'المخ عدة كويسة لو متشحم.', ['متشحم كويس.', 'يبقى وريني.'], ['محتاج شحم.', 'واضح والله.']],
        ['ملكش دعوة.', 'ليا دعوة بكل حاجة بتزيّق.', ['أنا مش بزيّق.', 'بتزيّق من التوتر.'], ['خلاص يا عم.', 'يلا نشتغل.']],
      ]],
      ['أنا مبحبش الرغي. يلا.', [
        ['وأنا كمان.', 'كويس. أول حاجة صح منك.', ['وآخر حاجة؟', 'لما تخسر.'], ['شكرًا.', 'متشكرنيش، العب.']],
        ['بس إنت بترغي.', 'ده مش رغي، ده تعليمات.', ['مش محتاجها.', 'كلكم بتقولوا كده.'], ['ماشي يا ريّس.', 'ريّس، أيوه.']],
        ['ليه بتزعق؟', 'مش بزعق، ده صوت المكنة.', ['وطّيها.', 'مبتوطّاش.'], ['خلاص اتعودت.', 'كده أحسن.']],
      ]],
      ['كل ترس في مكانه. وإنت؟', [
        ['أنا كمان.', 'مش باين. في حاجة بتخبط.', ['ده قلبي.', 'يبقى قلبك عايز تظبيط.'], ['ده الحماس.', 'الحماس بيفك المسامير.']],
        ['معنديش تروس.', 'يبقى إنت ناقص.', ['ناقص إيه؟', 'ناقص دقة.'], ['ماشي.', 'متزعلش، ده تشخيص.']],
        ['تروسك صدّت.', 'صدا؟ عندي؟ أبدًا.', ['بص كويس.', 'بصيت. ده لمعان.'], ['بهزر.', 'متهزرش في الشغل.']],
      ]],
      ['خمس دقايق وأخلّص. أو أقل.', [
        ['خليها عشرة.', 'عشرة كتير على شغلانة صغيرة.', ['مش صغيرة.', 'كل حاجة صغيرة لما تتقن.'], ['ماشي يا متقن.', 'أيوه كده.']],
        ['أنا تلاتة.', 'تلاتة؟ هتبوظ حاجة.', ['مش هبوظ.', 'هشوف.'], ['هبوظها صح.', 'ده اسمه تخريب.']],
        ['مش مستعجل.', 'الشغل ميستناش.', ['أنا مستنيه.', 'يبقى إنت بطيء.'], ['براحتك.', 'لأ، على سرعتي.']],
      ]],
      ['لو اتلخبطت، متجيش تعيط.', [
        ['مش هتلخبط.', 'كلهم بيقولوا كده.', ['أنا غيرهم.', 'نشوف.'], ['وإنت؟', 'أنا مش بتلخبط، أنا مصنوع كده.']],
        ['هعيط عادي.', 'طب هاتلي منديل وإنت جاي.', ['حنين.', 'لأ، منظم.'], ['معاك منديل؟', 'معايا خرقة شحم.']],
        ['إنت اللي هتعيط.', 'التروس مبتعيطش.', ['بتزيّق.', 'الزيقة مش عياط.'], ['هنشوف.', 'هنشوف يا شاطر.']],
      ]],
    ],
  },
});
