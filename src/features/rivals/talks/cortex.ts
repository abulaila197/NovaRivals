import { voice } from './make';

/** Cortex: the smartest one here, and knows it; numbers, percentages, polite arrogance. */
export default voice({
  en: {
    taunt: ['I calculated your loss. 99.9%.', 'Think harder. Oh wait, you can\'t.', 'My second brain is bored.'],
    win: ['As my maths predicted.', 'Fascinating. You lost again.', 'Study more. A lot more.'],
    lose: ['An error in my data...', 'Hm. You exceeded my model.', 'I will recalculate.'],
    team: ['Two brains. Optimal.', 'I\'ll plan, you execute.', 'Our odds just doubled.'],
    teamEnd: ['Efficient work, partner.', 'You think well. Noted.', 'Results: excellent.'],
    cutin: {
      first: ['Greetings. I am {n}. Statistically, you\'ve heard of me.', 'I calculated this level would need me. 97% sure.', 'A new subject to study. How exciting.', 'I ran the numbers. You need a challenge.', 'Hello. I\'ve already predicted this level.', 'Pardon the interruption. It\'s for science.', 'Greetings. Your win chance just dropped 40%.', 'I ran a simulation. You lose in most of them.', 'A fine level. I\'ll improve it with my presence.', 'Hypothesis: you need a challenge. Testing now.'],
      revenge: ['You won last time. An anomaly. Correcting it.', 'I updated my model with your moves.', 'Your last win had a 3% chance. Enjoy the memory.', 'Recalculated. Optimised. Returned.', 'I reviewed the data for 40 hours.', 'Rematch probability: certain.'],
      tease: ['Ah, my favourite data point. The loss.', 'Shall we repeat the experiment?', 'Last time\'s result is in my thesis.', 'You again. Predictable.', 'Your losing streak is fascinating.', 'Hypothesis: you lose again. Testing now.'],
      long: ['You\'ve been absent for a statistically large time.', 'Your level increased. My interest did too. Slightly.', 'Welcome back. I kept your file updated.', 'Long gap. New data. Let\'s test.', 'I estimated your return. I was right.', 'Ah, a returning variable.', 'Your absence lasted far above average.', 'Welcome back. I updated my data on you.'],
      milestone: ['A significant number. Let me add noise.', 'Milestone detected. Difficulty adjusted. By me.', 'Impressive. I\'ll need a second brain for this.', 'Congratulations. Now, a pop quiz.', 'Your progress graph is beautiful. Let me bend it.', 'Big level. Big brain incoming.'],
    },
    talks: [
      ['I calculated 4,000 moves. You lose in all of them.', [
        ['You missed one.', 'Impossible. ...Which one?', ['The one I play.', 'Recalculating. Annoying.'], ['Not telling.', 'Fine. I\'ll find it in 0.2 seconds.']],
        ['Show your math.', 'You wouldn\'t understand it.', ['Try me.', 'x equals your loss. Clear?'], ['Probably not.', 'Honest. I respect that. A little.']],
        ['Math isn\'t everything.', 'Name one thing that isn\'t math.', ['Luck.', 'Luck is just math you can\'t do.'], ['Friendship.', '...Hm. Noted. Still winning.']],
      ]],
      ['Think harder. Oh wait, you can\'t.', [
        ['I\'m thinking now.', 'I can hear it. It\'s loud.', ['That\'s genius sound.', 'That\'s a fan. Overheating.'], ['Shh, I\'m working.', 'Take your time. I have plenty.']],
        ['Your head is huge.', 'Thank you. It has to fit everything.', ['Ego included.', 'Ego is a rounding error.'], ['Impressive.', 'Finally, a correct statement.']],
        ['Thinking is overrated.', 'Said every loser in history.', ['And every winner?', 'They were thinking. Like me.'], ['Okay, okay.', 'Good. Now lose logically.']],
      ]],
      ['Your win chance: 0.1%. I rounded up to be nice.', [
        ['How generous.', 'I\'m known for it.', ['Since when?', 'Since 0.4 seconds ago.'], ['Thanks, genius.', 'You\'re welcome, statistic.']],
        ['I\'ll take it.', 'Brave. Mathematically silly.', ['Silly wins sometimes.', 'Error. Does not compute.'], ['Watch me.', 'Watching. Taking notes.']],
        ['Round it to 100.', 'That\'s not how rounding works.', ['It is today.', 'Your confidence is a bug.'], ['Worth a try.', 'Creative. Wrong, but creative.']],
      ]],
      ['My second brain is bored. Entertain it.', [
        ['Second brain?!', 'Backup. In case I meet a smart one.', ['You just did.', 'Where? I don\'t see them.'], ['Lucky you.', 'Luck is math. I told you.']],
        ['I\'ll entertain both.', 'Bold. Both are hard to please.', ['Watch this then.', 'Brain one: curious. Brain two: still bored.'], ['I\'ll do my best.', 'Your best is my warm-up.']],
        ['Not my job.', 'Then lose fast. That\'s entertaining.', ['No way.', 'Then surprise me. Please.'], ['Ha. Funny.', 'I\'m also funny. Obviously.']],
      ]],
      ['Fun fact: I read every puzzle book. Twice.', [
        ['I wrote one.', 'Was it good? Be honest.', ['Bestseller.', 'Then I read it. Three times.'], ['It was okay.', 'Honest. Rare. Respect.']],
        ['Did you enjoy them?', 'Enjoy? I memorised them.', ['That\'s sad.', '...It was a bit lonely.'], ['That\'s cool.', 'Thank you. Finally, taste.']],
        ['Books don\'t play.', 'Books teach. I play.', ['And lose?', 'Not in chapter one.'], ['Teach me then.', 'Chapter one: lose gracefully.']],
      ]],
      ['Shall we test your brain?', [
        ['Test away.', 'Question one: why are you here?', ['To win.', 'Wrong. Next question.'], ['To learn.', 'Correct! Lesson: I win.']],
        ['Test yours.', 'Did that. Scored 200%.', ['That\'s impossible.', 'For you. Not for me.'], ['Show off.', 'Stating facts isn\'t showing off.']],
        ['No tests, please.', 'Afraid of grades?', ['A little.', 'Don\'t worry. I grade gently.'], ['Never!', 'Then let\'s begin. Pencils up.']],
      ]],
    ],
  },
  ar: {
    taunt: ['حسبتها... خسرت.', 'فكر. أوه، لأ، مش هينفع.', 'نسبة نجاحك؟ صفر فاصلة.', 'مخي التاني بيضحك.'],
    win: ['النتيجة متوقعة تمامًا.', 'المعادلة اتحلت.', 'ذاكر يا عزيزي.', 'الأرقام مبتكدبش.'],
    lose: ['خطأ في البيانات... أكيد.', 'مثير. هعيد الحسبة.', 'خرجت برّه النموذج بتاعي.', 'لحظة... إزاي؟'],
    team: ['مخين... ده مثالي.', 'أنا أخطط وإنت تنفذ.', 'فرصنا اتضاعفت بالحساب.'],
    teamEnd: ['أداء بكفاءة عالية.', 'عقلك مش وحش... اتسجل.', 'نتيجة ممتازة. متوقعة.'],
    cutin: {
      first: ['تحياتي. أنا {n}. غالبًا سمعت عني.', 'عملت الحسبة، المستوى ده ناقصه أنا. ٩٧٪.', 'حالة جديدة للدراسة. شيء مثير.', 'حسبتها، إنت محتاج تحدي.', 'أهلًا. توقعت المستوى ده من بدري.', 'آسف على المقاطعة... عشان العلم.', 'أهلًا. فرصتك في الكسب نزلت ٤٠٪ دلوقتي.', 'عملت محاكاة، وفي أغلبها إنت خسران.', 'مستوى لطيف. وجودي هيحسّنه.', 'فرضيتي: إنت محتاج تحدي. يلا نجرب.'],
      revenge: ['كسبتني؟ دي حالة شاذة. وجاي أصححها.', 'حدّثت النموذج بحركاتك.', 'فوزك كان فرصته ٣٪. استمتع بالذكرى.', 'حسبت وظبطت ورجعت.', 'راجعت البيانات ٤٠ ساعة.', 'احتمال الريماتش: مؤكد.'],
      tease: ['آه، أحلى نقطة في البيانات: خسارتك.', 'نعيد التجربة؟', 'نتيجة المرة اللي فاتت في رسالة الدكتوراه بتاعتي.', 'إنت تاني؟ متوقع.', 'سلسلة خسايرك ظاهرة مثيرة.', 'الفرضية: هتخسر تاني. بنختبر دلوقتي.'],
      long: ['غبت فترة كبيرة إحصائيًا.', 'مستواك زاد... واهتمامي زاد. شوية.', 'أهلًا تاني. ملفك متحدث.', 'فجوة طويلة وبيانات جديدة. نختبر.', 'توقعت رجوعك. وكنت صح.', 'آه، متغير راجع.', 'غيابك كان أطول من المتوسط بكتير.', 'حمدلله على السلامة. حدّثت بياناتك عندي.'],
      milestone: ['رقم مهم. هضيفله شوية تشويش.', 'اكتشفت مناسبة. الصعوبة اتظبطت... بإيدي.', 'جامد. محتاج مخي التاني للموضوع ده.', 'مبروك. ودلوقتي امتحان مفاجئ.', 'منحنى تقدمك جميل. هعوجه شوية.', 'مستوى كبير. مخ كبير جاي.'],
    },
    talks: [
      ['حسبت احتمالات الماتش ده. عايز تعرفها؟', [
        ['قولي.', '٩٤٪ ليّا. والباقي سهو.', ['سهو مين؟', 'سهو مني لو اتعطفت.'], ['حسابك غلط.', 'الحساب بتاعي بيتراجع مرتين.']],
        ['مش عايز.', 'الجهل نعمة... ليك.', ['ماشي.', 'كويس، ركز إنت.'], ['قولها بقى.', 'شفت؟ الفضول غلب.']],
        ['وأنا حسبت.', 'بجد؟ طلعلك كام؟', ['١٠٠٪.', 'ده مش حساب، ده أمل.'], ['سر.', 'يعني محسبتش.']],
      ]],
      ['عندي مخين. حاسس بالظلم؟', [
        ['شوية.', 'طبيعي. الظلم حقيقة علمية هنا.', ['مش علمي.', 'كل حاجة علمية لو فكرت.'], ['هعيش.', 'شجاع... إحصائيًا.']],
        ['مخ واحد يكفي.', 'لو كان شغال كويس.', ['شغال.', 'هنشوف الأداء.'], ['شغال نص نص.', 'صراحة حلوة.']],
        ['التاني بيعمل إيه؟', 'بيحسب وأنا بتكلم.', ['يحسب إيه؟', 'وقت خسارتك بالثانية.'], ['مخيف.', 'مدهش، مش مخيف.']],
      ]],
      ['سؤال بسيط: إنت ذاكرت؟', [
        ['ذاكرت.', 'كام ساعة؟', ['ساعتين.', 'أنا ذاكرت ٢٠٠.'], ['كتير.', 'كتير مش رقم.']],
        ['مش محتاج.', 'الكل بيقولها... قبل الامتحان.', ['أنا غيرهم.', 'ده هيبان في النتيجة.'], ['ماشي.', 'حلو، نبدأ.']],
        ['وإنت؟', 'أنا الكتاب نفسه.', ['كتاب ممل.', 'الممل بيكسب.'], ['مغرور.', 'دقيق، مش مغرور.']],
      ]],
      ['البورد دي معادلة. وأنا بحب المعادلات.', [
        ['وأنا بحب الألغاز.', 'الألغاز معادلات ملخبطة.', ['يبقى هفكها.', 'بعد ما أفكها أنا.'], ['ماشي.', 'يلا نشوف.']],
        ['أنا بكره الرياضة.', 'ده باين في سرعتك.', ['عيب.', 'ده تحليل، مش عيب.'], ['اتعلمت.', 'كويس، كمل تعلم.']],
        ['المعادلة ليها حل واحد.', 'برافو. والحل ده أنا.', ['أنا كمان حل.', 'حل غلط.'], ['ماشي يا عبقري.', 'عبقري... أخيرًا اعتراف.']],
      ]],
      ['سرعتك الحالية مش كفاية. بس ده رأيي العلمي.', [
        ['رأيك غلط.', 'الرأي العلمي مبيغلطش.', ['بيغلط ساعات.', 'مرة كل مليون.'], ['هثبت.', 'التجربة هي الحكم.']],
        ['هسرّع.', 'هسجل الزيادة.', ['سجّل.', 'بسجل من دلوقتي.'], ['متسجلش.', 'كل حاجة بتتسجل.']],
        ['وسرعتك؟', 'ثابتة ومثالية.', ['ممل.', 'الثبات مش ملل.'], ['حظك حلو.', 'مفيش حظ، في حساب.']],
      ]],
      ['هسيبك تبدأ الأول. ميزة صغيرة.', [
        ['مش محتاجها.', 'الكبرياء مكلفة.', ['ادفعها.', 'إنت اللي هتدفع.'], ['خلاص هاخدها.', 'قرار عقلاني.']],
        ['شكرًا.', 'العفو. برضه هكسب.', ['متأكد؟', '٩٤٪ متأكد.'], ['ماشي.', 'ابدأ.']],
        ['ده فخ.', 'ذكي! بس ده مش فخ.', ['أمال إيه؟', 'شفقة علمية.'], ['برضه فخ.', 'براحتك.']],
      ]],
    ],
  },
});
