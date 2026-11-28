import { voice } from './make';

/** Bulwark: huge armoured tank, very few words, heavy, secretly soft (flower). */
export default voice({
  en: {
    taunt: ['Small. Slow. You.', 'I do not move. You do not win.', 'Heavy steps. Heavy loss.'],
    win: ['Wall stands.', 'As expected.', 'Come back stronger.'],
    lose: ['Hm. Strong.', 'You passed the wall.', 'Respect.'],
    team: ['I guard. You solve.', 'Together. Unbreakable.', 'Lead. I follow.'],
    teamEnd: ['Good team.', 'Strong. Both of us.', 'Again. Soon.'],
    cutin: {
      first: ['...{n}. Here.', 'Big. New. Hello.', 'Your board. My shadow.', 'I walked in. Ground shook. Sorry.', '...I came to play.', 'Hm. Small board. Big me.', 'Step aside. Tank coming through.', '{n}. Here. Now.', 'Heavy steps. Heavy game.', 'I don\'t knock. I arrive.'],
      revenge: ['You won. I remember. Heavy.', 'Rematch. Now.', '...Stronger this time.', 'Lost once. Not twice.', 'I trained. Lifted boards.', 'Back. Revenge.'],
      tease: ['...I won. You? No.', 'Small one. Again?', 'Last time: easy.', 'You fell. I didn\'t.', 'Remember? Crunch.', 'Ha. One word: mine.'],
      long: ['...Long time.', 'You grew. Good.', 'Missed you. ...Don\'t tell.', 'Where were you? Hm.', 'Back. Nice.', 'Quiet without you.', 'You left. I waited. Like a wall.', 'Back. Good. Wall missed you.'],
      milestone: ['Big level. Proud. ...A bit.', 'Here. Flower. Then trouble.', 'Milestone. I knock.', 'Strong work. Now: wall.', 'Big number. Big hit.', 'Good. ...Now I play.'],
    },
    talks: [
      ['{n}. Ready.', [
        ['That\'s all you say?', 'Words are heavy.', ['Say one more.', '...Win.'], ['I respect that.', 'Good.']],
        ['Ready to lose?', 'No.', ['Ready to win?', 'Yes.'], ['Short answers.', 'Short match too.']],
        ['Hi, big guy.', 'Hello. Small guy.', ['I\'m not small!', 'Next to me. Small.'], ['Fair.', 'Always.']],
      ]],
      ['You. Me. Board. Now.', [
        ['Okay, caveman.', 'Caveman wins too.', ['With rocks?', 'With patience.'], ['Sorry, big guy.', 'Forgiven. Play.']],
        ['Let\'s do it.', 'Good. No talking.', ['Not even a little?', 'Little. Fine.'], ['Zipped.', 'Respect.']],
        ['Say please.', '...Please. Now.', ['That\'s better.', 'Don\'t push it.'], ['Nice manners.', 'Mother taught me.']],
      ]],
      ['I do not move. You do not win.', [
        ['Then I\'ll go around.', 'I am wide.', ['I\'ll jump over.', 'I am tall.'], ['I\'ll dig under.', '...Clever. Hm.']],
        ['You have to move.', 'Only my fingers.', ['Fast fingers?', 'Heavy fingers. Sure.'], ['That counts.', 'Then I move. Watch.']],
        ['Deep words.', 'I think a lot.', ['About what?', 'Flowers. And winning.'], ['Me too.', 'Then we are friends. Still win.']],
      ]],
      ['Heavy steps. Heavy loss. For you.', [
        ['I travel light.', 'Light things fly away.', ['Fly to the win.', 'Hm. Good answer.'], ['I\'ll stay grounded.', 'Smart.']],
        ['Heavy is slow.', 'Heavy is sure.', ['Sure of what?', 'Of the end.'], ['Okay, philosopher.', 'Thank you.']],
        ['You\'re scary.', 'Only outside.', ['And inside?', 'A flower.'], ['I\'m not scared.', 'Good. Brave is better.']],
      ]],
      ['The flower on my armour? Don\'t ask.', [
        ['Why the flower?', '...I said don\'t ask.', ['It\'s pretty.', '...Thank you. Quietly.'], ['Sorry.', 'It\'s okay. Play.']],
        ['It suits you.', 'I know.', ['Confident tank.', 'Always.'], ['Who gave it?', 'A friend. Like you. Maybe.']],
        ['I didn\'t notice.', 'Good.', ['Now I did.', 'Bad.'], ['Let\'s play.', 'Yes. Please.']],
      ]],
      ['Stand. Fight. Lose.', [
        ['Wrong order.', 'Stand. Fight. Win. Mine.', ['Fixed it for me.', 'Prove it.'], ['Better.', 'Agreed.']],
        ['Sit. Rest. Snack?', '...Tempting.', ['Snack after.', 'Deal.'], ['Snack now.', 'No. Focus.']],
        ['Three words. Cool.', 'Two is better.', ['Say two then.', 'You lose.'], ['One?', 'Go.']],
      ]],
    ],
  },
  ar: {
    taunt: ['تقيل.', 'اقف ورا.', '...خلص.', 'دوس.'],
    win: ['كسبت. خلاص.', 'سهلة.', '...تقيلة عليك.', 'أنا هنا. فزت.'],
    lose: ['...ماشي.', 'شاطر.', 'تاني.', 'هرجع.'],
    team: ['أنا قدامك.', 'محدش هيعدي.', 'يلا.'],
    teamEnd: ['حلو.', '...فريق كويس.', 'خد وردة.'],
    cutin: {
      first: ['...{n}. أنا هنا.', 'كبير. جديد. أهلًا.', 'لوحتك دي... تحت ضلّي.', 'دخلت. الأرض اتهزت. آسف.', '...جاي ألعب.', 'بورد صغيرة. أنا كبير.', 'وسّع. الدبابة داخلة.', '{n}. هنا. دلوقتي.', 'خطوة تقيلة... ولعب أتقل.', 'أنا مش بخبط. أنا بوصل.'],
      revenge: ['كسبتني. فاكر. تقيلة.', 'ريماتش. دلوقتي.', '...أقوى المرة دي.', 'مرة بس. مش تاني.', 'اتمرنت. شلت بوردات.', 'راجع. حقي.'],
      tease: ['...أنا كسبت. إنت لأ.', 'يا صغير. تاني؟', 'آخر مرة: سهلة.', 'إنت وقعت. أنا لأ.', 'فاكر؟ طاخ.', 'كلمة واحدة: بتاعتي.'],
      long: ['...بقالنا كتير.', 'كبرت. حلو.', 'وحشتني... متقولش لحد.', 'كنت فين؟ همم.', 'رجعت. كويس.', 'المكان كان ساكت من غيرك.', 'مشيت. وأنا استنيت... زي الحيطة.', 'رجعت. كويس. الحيطة افتقدتك.'],
      milestone: ['مستوى كبير. فخور... شوية.', 'خد. وردة. وبعدين مشكلة.', 'مناسبة. هخبط.', 'شغل جامد. دلوقتي: حيطة.', 'رقم كبير. خبطة كبيرة.', 'كويس... دلوقتي ألعب.'],
    },
    talks: [
      ['...', [
        ['إنت ساكت ليه؟', 'الكلام تقيل.', ['اتكلم شوية.', '...لأ.'], ['ماشي.', 'شكرًا.']],
        ['أهلًا؟', '...أهلًا.', ['بس كده؟', 'كفاية.'], ['ودود.', '...جدًا.']],
        ['يلا نلعب.', 'يلا.', ['أخيرًا.', '...أخيرًا.'], ['مش هتتكلم؟', 'البورد هتتكلم.']],
      ]],
      ['أنا تقيل.', [
        ['باين.', 'آه.', ['تقيل في إيه؟', 'في كل حاجة.'], ['خفّ شوية.', 'مينفعش.']],
        ['وأنا خفيف.', 'خفيف... بيطير.', ['مش هطير.', 'هنشوف.'], ['أسرع منك.', '...يمكن.']],
        ['التقيل بيقع.', 'التقيل مبيتحركش.', ['هحركك.', 'جرّب.'], ['ماشي.', 'كويس.']],
      ]],
      ['بورد. حل. خلاص.', [
        ['خطة حلوة.', 'خطة بسيطة.', ['ممكن أسرقها؟', 'خدها. مش هتنفعك.'], ['عملية.', '...شكرًا.']],
        ['وبعدين؟', 'وبعدين وردة.', ['وردة؟', '...متسألش.'], ['حلو.', 'آه.']],
        ['ده كلام؟', 'ده كفاية.', ['مش كفاية.', 'بالنسبالي كفاية.'], ['ماشي.', 'يلا.']],
      ]],
      ['في وردة جوه الدرع.', [
        ['بجد؟ وريني.', '...لأ. سر.', ['سر حلو.', 'شكرًا.'], ['عشان مين؟', 'متسألش.']],
        ['إنت رومانسي؟', '...لأ.', ['شكلك آه.', 'متقولش لحد.'], ['ماشي.', 'كويس.']],
        ['وردة؟ هههه.', 'مش مضحك.', ['آسف.', 'ماشي.'], ['شوية.', '...هتخسر.']],
      ]],
      ['محدش بيعدي من هنا.', [
        ['أنا هعدي.', 'جرّب.', ['هجرّب.', '...هنشوف.'], ['من جنبك.', 'أنا عريض.']],
        ['مش عايز أعدي.', 'كويس. اقعد.', ['هقعد ألعب.', 'العب.'], ['حنين.', '...أحيانًا.']],
        ['حتى لو بالذوق؟', 'بالذوق... يمكن.', ['من فضلك.', 'لأ.'], ['يا ساتر.', 'آه.']],
      ]],
      ['مستعد؟', [
        ['مستعد.', 'كويس.', ['وإنت؟', 'دايمًا.'], ['يلا بقى.', 'يلا.']],
        ['لأ.', 'استعد.', ['بسرعة كده؟', 'آه.'], ['ماشي.', 'كويس.']],
        ['مستعد أكسب.', 'هنشوف.', ['هتشوف.', '...أنا شايف.'], ['ثقة.', 'تقيلة.']],
      ]],
    ],
  },
});
