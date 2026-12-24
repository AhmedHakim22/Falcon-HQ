import { FrameworkSection, ScriptFramework } from './types';

export interface FrameworkBlueprint {
  id: ScriptFramework;
  name: string;
  tagline: string;
  sections: Omit<FrameworkSection, 'id' | 'content'>[];
}

export const FRAMEWORKS: Record<ScriptFramework, FrameworkBlueprint> = {
  AIDA: {
    id: 'AIDA',
    name: 'AIDA',
    tagline: 'للريلز القصيرة والبيع المباشر',
    sections: [
      {
        key: 'attention',
        label: 'الهوك',
        prompt: 'إيه أول 3 ثواني اللي هيخلوا العميل يوقف سكرول فوراً؟ (صوت خبطة، سؤال صادم، مقارنة بصرية)',
      },
      {
        key: 'interest',
        label: 'الاهتمام',
        prompt: 'إيه المشكلة الشائعة أو الميزة المثيرة؟ (مثال: ليه الجرابات الشفافة بتصفر بسرعة؟)',
      },
      {
        key: 'desire',
        label: 'الرغبة',
        prompt: 'ورّيه جراب فالكون وحسسه بالفرق! (مقاومة الصدمات، الملمس، الليزر، الشكل الفخم)',
      },
      {
        key: 'action',
        label: 'الطلب',
        prompt: 'اطلب منه خطوة واحدة محددة بدون تردد (مثال: اطلب تصميمك بخصم 15% من لينك البايو)',
      },
    ],
  },
  PASTOR: {
    id: 'PASTOR',
    name: 'PASTOR',
    tagline: 'لما الفيديو بيحل مشكلة عند العميل',
    sections: [
      {
        key: 'problem',
        label: 'المشكلة',
        prompt: 'حدد المشكلة اللي بتوجع العميل بالظبط (الموبايل وقع والشاشة اتكسرت؟)',
      },
      {
        key: 'amplify',
        label: 'كبّر المشكلة',
        prompt: 'تكلفة تصليح الشاشة 6000 جنيه علشان جراب رخيص بـ 50 جنيه!',
      },
      {
        key: 'story',
        label: 'القصة والحل',
        prompt: 'إزاي فالكون صممت كفر بطبقات ممتصة للصدمات لحماية حقيقية',
      },
      {
        key: 'offer',
        label: 'العرض',
        prompt: 'كفر فالكون المخصص + سكرين بروتكتور هدية وضمان ضد الصدمات',
      },
      {
        key: 'response',
        label: 'الطلب',
        prompt: 'ابعتلنا موديل موبايلك في رسايل الصفحة وهنبعتلك الديزاين خلال 5 دقايق',
      },
    ],
  },
  StoryArc: {
    id: 'StoryArc',
    name: 'قصة',
    tagline: 'لحكاية عميل أو كواليس الشغل',
    sections: [
      {
        key: 'character',
        label: 'البطل والبداية',
        prompt: 'عميل دخل قالنا: "معايا صورة لذكرى مهمة ونفسي تفضل معايا في كل حتة"',
      },
      {
        key: 'obstacle',
        label: 'العقبة',
        prompt: 'الصورة كانت جودتها ضعيفة جداً ومفيش مطبعة عرفت تطلعها مظبوطة',
      },
      {
        key: 'struggle',
        label: 'المحاولة',
        prompt: 'فريق تصميم فالكون عاد رسم التفاصيل بالذكاء الاصطناعي وجهز طباعة UV بارزة',
      },
      {
        key: 'resolution',
        label: 'النهاية والطلب',
        prompt: 'رياكشن العميل لما استلم الجراب.. ابعتلنا صورتك واعمل جرابك الخاص دلوقتي',
      },
    ],
  },
  THEDOC: {
    id: 'THEDOC',
    name: 'THEDOC',
    tagline: 'للفيديو الطويل، من 60 لـ 90 ثانية، والرد على الاعتراضات',
    sections: [
      {
        key: 'hook',
        label: 'الهوك',
        prompt: 'الجملة الافتتاحية اللي بتنادي على العميل المستهدف مباشرة',
      },
      {
        key: 'why',
        label: 'ليه تسمعني',
        prompt: 'ليه فالكون مختلفة عن أي صفحة جرابات تانية على السوشيال ميديا؟',
      },
      {
        key: 'objections',
        label: 'الرد على الاعتراضات',
        prompt: '"طب لو الطباعة قشرت؟ طب لو المقاس مجاش مظبوط؟" الإجابة بالضمان الحقيقي!',
      },
      {
        key: 'benefits',
        label: 'الفوايد',
        prompt: 'كفر أنيق، خفيف، بيحمي الكاميرا، وبيعبر عن شخصيتك',
      },
      {
        key: 'cta',
        label: 'الطلب',
        prompt: 'عرض خاص لأول 50 طلب هذا الأسبوع فقط',
      },
    ],
  },
  Freeform: {
    id: 'Freeform',
    name: 'حر',
    tagline: 'للتريندات والاسكتشات',
    sections: [
      {
        key: 'hook',
        label: 'بداية الفيديو',
        prompt: 'فكرة المشهد الأول وصوت التريند',
      },
      {
        key: 'body',
        label: 'أحداث الفيديو',
        prompt: 'إيه اللي بيحصل في الفيديو، والحوار',
      },
      {
        key: 'cta',
        label: 'النهاية والتعليق',
        prompt: 'سؤال التعليقات أو العرض',
      },
    ],
  },
};

export function getInitialSectionsForFramework(framework: ScriptFramework): FrameworkSection[] {
  const blueprint = FRAMEWORKS[framework] || FRAMEWORKS.AIDA;
  return blueprint.sections.map((s, index) => ({
    id: `sec_${Date.now()}_${index}`,
    key: s.key,
    label: s.label,
    prompt: s.prompt,
    content: '',
  }));
}

export function estimateSpeakingDuration(text: string): { words: number; seconds: number } {
  if (!text || !text.trim()) return { words: 0, seconds: 0 };
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const seconds = Math.ceil(words / 2.3);
  return { words, seconds };
}

export function formatSpeakingTime(seconds: number): string {
  if (seconds < 60) return `${seconds} ثانية`;
  const mins = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  return `${mins} دقيقة ${remSec > 0 ? `و ${remSec} ثانية` : ''}`;
}

/** Moves the text to another framework. Every written word is kept. */
export function moveToFramework(old: FrameworkSection[], framework: ScriptFramework): FrameworkSection[] {
  const next = getInitialSectionsForFramework(framework);
  const last = next.length - 1;
  old.forEach((sec, i) => {
    const text = sec.content.trim();
    if (!text) return;
    const target = i === 0 ? 0 : i === old.length - 1 ? last : Math.min(i, last - 1);
    next[target].content = next[target].content ? `${next[target].content}\n\n${text}` : text;
  });
  return next;
}
