import { voice } from './make';

/** Kit: orange toolbox with claw hands, handy, tricky, cheerful show-off. */
export default voice({
  en: {
    taunt: ['Need a hand? I have three.', 'Clamp down, you\'re falling behind!', 'Toolbox open. Your chances closed.'],
    win: ['Fixed it! The win, I mean.', 'Job done, tools packed.', 'Need a manual for next time?'],
    lose: ['Wrong tool for the job!', 'Okay, you out-fixed me.', 'Back in the box I go.'],
    team: ['Team toolbox, assemble!', 'I\'ll hand you what you need.', 'Let\'s fix this board up.'],
    teamEnd: ['Built that together!', 'Great teamwork, partner!', 'Same team next time?'],
    cutin: {
      first: ['Ta-da! {n} the toolbox, at your service!', 'Hi! I fix things. And break them. Mostly break.', 'Ooh, a fresh level! Got anything I can borrow?', 'Surprise visit! I brought gadgets!', 'Click-clack! New friend unlocked!', 'Pardon me, just testing a trick on you.', 'Ta-da! {n} the handy one is here!', 'Need a hand? I\'ve got four. Watch this.', 'I fix things. Then I break your streak.', 'New level? Let me take it apart!'],
      revenge: ['You beat me. I built a new trick for you!', 'Upgraded claws, upgraded plan!', 'I spent all night in the workshop. For you!', 'Last time was version one. Meet version two!', 'Revenge, with extra gadgets!', 'I kept your win as a blueprint. Now I fix it.'],
      tease: ['Hey, it\'s my favourite loser! Hi!', 'Still stuck since last time? I have a tool!', 'I won so hard my claws clapped.', 'Want me to go easy? Ha, no.', 'Look who came back for another lesson!', 'My best trick? Beating you. Again soon!'],
      long: ['Whoa! Where have you been? I polished my tools ten times!', 'Long time! You got a new level, I got new gadgets!', 'I missed you! Nobody falls for my tricks like you.', 'Welcome back, buddy!', 'You were gone so long my bolts got bored.', 'Hey stranger! Ready for a surprise?', 'You\'re back! I built you a welcome trap.', 'Long time! My tools got rusty waiting.'],
      milestone: ['Big level! I made you a gift! It explodes. Kidding!', 'Milestone! Time for my best trick!', 'Woo! Big number! Big prank!', 'Congrats! Here, hold this. Oops.', 'So many levels! You deserve chaos!', 'Party! I brought the tools and the trouble!'],
    },
    talks: [
      ['{n}\'s here! Every tool, every trick.', [
        ['I have tricks too.', 'One trick? I have a whole drawer.', ['Quality, not drawers.', 'My drawers have quality.'], ['Show me one.', 'Tada! ...It\'s a spoon.']],
        ['Tools won\'t save you.', 'There\'s a tool for saving too!', ['There isn\'t.', 'Hmm. Adding it to the list.'], ['Which one?', 'The win-wrench. Very rare.']],
        ['Lend me a tool?', 'Sure! It\'s the losing hammer.', ['Keep it.', 'Aww. Generous loser.'], ['I\'ll use it on you.', 'Wrong end! Ha!']],
      ]],
      ['Need a hand? I have three.', [
        ['Two is enough.', 'Two is slow. Three is fun.', ['Three is weird.', 'Weird and winning!'], ['Okay, fun.', 'Clap clap clap! See?']],
        ['Give me one.', 'After the match. Maybe.', ['Deal.', 'Shake on it! Pick a hand!'], ['Now!', 'Greedy! I like it.']],
        ['Keep your claws.', 'They\'re not claws. They\'re grabbers.', ['Same thing.', 'Grabbers grab wins.'], ['Okay, grabbers.', 'Thank you! Grab grab!']],
      ]],
      ['Open the lid... surprise! It\'s your defeat!', [
        ['Close the lid.', 'Too late! It\'s out! Run!', ['I\'ll catch it.', 'It\'s fast. Like me.'], ['Run where?', 'To the board! Go go go!']],
        ['That\'s your defeat.', 'Wrong box! Mine says "winner".', ['Labels lie.', 'Not mine! I printed it.'], ['Fine, check it.', 'Checked. Still winner.']],
        ['Lame surprise.', 'Ouch! I worked hard on that.', ['Work harder.', 'I\'ll build a better one!'], ['Okay, it was cute.', 'Yay! I knew it!']],
      ]],
      ['I fix things. Today I fix the score.', [
        ['The score\'s fine.', 'It\'s missing my win!', ['It\'s missing mine.', 'Then we both need tools!'], ['Add it if you can.', 'Watch me! Clank clank!']],
        ['Fix my phone first.', 'After the match. Fee: one win.', ['Too expensive.', 'Quality costs!'], ['Fine. Deal.', 'Pleasure doing business!']],
        ['Don\'t touch my score.', 'Too late. I tightened it.', ['Loosen it!', 'Wrong direction. Oops!'], ['Thanks?', 'Anytime! Free service.']],
      ]],
      ['Clamp down! This will be quick.', [
        ['Quick for who?', 'For both! Mostly for you.', ['We\'ll see.', 'I already saw. With my third eye!'], ['Mostly?', 'Okay, only for you.']],
        ['I like it slow.', 'Slow is for screws. Not me.', ['Screws hold things.', 'True. Respect to screws.'], ['Then hurry.', 'Hurrying! Clank!']],
        ['Clamped. Go.', 'Ooh, ready already!', ['Always ready.', 'Like a good toolbox!'], ['Stop talking.', 'Lid closed. Zip.']],
      ]],
      ['Hey! Want a sticker? It says "I lost to {n}".', [
        ['Make one for you.', 'I\'d never need it!', ['I\'ll print it.', 'Use my printer. It only prints wins.'], ['Never say never.', 'Okay... rarely say never.']],
        ['Sure, I\'ll frame it.', 'Wow, good sport! Rare!', ['I\'ll still win.', 'Then frame that too!'], ['Thanks.', 'Stick it on your forehead.']],
        ['No thanks.', 'You\'ll earn it soon anyway.', ['Doubt it.', 'I\'ll save one for you.'], ['Ha, funny.', 'I\'m a funny box!']],
      ]],
    ],
  },
  ar: {
    taunt: ['خد دي! صنعة إيدي.', 'تريكة صغيرة... وكبيرة عليك.', 'عندي عدة لكل مصيبة!', 'هوب! اتقفشت.'],
    win: ['تا دا! الخدعة نجحت.', 'كيت كسب بالكماشة!', 'كانت أسهل من فك مسمار.', 'عايز تعرف السر؟ لأ.'],
    lose: ['أوبس! العدة خانتني.', 'إنت عرفت التريكة؟ إزاي!', 'ماشي يا حريف، المرة دي.', 'هعمل اختراع جديد عشانك.'],
    team: ['فريق العدة جاهز!', 'إنت تحل وأنا أفك الألغاز.', 'عندي أداة لكل مشكلة، يلا!'],
    teamEnd: ['شغل حريفة!', 'إحنا اختراع ناجح!', 'تاني؟ عندي أفكار كتير!'],
    cutin: {
      first: ['تا دا! {n} صندوق العدة في خدمتك.', 'أهلًا! بصلّح حاجات... وببوظ أكتر.', 'مستوى جديد! معاك حاجة أستلفها؟', 'زيارة مفاجئة! وجبت معايا أدوات.', 'كليك كلاك! صاحب جديد!', 'لا مؤاخذة، بجرب تريكة عليك.', 'تا دا! {n} الأسطى وصل!', 'محتاج إيد؟ أنا معايا أربعة. بص.', 'أنا بصلّح الحاجات... وبعدين أكسر سلسلتك.', 'مستوى جديد؟ سيبني أفكّه حتة حتة!'],
      revenge: ['غلبتني؟ عملتلك تريكة جديدة!', 'كماشة جديدة وخطة جديدة!', 'سهرت في الورشة طول الليل عشانك.', 'دي النسخة التانية يا صاحبي.', 'تار بأدوات زيادة!', 'حفظت فوزك كتصميم، وجاي أصلّحه.'],
      tease: ['أهلًا بالخسران المفضل عندي!', 'لسه متزنق من آخر مرة؟ معايا أداة.', 'كسبت لدرجة إن الكماشة صقفت.', 'عايزني أهدى عليك؟ هه، لأ.', 'شوف مين رجع ياخد درس!', 'أحلى تريكة عندي؟ إني أغلبك.'],
      long: ['إنت فين كل ده؟ لمّعت العدة عشر مرات!', 'بقالنا كتير! إنت ليفل جديد وأنا أدوات جديدة.', 'وحشتني! محدش بيقع في تريكاتي زيك.', 'أهلًا يا صاحبي!', 'غبت لدرجة إن المسامير زهقت.', 'يا غريب! جاهز لمفاجأة؟', 'رجعت! عملتلك فخ ترحيب.', 'من زمان! العدة صدّت وأنا مستنيك.'],
      milestone: ['مستوى كبير! عملتلك هدية... بتفرقع. بهزر!', 'مناسبة! يبقى أحلى تريكة عندي.', 'رقم كبير، يبقى مقلب كبير!', 'مبروك! امسك دي... أوبس.', 'مستويات كتير! تستاهل شوية هرجلة.', 'حفلة! جبت العدة وجبت المشاكل.'],
    },
    talks: [
      ['بص الكماشة الجديدة! حلوة؟', [
        ['حلوة جدًا.', 'شكرًا! وبتقفش كويس.', ['تقفش إيه؟', 'نقاطك.'], ['خليها بعيد.', 'متقلقش... أو اقلق شوية.']],
        ['شكلها خطر.', 'هي خطر فعلًا، بس على البورد.', ['متجربهاش عليّا.', 'وعد... تقريبًا.'], ['جربها.', 'إنت اللي قلت!']],
        ['قديمة.', 'قديمة؟ دي لسه طالعة من الورشة!', ['ورشة مين؟', 'ورشتي، ومفيش أحسن منها.'], ['ماشي يا صنايعي.', 'صنايعي ونجم كمان.']],
      ]],
      ['عندي تريكة. عايز تشوفها؟', [
        ['وريني.', 'مش دلوقتي، لما تبقى مش واخد بالك.', ['هاخد بالي.', 'كلهم بيقولوا كده.'], ['خبيث.', 'حريف مش خبيث.']],
        ['لأ شكرًا.', 'هتشوفها غصب عنك.', ['هقفلّك.', 'مش هتعرف تقفل الصندوق.'], ['خلاص وريني.', 'كده أحسن.']],
        ['أنا عندي أحسن.', 'بجد؟ نبدّل؟', ['لأ.', 'يبقى مش عندك.'], ['ماشي.', 'إنت الأول.']],
      ]],
      ['كل حاجة عندي ليها أداة. حتى إنت.', [
        ['أنا ليا أداة؟', 'آه، مفك صغير يفكّك.', ['مش هتفكني.', 'دي مش مشكلة، عندي شاكوش.'], ['مفك ليه؟', 'عشان إنت مربوط أوي.']],
        ['ده تهديد؟', 'لأ، ده كتالوج.', ['كتالوج إيه؟', 'كتالوج خسارتك.'], ['كلامك حلو.', 'وعدتي أحلى.']],
        ['وأنا عندي حل ليك.', 'حل؟ جرّب تفتحني الأول.', ['هفتحك.', 'القفل ده بتاعي.'], ['مش محتاج.', 'يبقى نلعب.']],
      ]],
      ['أنا بصلّح... وساعات بفك. خمّن النهارده إيه.', [
        ['بتصلّح.', 'غلط! النهارده يوم فك.', ['يا خبر.', 'متخافش، هركّبك بعدين.'], ['ارحمني.', 'هرحمك لما أكسب.']],
        ['بتفك.', 'صح! خد نجمة... وخد خسارة.', ['شكرًا.', 'بلاش شكر، العب.'], ['مش هتفكني.', 'نشوف.']],
        ['مش فارقة.', 'فارقة! أنا مصنّف لكل حاجة.', ['مصنّف إيه؟', 'مصنّف حريف.'], ['ماشي.', 'يلا يا عم.']],
      ]],
      ['صندوقي مليان مفاجآت. أفتح واحدة؟', [
        ['افتح.', 'تراك تاك! مقلب.', ['مقلب إيه؟', 'هتعرف وإنت بتلعب.'], ['مش مضحك.', 'ده عشان لسه بدري.']],
        ['لأ، اقفله.', 'متأخرة، فتحته من بدري.', ['ليه؟', 'عشان أنا مستعجل أكسب.'], ['هقفله أنا.', 'جرّب.']],
        ['كلها لعب عيال.', 'لعب عيال بس بتغلب.', ['مش هتغلبني.', 'إنت اللي قلت.'], ['ماشي.', 'يلا بقى.']],
      ]],
      ['أنا مش بغش. أنا شاطر بس.', [
        ['أكيد؟', 'أكيد... بنسبة كبيرة.', ['قد إيه؟', 'كفاية إني أكسب.'], ['مش مصدقك.', 'متصدقنيش، شوف.']],
        ['ماشي يا شاطر.', 'أخيرًا حد معترف.', ['اعتراف مؤقت.', 'هيبقى دايم بعد الماتش.'], ['متتغرش.', 'ده مش غرور، ده اختراع.']],
        ['ده غش.', 'ده ذكاء صناعي... من صناعة إيدي.', ['هبلّغ.', 'بلّغ، أنا مسجّل براءة اختراع.'], ['خلاص.', 'يلا نلعب.']],
      ]],
    ],
  },
});
