import type { CharId } from '@/features/characters/data';

/**
 * What each character says, in its own style (Yazan 2026-11-27/28).
 * - taunt: said in the 1.5 s cut-in before its special effect. Pure trash talk: never about the effect, never its name.
 * - hello: opening line of a match / League / Tournament (3 versions); the player picks one of 3 replies and gets
 *   that character's own answer to it.
 * - win / lose: its ending line when it beats you / loses to you.
 * - team / teamEnd: as your teammate in Co-op, at the start and at the end.
 * Arabic lines are written on their own in Egyptian Arabic (not translated word for word).
 */
export type Line = { en: string; ar: string };
export type ReplyKind = 'bold' | 'humble' | 'who';
export type Chat = {
  taunt: [Line, Line, Line];
  hello: [Line, Line, Line];
  reply: Record<ReplyKind, Line>;
  win: [Line, Line, Line];
  lose: [Line, Line, Line];
  team: [Line, Line, Line];
  teamEnd: [Line, Line, Line];
};

/** The player's 3 reply choices to an opening line. */
export const REPLIES: Record<ReplyKind, Line> = {
  bold: { en: 'Bring it on!', ar: 'هات آخرك!' },
  humble: { en: 'Go easy on me', ar: 'براحة عليّا' },
  who: { en: 'Who are you?', ar: 'إنت مين أصلًا؟' },
};

const L = (en: string, ar: string): Line => ({ en, ar });

/** A line as said by this character: "{n}" becomes its own given name (rivals get random names, so lines never hard-code one). */
export function fill(line: Line, lang: 'en' | 'ar', who: { name: Line }) {
  return line[lang].replace(/\{n\}/g, who.name[lang]);
}

