import { voice } from './make';

/** Argo: fleet admiral, military orders, discipline, dry humour. */
export default voice({
  en: {
    taunt: ['Fall in line, cadet.', 'Too slow. Drop and give me ten.', 'This battle is already won.'],
    win: ['Mission complete. Dismissed.', 'Victory, as ordered.', 'Train harder, cadet.'],
    lose: ['A worthy opponent. Salute.', 'Retreat... for now.', 'You earned that rank.'],
    team: ['Squad formed. Move out!', 'Follow my lead, soldier.', 'Together we hold the line.'],
    teamEnd: ['Outstanding service, soldier.', 'Squad performance: excellent.', 'Proud to serve with you.'],
    cutin: {
      first: ['Attention! Admiral {n} has entered your zone.', 'Routine inspection, soldier. Stand straight.', 'This sector is under my command now.', 'New recruit spotted. Let\'s test you.', 'At ease. Actually, no. Not at ease.', 'Fleet orders: disrupt this level. Carrying out.', 'Fleet log: new player spotted. Engaging.', 'Eyes front, recruit. Inspection starts now.', 'This level is now a training ground.', 'Salute optional. Losing is not.'],
      revenge: ['You won the last battle. Not the war.', 'I studied your tactics. Every one.', 'Regrouped. Rearmed. Returned.', 'A soldier who beats me once gets my full attention.', 'The fleet demands a rematch.', 'Report: revenge mission underway.'],
      tease: ['Ah, the cadet I defeated. Back for training?', 'Your last loss is in my report.', 'Still recovering, soldier?', 'Same drill. Same result.', 'I\'d salute you, but you lost.', 'Fall in, cadet. Lesson two.'],
      long: ['You went missing in action. Welcome back.', 'Long leave, soldier. Your level grew.', 'The fleet noted your absence.', 'Back from leave? Good. Report to the board.', 'I kept your post open.', 'Took you long enough, cadet.', 'Recruit, you went AWOL! Back in line.', 'Long leave, soldier. Drills start again.'],
      milestone: ['A milestone. You\'ve earned a medal. And an obstacle.', 'Promotion ceremony! With a surprise inspection.', 'Big level. Impressive service record.', 'Congratulations, soldier. Now, a drill.', 'For your achievement: a tougher mission.', 'The fleet salutes you. Briefly.'],
    },
    talks: [
      ['Admiral {n}, reporting for victory.', [
        ['Request denied.', 'Denied? Admirals don\'t get denied.', ['This one does.', 'Bold, cadet. Noted in your file.'], ['Okay, approved.', 'Good. Fall in line.']],
        ['Salute!', 'At ease. You\'ll need the energy.', ['For winning.', 'For losing well. Dismissed.'], ['Yes, sir!', 'Finally, discipline!']],
        ['Report to the board.', 'Already there. Waiting for you.', ['Coming.', 'Double time, cadet!'], ['Wait for me.', 'The fleet waits for no one.']],
      ]],
      ['Attention! The match begins.', [
        ['I\'m paying attention.', 'Good. Eyes on the board.', ['And on you.', 'Smart. Watch the enemy.'], ['Always.', 'That\'s what I like to hear.']],
        ['You\'re not my boss.', 'On this board, I\'m everyone\'s boss.', ['Not mine.', 'Insubordination! Exciting.'], ['Okay, boss.', 'Admiral. But okay.']],
        ['Already begun?', 'Wars don\'t wait for alarm clocks.', ['It\'s a puzzle.', 'Every puzzle is a war.'], ['Then let\'s march.', 'Left, right, WIN!']],
      ]],
      ['Positions. Let\'s see your discipline.', [
        ['Perfect discipline.', 'We\'ll see. Back straight!', ['It\'s straight.', 'Hm. Acceptable. For now.'], ['Yes, Admiral!', 'Better. Much better.']],
        ['What position?', 'Second place. Your favourite.', ['First place.', 'That\'s taken. By me.'], ['Ha. Funny.', 'I don\'t joke. Rarely.']],
        ['At ease, Admiral.', 'Admirals never rest.', ['Then you\'re tired.', 'Tired and winning. Fine.'], ['Okay, march then.', 'Marching to victory.']],
      ]],
      ['Too slow, cadet. Drop and give me ten.', [
        ['Ten wins?', 'Ten push-ups. Wins are mine.', ['Both then.', 'Ambitious. I like that.'], ['Push-ups after.', 'Deal. Twenty then.']],
        ['You drop.', 'An admiral never drops!', ['Not even once?', 'Once. On my birthday.'], ['Rules are rules.', 'Hm. Fair point. Still no.']],
        ['I\'m not a cadet.', 'Everyone starts as a cadet.', ['I\'ll end as admiral.', 'Ha! Only one admiral here.'], ['Fair.', 'Good cadet.']],
      ]],
      ['My fleet has never lost a battle. Not one.', [
        ['How many battles?', '...One. Today makes two.', ['Ha! One?', 'Quality over quantity, cadet.'], ['Make it one loss.', 'Not on my watch.']],
        ['First time today.', 'Negative. Out of the question.', ['Positive.', 'Then prove it, soldier.'], ['We\'ll see.', 'The fleet is watching.']],
        ['Impressive record.', 'Thank you. Keep it clean.', ['I\'ll try not to.', 'Ha. Dry humour. Respect.'], ['Yes, sir.', 'Good soldier.']],
      ]],
      ['This battle is already won. You just don\'t know it yet.', [
        ['Tell me then.', 'Classified.', ['I\'ll find out.', 'Not without clearance.'], ['Give me clearance.', 'Win first. Then maybe.']],
        ['I know I\'ll win.', 'Your intel is wrong.', ['My intel is solid.', 'We\'ll see in the field.'], ['Check yours.', 'Checked. Still winning.']],
        ['Spoiler!', 'Briefing, not spoiler.', ['Same thing.', 'Military words are cooler.'], ['Okay, briefed.', 'Good. Move out.']],
      ]],
    ],
  },
  ar: {
    taunt: ['انتباه! إنت متأخر.', 'كمان عشرة يا عسكري.', 'الصف ده مش مظبوط.', 'أوامري: تخسر.'],
    win: ['المهمة اتمت. انصراف.', 'نصر زي ما اتخطط.', 'كمّل تدريبك يا عسكري.', 'تمام يا فندم... ليّا.'],
    lose: ['خصم يستاهل. تعظيم سلام.', 'انسحاب تكتيكي... مؤقت.', 'استحقيت الرتبة دي.', 'هراجع الخطة.'],
    team: ['الكتيبة اتكونت. تحرك!', 'امشي ورايا يا عسكري.', 'هنثبت الجبهة سوا.'],
    teamEnd: ['خدمة ممتازة يا عسكري.', 'الكتيبة أدت كويس.', 'فخور بيك. متقولش لحد.'],
    cutin: {
      first: ['انتباه! الأدميرال {n} نزل في أرضك.', 'تفتيش روتيني يا عسكري. اقف عدل.', 'القطاع ده تحت قيادتي من دلوقتي.', 'مجند جديد. نختبرك.', 'استرح... لأ، متستريحش.', 'أوامر الأسطول: نلخبط المستوى ده. بنفذ.', 'بلاغ للأسطول: لاعب جديد في المنطقة.', 'اثبت مكانك يا عسكري، التفتيش بدأ.', 'من النهارده المستوى ده ميدان تدريب.', 'التحية مش إجباري، بس الخسارة ممنوعة.'],
      revenge: ['كسبت المعركة اللي فاتت، مش الحرب.', 'ذاكرت كل خططك.', 'اتجمعنا واتسلحنا ورجعنا.', 'العسكري اللي يغلبني مرة بياخد كل تركيزي.', 'الأسطول طالب ريماتش.', 'تقرير: مهمة التار بدأت.'],
      tease: ['أهلًا بالمجند اللي هزمته. جاي تتدرب؟', 'خسارتك في التقرير بتاعي.', 'لسه بتتعافى يا عسكري؟', 'نفس التدريب ونفس النتيجة.', 'كنت هعظملك، بس إنت خسرت.', 'اصطف يا مجند. الدرس التاني.'],
      long: ['كنت مفقود. أهلًا بيك.', 'إجازة طويلة يا عسكري، ومستواك كبر.', 'الأسطول سجّل غيابك.', 'رجعت من الإجازة؟ تمام. على البورد.', 'سيبتلك مكانك فاضي.', 'اتأخرت يا مجند.', 'إنت هربت من الخدمة ولا إيه؟ ارجع الطابور.', 'أجازتك طولت يا دفعة. التدريب رجع.'],
      milestone: ['مناسبة. تستاهل نيشان... وعقبة.', 'حفلة ترقية! مع تفتيش مفاجئ.', 'مستوى كبير. سجل خدمة مشرف.', 'مبروك يا عسكري. دلوقتي تدريب.', 'عشان إنجازك: مهمة أصعب.', 'الأسطول بيعظملك... بسرعة.'],
    },
    talks: [
      ['انتباه! اسمك ورتبتك.', [
        ['أنا البطل.', 'مفيش رتبة اسمها كده.', ['يبقى اعملها.', 'الرتب بتتكسب، مش بتتعمل.'], ['ماشي يا فندم.', 'كده أحسن.']],
        ['مش عسكري.', 'كل اللي على البورد عساكر.', ['حتى إنت؟', 'أنا القائد.'], ['ماشي.', 'اقف عدل.']],
        ['ليه بتزعق؟', 'ده صوت القيادة.', ['وطّيه.', 'القيادة مبتوطّيش.'], ['اتعودت.', 'ممتاز.']],
      ]],
      ['الخطة بسيطة: أنا أكسب.', [
        ['وخطتي؟', 'ملكش خطة. إنت تنفذ.', ['هعمل خطة.', 'نشوف التنفيذ.'], ['ماشي.', 'منضبط.']],
        ['خطة ضعيفة.', 'الخطط البسيطة هي الأقوى.', ['هكسرها.', 'جرّب يا شجاع.'], ['فهمت.', 'كويس.']],
        ['عندي خطة أحسن.', 'قدّمها في تقرير مكتوب.', ['مش فاضي.', 'يبقى مفيش خطة.'], ['بعدين.', 'بعدين متأخر.']],
      ]],
      ['في الحرب مفيش مكان للرحمة.', [
        ['ده مش حرب.', 'كل حاجة حرب لو اتلعبت صح.', ['ده ماتش.', 'ماتش حربي.'], ['ماشي.', 'يلا على الجبهة.']],
        ['ارحمني شوية.', 'الرحمة بعد الانتصار.', ['انتصار مين؟', 'انتصاري.'], ['ماشي.', 'منطقي.']],
        ['ولا مكان للهزيمة.', 'كلام عسكري. عاجبني.', ['اتعلمته منك.', 'تعلم كويس.'], ['هتشوف.', 'هشوف على البورد.']],
      ]],
      ['الأسطول بيراقب. متكسفنيش.', [
        ['هكسفك.', 'لا! ده تمرد.', ['آه تمرد.', 'هتتعاقب على البورد.'], ['بهزر.', 'متهزرش في الخدمة.']],
        ['مش هكسفك.', 'ممتاز يا عسكري.', ['بس هغلبك.', 'ده مش في الأوامر.'], ['حاضر.', 'كده.']],
        ['أي أسطول؟', 'الأسطول اللي فوقك.', ['مش شايف.', 'لأنهم محترفين.'], ['ماشي.', 'اتحرك.']],
      ]],
      ['عشر ثواني تجهيز. عشرة، تسعة...', [
        ['جاهز.', 'من غير ما تخلص العد؟ متهور.', ['سريع.', 'المتهور بيقع.'], ['ماشي.', 'كمّل العد.']],
        ['استنى!', 'العدو مبيستناش.', ['إنت العدو؟', 'النهارده آه.'], ['خلاص يلا.', 'كده.']],
        ['ليه العد؟', 'الانضباط بيبدأ من العد.', ['ماشي يا فندم.', 'تمام.'], ['ممل.', 'الانضباط مش ممل.']],
      ]],
      ['سمعت إنك كويس. أثبت.', [
        ['هثبت.', 'التقارير هتحكم.', ['مفيش تقارير.', 'دايمًا في تقارير.'], ['ماشي.', 'يلا.']],
        ['سمعت منين؟', 'المخابرات.', ['مخابرات إيه؟', 'سري.'], ['مخيف.', 'ده شغلنا.']],
        ['أنا مش كويس، أنا جامد.', 'الكلام سهل يا عسكري.', ['والفعل؟', 'هنشوف.'], ['هتشوف.', 'مستني.']],
      ]],
    ],
  },
});