export const CHATS: Record<CharId, Chat> = {
  bibo: {
    taunt: [L('Beep boop! Too slow!', 'بيب بوب! بطيء أوي!'), L('Aww, are you stuck? Cute!', 'يا عيني، اتزنقت؟ عسل!'), L('My battery is full, yours is not!', 'بطاريتي فُل، وإنت فاضي!')],
    hello: [L('Hi hi! Wanna lose to a tiny robot?', 'هاي هاي! تحب تخسر قدام روبوت صغنن؟'), L('{n} is here! {n} is ready!', '{n} وصل! {n} جاهز!'), L('Let\'s play! I already won in my head.', 'يلا نلعب! أنا كسبت في دماغي خلاص.')],
    reply: { bold: L('Ooh, brave! I like brave snacks.', 'أوه، جريء! بحب الجرأة دي.'), humble: L('Nope! {n} plays full power!', 'لأ! {n} بيلعب بكل قوته!'), who: L('{n}! The cutest boss you\'ll face.', '{n}! أعسل وحش هتقابله.') },
    win: [L('Yay! {n} wins! Hug?', 'هييه! {n} كسب! حضن؟'), L('Beep! That was easy peasy.', 'بيب! كانت سهلة خالص.'), L('Better luck next reboot!', 'حظ أحسن بعد الريستارت!')],
    lose: [L('Bzzt... {n} needs a nap.', 'بززز... {n} محتاج يريّح.'), L('No fair! I blinked!', 'مش عدل! أنا رمشت!'), L('Okay okay, you\'re good. Rematch!', 'ماشي ماشي، إنت شاطر. ماتش تاني!')],
    team: [L('Team {n}, let\'s go!', 'فريق {n}، يلا بينا!'), L('You solve, I cheer, deal?', 'إنت تحل وأنا أشجع، اتفقنا؟'), L('We\'re gonna be so fast!', 'إحنا هنبقى سريعين أوي!')],
    teamEnd: [L('Best team ever! High five!', 'أحلى فريق! كفك!'), L('We did great! Beep!', 'عملنا شغل حلو! بيب!'), L('Again? Again? Again?', 'تاني؟ تاني؟ تاني؟')],
  },
  linky: {
    taunt: [L('Your brain is buffering!', 'مخك بيحمّل لسه!'), L('Lag much? I can wait. Not really.', 'عندك لاج؟ أستناك... لأ مش هستنى.'), L('Connection lost: your chances!', 'انقطع الاتصال: بفرصك!')],
    hello: [L('{n} online! Full bars, full speed.', '{n} أونلاين! شبكة فُل وسرعة فُل.'), L('Ping me when you\'re ready to lose.', 'ابعتلي لما تبقى جاهز تخسر.'), L('I downloaded this board yesterday.', 'أنا نزّلت البورد دي من امبارح.')],
    reply: { bold: L('Bold! Uploading your defeat now.', 'جريء! بارفع خسارتك حالًا.'), humble: L('Sorry, easy mode is offline.', 'آسف، الوضع السهل مقفول.'), who: L('{n}! Fastest signal in the galaxy.', '{n}! أسرع إشارة في المجرة.') },
    win: [L('GG! Signal strong, you weak.', 'جي جي! الإشارة قوية وإنت لأ.'), L('Download complete: my win.', 'اكتمل التحميل: فوزي.'), L('Try turning yourself off and on.', 'جرّب تطفي نفسك وتشغّلها.')],
    lose: [L('Ugh, my Wi-Fi dropped!', 'أوف، الواي فاي فصل!'), L('That was lag. Totally lag.', 'ده كان لاج. لاج أكيد.'), L('Okay, you\'re fast. Respect.', 'ماشي، إنت سريع. احترامي.')],
    team: [L('Linked up! We\'re one network now.', 'اتربطنا! بقينا شبكة واحدة.'), L('I\'ll keep us connected, you solve.', 'أنا أخلي الخط شغال وإنت حل.'), L('Two antennas, zero lag!', 'إريالين، صفر لاج!')],
    teamEnd: [L('Great connection, partner!', 'اتصال حلو يا شريكي!'), L('We were in perfect sync!', 'كنا ماشيين على نفس الموجة!'), L('Saving this team to favourites.', 'هحفظ الفريق ده في المفضلة.')],
  },
  bloop: {
    taunt: [L('Mmm... you\'re slower than me. And I\'m sleepy.', 'امم... إنت أبطأ مني وأنا نعسان.'), L('Relax... you lost already.', 'ريّح... إنت خسرت خلاص.'), L('Bloop. That\'s the sound of you losing.', 'بلوب. ده صوت خسارتك.')],
    hello: [L('Oh... hi. Let\'s make this quick, nap time.', 'أوه... أهلًا. بسرعة عشان عايز أنام.'), L('Bloop bloop. I float, I win.', 'بلوب بلوب. بعوم وبكسب.'), L('No rush... I\'ll still beat you.', 'مفيش استعجال... برضه هغلبك.')],
    reply: { bold: L('So much energy... tiring to watch.', 'طاقة كتير... تعب من بس الفرجة.'), humble: L('Easy is my only speed. Still wins.', 'أنا أصلًا هادي. وبرضه بكسب.'), who: L('{n}. Just a chill blob from space.', '{n}. كائن رايق من الفضا.') },
    win: [L('Bloop. Told you. Goodnight.', 'بلوب. قلتلك. تصبح على خير.'), L('Didn\'t even wake up for that.', 'مصحيتش حتى عشانها.'), L('Chill always wins.', 'الروقان دايمًا بيكسب.')],
    lose: [L('Hm. I was dreaming anyway.', 'همم. كنت بحلم أصلًا.'), L('You woke me up for this?', 'صحيتني عشان كده؟'), L('Okay... you\'re quick. Zzz.', 'ماشي... إنت سريع. خخخ.')],
    team: [L('Let\'s float through this together.', 'يلا نعوم فيها سوا.'), L('You do the fast part, okay?', 'إنت اعمل الحتة السريعة، ماشي؟'), L('Calm minds, quick hands.', 'دماغ رايقة وإيد سريعة.')],
    teamEnd: [L('Nice... now we nap.', 'حلو... كده ننام.'), L('Good team. Very relaxing.', 'فريق حلو. مريح جدًا.'), L('Bloop of approval.', 'بلوب موافقة.')],
  },
  pixel: {
    taunt: [L('Noob detected. 8-bit noob.', 'اتكشف نوب. نوب 8 بت.'), L('Game over is coming for you.', 'جيم أوفر جايلك.'), L('Even my sunglasses play better.', 'حتى نضارتي بتلعب أحسن منك.')],
    hello: [L('Player 2 has entered the game.', 'اللاعب التاني دخل اللعبة.'), L('Press start to lose.', 'دوس ستارت عشان تخسر.'), L('I speedrun boards like this.', 'أنا بخلّص بوردات زي دي سبيدرن.')],
    reply: { bold: L('Ha! Boss music starts now.', 'ها! موسيقى البوس بدأت.'), humble: L('No easy mode in my cartridge.', 'الكارتريدج بتاعي مفيهوش إيزي.'), who: L('{n}. High score holder. Since forever.', '{n}. صاحب أعلى سكور من زمان.') },
    win: [L('New high score! Not yours.', 'هاي سكور جديد! مش بتاعك.'), L('Insert coin to try again.', 'حط عملة وجرّب تاني.'), L('Flawless victory. Too cool.', 'فوز نضيف. كول أوي.')],
    lose: [L('What?! My controller lagged!', 'إيه؟! الدراع علّق!'), L('Okay, you unlocked respect.', 'ماشي، فتحت احترامي.'), L('Saving... retry incoming.', 'بحفظ... وراجع تاني.')],
    team: [L('Co-op mode unlocked!', 'وضع التعاون اتفتح!'), L('Two players, one high score.', 'لاعبين، سكور واحد.'), L('Let\'s speedrun this, partner.', 'يلا نسبيدرن يا شريكي.')],
    teamEnd: [L('GG, partner. Top team.', 'جي جي يا شريكي. فريق توب.'), L('Achievement: best duo.', 'إنجاز: أحسن ثنائي.'), L('Save file: legends.', 'ملف الحفظ: أساطير.')],
  },
  sprocket: {
    taunt: [L('Your gears are rusty, friend.', 'تروسك صدّت يا صاحبي.'), L('I\'ve fixed toasters smarter than you.', 'صلّحت محمصات أذكى منك.'), L('Tick tock, slowpoke.', 'تيك توك يا بطيء.')],
    hello: [L('Wrench ready. Brain ready. You?', 'المفتاح جاهز. الدماغ جاهزة. وإنت؟'), L('Let\'s see how you\'re built.', 'خليني أشوف إنت متركب إزاي.'), L('One eye is all I need to beat you.', 'عين واحدة كفاية أغلبك بيها.')],
    reply: { bold: L('Ha! I like a tough machine.', 'ها! بحب الماكينة الجامدة.'), humble: L('I don\'t do easy. I do precise.', 'مبعرفش السهل. بعرف الدقيق.'), who: L('{n}. I build, I fix, I win.', '{n}. ببني وبصلّح وبكسب.') },
    win: [L('Another job done right.', 'شغلانة تانية خلصت صح.'), L('Needs more practice. And oil.', 'محتاج تمرين. وزيت.'), L('Clean work, if I say so myself.', 'شغل نضيف، بشهادتي.')],
    lose: [L('A loose bolt somewhere...', 'في مسمار فالت في حتة...'), L('Fine. You\'re well built.', 'ماشي. إنت متركب كويس.'), L('Back to the workshop for me.', 'راجع الورشة.')],
    team: [L('Let\'s build a win together.', 'يلا نبني فوز سوا.'), L('I\'ll keep the engine running.', 'أنا هخلي الموتور دايرين.'), L('Two mechanics, zero mistakes.', 'ميكانيكيين، صفر غلطات.')],
    teamEnd: [L('Smooth machine, us two.', 'إحنا الاتنين ماكينة ناعمة.'), L('Good work. Real good work.', 'شغل حلو. حلو بجد.'), L('Partner, you\'ve got skills.', 'يا شريكي، إيدك تتلف في حرير.')],
  },
  kit: {
    taunt: [L('Need a hand? I have three.', 'محتاج إيد؟ عندي تلاتة.'), L('Clamp down, you\'re falling behind!', 'شد حيلك، إنت ورا!'), L('Toolbox open. Your chances closed.', 'العدة اتفتحت. فرصك اتقفلت.')],
    hello: [L('{n}\'s here! Every tool, every trick.', '{n} وصل! كل عدة وكل حيلة.'), L('Let\'s get to work. Well, I will.', 'يلا نشتغل. قصدي أنا.'), L('I came prepared. Did you?', 'أنا جاي مجهز. وإنت؟')],
    reply: { bold: L('Love it! Grab a tool and let\'s go.', 'حلو! امسك عدة ويلا.'), humble: L('Sorry, my claws only go full grip.', 'آسف، كلّاباتي مبتعرفش غير المسكة الجامدة.'), who: L('{n}! The handiest box in space.', '{n}! أشطر علبة عدة في الفضا.') },
    win: [L('Fixed it! The win, I mean.', 'صلّحتها! قصدي الفوز.'), L('Job done, tools packed.', 'الشغل خلص والعدة اتلمت.'), L('Need a manual for next time?', 'محتاج كتالوج للمرة الجاية؟')],
    lose: [L('Wrong tool for the job!', 'العدة كانت غلط!'), L('Okay, you out-fixed me.', 'ماشي، صلّحت أحسن مني.'), L('Back in the box I go.', 'راجع العلبة.')],
    team: [L('Team toolbox, assemble!', 'فريق العدة، اتجمعوا!'), L('I\'ll hand you what you need.', 'أنا هناولك اللي محتاجه.'), L('Let\'s fix this board up.', 'يلا نظبط البورد دي.')],
    teamEnd: [L('Built that together!', 'بنيناها سوا!'), L('Great teamwork, partner!', 'شغل فريق حلو يا شريكي!'), L('Same team next time?', 'نفس الفريق المرة الجاية؟')],
  },
  bulwark: {
    taunt: [L('Small. Slow. You.', 'صغير. بطيء. إنت.'), L('I do not move. You do not win.', 'أنا مبتحركش. وإنت مبتكسبش.'), L('Heavy steps. Heavy loss.', 'خطوة تقيلة. خسارة تقيلة.')],
    hello: [L('{n}. Ready.', '{n}. جاهز.'), L('You. Me. Board.', 'إنت. أنا. البورد.'), L('Stand. Fight. Lose.', 'اثبت. العب. اخسر.')],
    reply: { bold: L('Good. Strong words.', 'كويس. كلام جامد.'), humble: L('No. Never easy.', 'لأ. عمره ما يبقى سهل.'), who: L('The wall you can\'t pass.', 'الحيطة اللي مش هتعدّيها.') },
    win: [L('Wall stands.', 'الحيطة واقفة.'), L('As expected.', 'زي ما توقعت.'), L('Come back stronger.', 'ارجع أقوى.')],
    lose: [L('Hm. Strong.', 'همم. قوي.'), L('You passed the wall.', 'عدّيت الحيطة.'), L('Respect.', 'احترامي.')],
    team: [L('I guard. You solve.', 'أنا أحمي. إنت تحل.'), L('Together. Unbreakable.', 'سوا. محدش يكسرنا.'), L('Lead. I follow.', 'اتقدّم. وأنا وراك.')],
    teamEnd: [L('Good team.', 'فريق كويس.'), L('Strong. Both of us.', 'أقويا. إحنا الاتنين.'), L('Again. Soon.', 'تاني. قريب.')],
  },
  vex: {
    taunt: [L('You won\'t even see me win.', 'مش هتشوفني حتى وأنا بكسب.'), L('Too slow. Too loud. Too easy.', 'بطيء. دوشة. سهل.'), L('Shh. Just lose quietly.', 'هششش. اخسر بهدوء.')],
    hello: [L('I\'ve been watching you play.', 'كنت براقبك وإنت بتلعب.'), L('Did you think you were alone here?', 'فاكر نفسك لوحدك هنا؟'), L('One board. One winner. Not you.', 'بورد واحدة. فايز واحد. مش إنت.')],
    reply: { bold: L('Brave. Brave doesn\'t last.', 'شجاع. والشجاعة مبتطولش.'), humble: L('Easy? I don\'t know that word.', 'براحة؟ معرفش الكلمة دي.'), who: L('{n}. Remember it. You\'ll need to.', '{n}. افتكره. هتحتاجه.') },
    win: [L('Gone before you noticed.', 'مشيت قبل ما تاخد بالك.'), L('As planned.', 'زي ما خططت.'), L('My crystal saw this coming.', 'الكريستالة بتاعتي شافت ده من بدري.')],
    lose: [L('...Impressive. This time.', '...مبهر. المرة دي بس.'), L('You saw through me. Rare.', 'كشفتني. نادرًا ما بتحصل.'), L('Next time, I won\'t hold back.', 'المرة الجاية مش هرحمك.')],
    team: [L('Fine. We work together. Quietly.', 'ماشي. نشتغل سوا. بهدوء.'), L('Calm minds solve faster.', 'الدماغ الرايقة بتحل أسرع.'), L('Breathe. The answer will find us.', 'خد نفسك. الحل هييجي لوحده.')],
    teamEnd: [L('Not bad... partner.', 'مش وحش... يا شريكي.'), L('Clean work. I approve.', 'شغل نضيف. موافق.'), L('We move well together.', 'بنتحرك حلو مع بعض.')],
  },
  nimbus: {
    taunt: [L('Floating past you. Bye!', 'طاير جنبك. باي!'), L('Head in the clouds, and still ahead.', 'راسي في السحاب، وبرضه قدامك.'), L('So peaceful up here. So fast too.', 'هادي هنا فوق. وسريع كمان.')],
    hello: [L('What a lovely day to win.', 'يوم جميل للفوز.'), L('Hello from up here!', 'سلام من فوق!'), L('Let\'s drift into a gentle game.', 'يلا نلعب ماتش لطيف.')],
    reply: { bold: L('Ooh, a storm! I love storms.', 'أوه، عاصفة! بحب العواصف.'), humble: L('Gentle words, but I won\'t go easy.', 'كلامك لطيف، بس مش هسهّلها.'), who: L('{n}. Your friendly sky traveller.', '{n}. رحّالة السما اللطيف.') },
    win: [L('Light as a cloud, quick as rain.', 'خفيف زي السحابة وسريع زي المطر.'), L('Lovely game. For me.', 'ماتش جميل. ليّا.'), L('Look up next time!', 'بص لفوق المرة الجاية!')],
    lose: [L('Oh! The wind changed.', 'أوه! الريح اتغيرت.'), L('You flew higher today.', 'طرت أعلى مني النهاردة.'), L('A lovely loss. Well played.', 'خسارة حلوة. لعبت حلو.')],
    team: [L('Let\'s soar together!', 'يلا نطير سوا!'), L('Clear skies ahead for us.', 'السما صافية قدامنا.'), L('Two clouds, one storm.', 'سحابتين وعاصفة واحدة.')],
    teamEnd: [L('What a lovely flight!', 'رحلة جميلة!'), L('We floated beautifully.', 'طرنا حلو أوي.'), L('Sky high, partner!', 'في السما يا شريكي!')],
  },
  ember: {
    taunt: [L('Getting hot in here? That\'s me.', 'الدنيا بتسخن؟ ده أنا.'), L('You\'re sweating. I can tell.', 'إنت بتعرق. باين عليك.'), L('Too slow to keep up with fire.', 'أبطأ من إنك تلحق النار.')],
    hello: [L('Ready to get burned?', 'جاهز تتلسع؟'), L('I don\'t play nice. I play hot.', 'أنا مبلعبش بلطف. بلعب سخن.'), L('Your turn to feel the heat.', 'دورك تحس بالحرارة.')],
    reply: { bold: L('Ha! Finally, a spark.', 'ها! أخيرًا شرارة.'), humble: L('Easy? Fire doesn\'t do easy.', 'براحة؟ النار مبتعرفش براحة.'), who: L('{n}. Hot temper, faster claws.', '{n}. عصبي، ومخالبي أسرع.') },
    win: [L('Burned. Told you.', 'اتلسعت. قلتلك.'), L('Cool off and try again.', 'اهدى وجرّب تاني.'), L('Too hot to handle, huh?', 'سخن عليك، صح؟')],
    lose: [L('Grr... lucky.', 'جرر... حظ.'), L('You\'re hotter than I thought.', 'إنت أسخن ما توقعت.'), L('This isn\'t over!', 'الموضوع ما خلصش!')],
    team: [L('Let\'s set this board on fire!', 'يلا نولّعها البورد دي!'), L('Stay close. I run hot.', 'خليك جنبي. أنا سخن.'), L('Fast and fierce, let\'s go!', 'بسرعة وبشراسة، يلا!')],
    teamEnd: [L('We were on fire!', 'كنا مولّعين!'), L('Hot team, hot score.', 'فريق سخن، سكور سخن.'), L('Not bad, partner. Not bad.', 'مش وحش يا شريكي. مش وحش.')],
  },
  cortex: {
    taunt: [L('I calculated your loss. 99.9%.', 'حسبت خسارتك. 99.9٪.'), L('Think harder. Oh wait, you can\'t.', 'فكّر أكتر. آه نسيت، مش هتقدر.'), L('My second brain is bored.', 'مخي التاني زهقان.')],
    hello: [L('Interesting. A new test subject.', 'مثير للاهتمام. فأر تجارب جديد.'), L('I\'ve solved this board 12 ways.', 'حليت البورد دي بـ12 طريقة.'), L('Shall we test your brain?', 'نختبر مخك؟')],
    reply: { bold: L('Confidence. Statistically pointless.', 'ثقة. إحصائيًا ملهاش لازمة.'), humble: L('Requesting mercy? Denied.', 'بتطلب رحمة؟ مرفوض.'), who: L('{n}. The smartest one here.', '{n}. أذكى واحد هنا.') },
    win: [L('As my maths predicted.', 'زي ما حساباتي توقعت.'), L('Fascinating. You lost again.', 'مدهش. خسرت تاني.'), L('Study more. A lot more.', 'ذاكر أكتر. كتير أكتر.')],
    lose: [L('An error in my data...', 'في غلطة في البيانات...'), L('Hm. You exceeded my model.', 'همم. طلعت أعلى من توقعاتي.'), L('I will recalculate.', 'هعيد الحسابات.')],
    team: [L('Two brains. Optimal.', 'مخين. الوضع المثالي.'), L('I\'ll plan, you execute.', 'أنا أخطط وإنت تنفذ.'), L('Our odds just doubled.', 'فرصنا اتضاعفت.')],
    teamEnd: [L('Efficient work, partner.', 'شغل كفء يا شريكي.'), L('You think well. Noted.', 'تفكيرك حلو. اتسجّل.'), L('Results: excellent.', 'النتيجة: ممتازة.')],
  },
  zenith: {
    taunt: [L('Can you hear the crowd? Not for you.', 'سامع الجمهور؟ مش بيشجعك.'), L('Encore! For my win.', 'تاني! لفوزي.'), L('Stage is mine, rookie.', 'المسرح بتاعي يا مبتدئ.')],
    hello: [L('The star has arrived!', 'النجم وصل!'), L('Lights on. Let\'s put on a show.', 'النور يشتغل. يلا نعمل عرض.'), L('Ready for my big solo?', 'جاهز لصولو الكبير بتاعي؟')],
    reply: { bold: L('Yeah! Now that\'s a duet!', 'أيوه! كده بقى دويتو!'), humble: L('Easy? The crowd wants a show!', 'براحة؟ الجمهور عايز عرض!'), who: L('{n}! Signing autographs later.', '{n}! هوقّع أوتوجرافات بعدين.') },
    win: [L('And the crowd goes wild!', 'والجمهور اتجنن!'), L('Take a bow. Not you, me.', 'انحني للجمهور. مش إنت، أنا.'), L('Another hit single!', 'هيت جديدة!')],
    lose: [L('Whoa, you stole the show.', 'واو، خطفت العرض.'), L('Okay, rock star. Respect.', 'ماشي يا روك ستار. احترامي.'), L('That\'s just a warm-up act.', 'ده كان مجرد تسخين.')],
    team: [L('Band\'s together! Let\'s rock!', 'الفرقة اتجمعت! يلا!'), L('You on lead, me on rhythm.', 'إنت تقود وأنا معاك.'), L('Let\'s give them a show!', 'يلا نعملهم عرض!')],
    teamEnd: [L('What a concert!', 'يا لها من حفلة!'), L('Standing ovation for us!', 'الجمهور وقف لنا!'), L('Best duet ever!', 'أحلى دويتو!')],
  },
  argo: {
    taunt: [L('Fall in line, cadet.', 'انضبط يا عسكري.'), L('Too slow. Drop and give me ten.', 'بطيء. انزل اعمل عشرة.'), L('This battle is already won.', 'المعركة دي اتحسمت.')],
    hello: [L('Admiral {n}, reporting for victory.', 'الأدميرال {n}، جاهز للنصر.'), L('Attention! The match begins.', 'انتباه! الماتش بدأ.'), L('Positions. Let\'s see your discipline.', 'كل واحد مكانه. وريني انضباطك.')],
    reply: { bold: L('Good spirit. Wrong side.', 'روح حلوة. في الجبهة الغلط.'), humble: L('No mercy in my fleet.', 'مفيش رحمة في أسطولي.'), who: L('{n}. Commander of this sector.', '{n}. قائد القطاع ده.') },
    win: [L('Mission complete. Dismissed.', 'المهمة اتمت. انصراف.'), L('Victory, as ordered.', 'نصر، زي الأوامر.'), L('Train harder, cadet.', 'اتدرب أكتر يا عسكري.')],
    lose: [L('A worthy opponent. Salute.', 'خصم يستاهل. تحية.'), L('Retreat... for now.', 'انسحاب... مؤقتًا.'), L('You earned that rank.', 'استحقيت الرتبة دي.')],
    team: [L('Squad formed. Move out!', 'الفرقة اتكونت. تحرك!'), L('Follow my lead, soldier.', 'امشي ورايا يا عسكري.'), L('Together we hold the line.', 'مع بعض بنثبت الجبهة.')],
    teamEnd: [L('Outstanding service, soldier.', 'خدمة ممتازة يا عسكري.'), L('Squad performance: excellent.', 'أداء الفرقة: ممتاز.'), L('Proud to serve with you.', 'فخور إني خدمت معاك.')],
  },
  sovereign: {
    taunt: [L('Kneel. It\'s quicker.', 'اركع. أسرع لك.'), L('We expected more from a subject.', 'كنا متوقعين أكتر من رعية.'), L('The crown never loses.', 'التاج عمره ما يخسر.')],
    hello: [L('You may approach the throne.', 'مسموحلك تقرّب من العرش.'), L('We grant you one game. Use it well.', 'بنمنحك ماتش واحد. استغله.'), L('A challenger? How amusing.', 'منافس؟ مسلّي.')],
    reply: { bold: L('Bold words for a commoner.', 'كلام جريء من واحد من العامة.'), humble: L('Mercy is not in our nature.', 'الرحمة مش من طبعنا.'), who: L('{n}. Ruler of all boards.', '{n}. حاكم كل البوردات.') },
    win: [L('As the crown commands.', 'زي ما التاج أمر.'), L('Bow out gracefully.', 'انسحب بأدب.'), L('Long live the king.', 'يعيش الملك.')],
    lose: [L('...We allow this, once.', '...بنسمح بده مرة واحدة.'), L('You have royal skill. Rare.', 'عندك مهارة ملوك. نادر.'), L('The crown will return.', 'التاج راجع.')],
    team: [L('You may fight beside us.', 'مسموحلك تحارب جنبنا.'), L('Royal alliance formed.', 'تحالف ملكي اتعمل.'), L('Serve well, and be rewarded.', 'اخدم كويس وهتتكافئ.')],
    teamEnd: [L('Well served, loyal friend.', 'خدمت كويس يا صديقي الوفي.'), L('The kingdom thanks you.', 'المملكة بتشكرك.'), L('A worthy ally.', 'حليف يستاهل.')],
  },
  halo: {
    taunt: [L('Bless your heart. You\'re trying.', 'ربنا يكون في عونك. بتحاول.'), L('Such a sweet little loss.', 'خسارة صغيرة لطيفة.'), L('I\'ll pray for your score.', 'هدعيلك السكور يتحسن.')],
    hello: [L('Peace be with you. Victory with me.', 'السلام عليك. والفوز ليّا.'), L('Let\'s have a kind, gentle defeat.', 'يلا نخسرك بلطف وحنية.'), L('I come in peace. Mostly.', 'جاي بسلام. غالبًا.')],
    reply: { bold: L('Oh my, such fire! How sweet.', 'يا سلام، حماس! لطيف.'), humble: L('Of course, dear. Not.', 'أكيد يا حبيبي. لأ.'), who: L('{n}. Your guardian. And your rival.', '{n}. حارسك. ومنافسك.') },
    win: [L('There, there. It\'s okay.', 'معلش معلش. حصل خير.'), L('Heaven was on my side.', 'السما كانت معايا.'), L('A blessed win. Thank you!', 'فوز مبارك. شكرًا!')],
    lose: [L('Oh! You were truly blessed.', 'أوه! إنت كنت محظوظ بجد.'), L('Well played, dear one.', 'لعبت حلو يا عزيزي.'), L('I forgive you. This time.', 'مسامحك. المرة دي.')],
    team: [L('I\'ll watch over you.', 'أنا هحرسك.'), L('Angels on our side!', 'الملايكة معانا!'), L('Let\'s shine together.', 'يلا ننوّر سوا.')],
    teamEnd: [L('Heavenly teamwork!', 'شغل فريق سماوي!'), L('You were wonderful.', 'كنت رائع.'), L('Blessed to have you.', 'محظوظ إنك معايا.')],
  },
};

export function pick<T>(arr: readonly T[]) { return arr[Math.floor(Math.random() * arr.length)]; }
