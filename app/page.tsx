"use client";

import React, { useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://hawbihuiehocabxgxnmf.supabase.co";
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_p7bXpqrEt9ZevZUlDBatng_qW2u9jdw";

let cachedSupabase: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (!supabaseUrl || !supabaseKey) return null;
  if (!cachedSupabase) {
    cachedSupabase = createClient(supabaseUrl, supabaseKey);
  }
  return cachedSupabase;
}

interface StudentProfile {
  id: string;
  student_name: string;
  age: number;
  password: string;
  current_level: number;
  completed_lessons: string[];
  level_grades: Record<string, string>;
  capstone_project?: string;
}

interface DialogueTurn {
  speaker: "teacher" | "student";
  text: string;
  codeExample?: string;
}

interface LessonStep {
  id: number;
  dialogue: DialogueTurn[];
  taskPrompt: string;
  starterCode: string;
  placeholder: string;
  validate: (code: string) => {
    isValid: boolean;
    errorHint?: string;
    output?: string;
  };
}

interface Lesson {
  id: string;
  levelId: number;
  number: string;
  title: string;
  isExam?: boolean;
  isCapstone?: boolean;
  steps: LessonStep[];
}

type CheckResult = { ok: boolean; hint?: string; out?: string };

const LEVELS_INFO = [
  { id: 1, title: "المستوى 1: الطباعة والمتغيرات والقصص البرمجية", tag: "الأساسيات" },
  { id: 2, title: "المستوى 2: العمليات الحسابية وتحديث القيم", tag: "الحساب والمنطق" },
  { id: 3, title: "المستوى 3: اتخاذ القرار والشروط (if / else)", tag: "القرارات" },
  { id: 4, title: "المستوى 4: المقارنات والشروط المركبة", tag: "الشروط المتقدمة" },
  { id: 5, title: "المستوى 5: المصفوفات وتخزين القوائم (Arrays)", tag: "البيانات" },
  { id: 6, title: "المستوى 6: التكرار والحلقات (Loops)", tag: "التكرار" },
  { id: 7, title: "المستوى 7: الدوال وإعادة الاستخدام (Functions)", tag: "الدوال" },
  { id: 8, title: "المستوى 8: الكائنات والبيانات المنظمة (Objects)", tag: "النماذج" },
  { id: 9, title: "المستوى 9: بناء صفحات الويب وعناصرها", tag: "واجهة الويب" },
  { id: 10, title: "المستوى 10: ربط المنطق بالواجهة وبناء الأنظمة", tag: "تطبيق متكامل" },
  { id: 11, title: "المستوى 11: مشروع التخرج الكامل للطالب", tag: "مشروع التخرج" },
];

const MOBILE_SNIPPETS = [";", '"', "=", "let ", "console.log();", "{", "}", "(", ")", "+"];

const normalizeCode = (raw: string) =>
  raw.trim().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString());

const compactCode = (raw: string) => normalizeCode(raw).replace(/\s+/g, "");

function executeUserJs(rawCode: string): {
  logs: string[];
  runtimeError?: string;
} {
  const logs: string[] = [];
  const normalized = normalizeCode(rawCode);
  if (!normalized) {
    return { logs };
  }

  const sandboxConsole = {
    log: (...args: unknown[]) => {
      logs.push(
        args
          .map((arg) => {
            if (typeof arg === "object" && arg !== null) {
              try {
                return JSON.stringify(arg);
              } catch {
                return String(arg);
              }
            }
            return String(arg);
          })
          .join(" ")
      );
    },
  };

  try {
    const runner = new Function("console", normalized);
    runner(sandboxConsole);
    return { logs };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "حدث خطأ أثناء تشغيل الكود.";
    return { logs, runtimeError: message };
  }
}

function buildRepairableFeedback(
  rawCode: string,
  checkRes: CheckResult,
  execRes: { logs: string[]; runtimeError?: string }
): { isValid: boolean; errorHint: string; output: string } {
  const printedOutput = execRes.logs.join("\n");

  if (execRes.runtimeError) {
    let repairTip =
      "تأكد من إغلاق الأقواس () و {} وعلامات التنصيص \"\" بشكل صحيح، ومن تعريف أي متغير أو دالة قبل استخدامها.";
    const errLower = execRes.runtimeError.toLowerCase();
    if (errLower.includes("is not defined")) {
      repairTip =
        "استخدمت متغيراً أو دالة لم يتم تعريفها بعد (مثل let أو function أو console.log). عرّفها أولاً أو راجع تهجئة الاسم والحروف الكبيرة/الصغيرة.";
    } else if (errLower.includes("unexpected") || errLower.includes("syntax")) {
      repairTip =
        "يوجد خطأ في صياغة الكود (SyntaxError). راجع الأقواس وعلامات التنصيص والفواصل المنقوطة (;) ثم أعد المحاولة.";
    }

    return {
      isValid: false,
      errorHint: `سبب الخطأ: ${execRes.runtimeError}. طريقة الإصلاح: ${repairTip}`,
      output: printedOutput || `Error: ${execRes.runtimeError}`,
    };
  }

  if (checkRes.ok) {
    return {
      isValid: true,
      errorHint: "",
      output: printedOutput || checkRes.out || "OK",
    };
  }

  const baseHint = checkRes.hint || "الكود لا يحقق المطلوب في هذه الخطوة بعد.";
  const extraHint = !rawCode.includes("console.log")
    ? " تأكد من استخدام console.log() لطباعة النتيجة المطلوبة."
    : "";

  return {
    isValid: false,
    errorHint: `سبب الخطأ: ${baseHint}${extraHint} عدّل الكود ثم اضغط «تشغيل وفحص الكود» مرة أخرى.`,
    output: printedOutput || "لم يتم إنتاج مخرجات مطابقة بعد.",
  };
}

function createStandardLevel(
  levelId: number,
  topicName: string,
  lesson1Title: string,
  lesson1Story: DialogueTurn[],
  lesson1Task: string,
  lesson1Placeholder: string,
  lesson1Check: (c: string, comp: string) => CheckResult,
  lesson2Title: string,
  lesson2Story: DialogueTurn[],
  lesson2Task: string,
  lesson2Placeholder: string,
  lesson2Check: (c: string, comp: string) => CheckResult,
  lesson3Title: string,
  lesson3Story: DialogueTurn[],
  lesson3Task: string,
  lesson3Placeholder: string,
  lesson3Check: (c: string, comp: string) => CheckResult,
  examQuestions: {
    prompt: string;
    placeholder: string;
    check: (c: string, comp: string) => CheckResult;
  }[]
): Lesson[] {
  const wrap =
    (fn: (c: string, comp: string) => CheckResult) =>
    (raw: string) => {
      const normalized = normalizeCode(raw);
      const compacted = compactCode(raw);
      const execRes = executeUserJs(raw);
      const ruleRes = fn(normalized, compacted);

      const printed = execRes.logs.join("\n").trim();
      const expectedOut = (ruleRes.out || "").trim();

      const outputMatches =
        !execRes.runtimeError &&
        printed.length > 0 &&
        expectedOut.length > 0 &&
        printed === expectedOut;

      const combinedCheck: CheckResult =
        ruleRes.ok || outputMatches
          ? { ok: true, out: printed || expectedOut || "OK" }
          : ruleRes;

      const evaluated = buildRepairableFeedback(raw, combinedCheck, execRes);
      return evaluated.isValid
        ? { isValid: true, output: evaluated.output }
        : {
            isValid: false,
            errorHint: evaluated.errorHint,
            output: evaluated.output,
          };
    };

  return [
    {
      id: `l${levelId}-d1`,
      levelId,
      number: "الدرس 1",
      title: lesson1Title,
      steps: [
        {
          id: 1,
          dialogue: lesson1Story,
          taskPrompt: lesson1Task,
          starterCode: "",
          placeholder: lesson1Placeholder,
          validate: wrap(lesson1Check),
        },
      ],
    },
    {
      id: `l${levelId}-d2`,
      levelId,
      number: "الدرس 2",
      title: lesson2Title,
      steps: [
        {
          id: 1,
          dialogue: lesson2Story,
          taskPrompt: lesson2Task,
          starterCode: "",
          placeholder: lesson2Placeholder,
          validate: wrap(lesson2Check),
        },
      ],
    },
    {
      id: `l${levelId}-d3`,
      levelId,
      number: "الدرس 3",
      title: lesson3Title,
      steps: [
        {
          id: 1,
          dialogue: lesson3Story,
          taskPrompt: lesson3Task,
          starterCode: "",
          placeholder: lesson3Placeholder,
          validate: wrap(lesson3Check),
        },
      ],
    },
    {
      id: `l${levelId}-exam`,
      levelId,
      number: "اختبار المستوى",
      title: `اختبار نهاية ${topicName} (5 أسئلة) 🏆`,
      isExam: true,
      steps: examQuestions.map((q, idx) => ({
        id: idx + 1,
        dialogue: [
          {
            speaker: "teacher" as const,
            text: `وصلنا إلى السؤال ${idx + 1} من 5 في اختبار ${topicName}. اقرأ المطلوب بتركيز، واكتب الكود بنفسك ثم اضغط «تشغيل وفحص الكود».`,
          },
          {
            speaker: "student" as const,
            text: "تمام يا أستاذ ألفا! هركز في المطلوب وهكتب الكود خطوة بخطوة وأشغّله.",
          },
        ],
        taskPrompt: q.prompt,
        starterCode: "",
        placeholder: q.placeholder,
        validate: wrap(q.check),
      })),
    },
  ];
}

const ALL_LESSONS: Lesson[] = [
  // ==========================================
  // المستوى 1: الطباعة والمتغيرات والقصص البرمجية
  // ==========================================
  ...createStandardLevel(
    1,
    "المستوى 1",
    "مغامرة الطباعة الأولى مع الأستاذ ألفا",
    [
      {
        speaker: "teacher",
        text: "أهلاً بك يا بطل في CODIO! تخيل إننا داخل غرفة تحكم لعبة جديدة، والشاشة لسه نايمة ومش بترد علينا. إزاي نصحّيها ونخليها تتكلم؟",
      },
      {
        speaker: "student",
        text: "بصراحة مش عارف يا أستاذ ألفا، هل بنكلمها عادي ولا في أمر برمجي معين بيظهر الكلام على الشاشة؟",
      },
      {
        speaker: "teacher",
        text: 'في JavaScript بنستخدم أمر console.log() عشان نطبع أي رسالة نشوفها بعنينا في مخرجات التنفيذ، وبنحط الكلام بين علامتي تنصيص "" ونقفل السطر بفاصلة منقوطة (;).',
        codeExample: 'console.log("Game Ready");',
      },
      {
        speaker: "student",
        text: "تمام جداً! يعني المثال طبع Game Ready عشان نعرف إن النظام شغال. طيب لو أنا عايز أبدأ رحلتي وأطبع رسالة ترحيب مختلفة بنفسي؟",
      },
    ],
    'في التحدي ده غيّر الرسالة عن المثال؛ اكتب كود يطبع "Start Adventure" منتهياً بفاصلة منقوطة (;).',
    'console.log("Start Adventure");',
    (c) =>
      c.includes("console.log") && c.includes("Start Adventure") && c.endsWith(";")
        ? { ok: true, out: "Start Adventure" }
        : {
            ok: false,
            hint: 'اكتب console.log("Start Adventure"); وتأكد من علامات التنصيص والفاصلة المنقوطة ; في النهاية.',
          },
    "قصة رحلة الصيد وبناء كود متدرج السطور",
    [
      {
        speaker: "student",
        text: "يا أستاذ، أنا طلعت رحلة صيد؛ في البداية كان معايا 0 سمكة، وبعد شوية اصطدت 4 سمكات، وبالليل اصطدت 6 سمكات كمان. إزاي أحكي القصة دي بالكود؟",
      },
      {
        speaker: "teacher",
        text: "برافو عليك! زي ما بنحكي القصة بالترتيب، في البرمجة بنبدأ بمتغير let catchCount = 0; وبعدين بنزوّده خطوة ورا خطوة، وفي الآخر نطبع المجموع النهائي.",
        codeExample:
          "let catchCount = 0;\ncatchCount = catchCount + 4;\ncatchCount = catchCount + 6;\nconsole.log(catchCount);",
      },
      {
        speaker: "student",
        text: "تمام! كده كل سطر بيكمّل السطر اللي قبله زي قواعد النحو لما بنبني جملة على جملة. لو رحلتي كانت بصيد مختلف وأرقام مختلفة أعملها إزاي؟",
      },
    ],
    "ابنِ كوداً متسلسلاً بنفس الأسلوب ولكن بأرقام مختلفة: ابدأ بـ let fish = 0; ثم أضف 3 ثم أضف 10 ثم اطبع fish.",
    "let fish = 0;\nfish = fish + 3;\nfish = fish + 10;\nconsole.log(fish);",
    (_, comp) =>
      comp.includes("letfish=0;") &&
      (comp.includes("fish=fish+3;") || comp.includes("fish+=3;")) &&
      (comp.includes("fish=fish+10;") || comp.includes("fish+=10;")) &&
      comp.includes("console.log(fish);")
        ? { ok: true, out: "13" }
        : {
            ok: false,
            hint: "اكتب الأسطر الأربعة كاملة: let fish = 0; ثم fish = fish + 3; ثم fish = fish + 10; ثم console.log(fish);",
          },
    "تسمية المتغيرات بوضوح وبناء ملف تعريف بسيط",
    [
      {
        speaker: "teacher",
        text: "تخيل عندك 20 صندوق متشابهين ومش مكتوب عليهم حاجة؛ هتتوه لما تدور على حاجة! المتغير في البرمجة زي الصندوق اللي لازم نسميه باسم واضح يدل على محتواه.",
        codeExample: 'let heroName = "Tariq";\nconsole.log(heroName);',
      },
      {
        speaker: "student",
        text: "تمام! يعني بدل ما أسمي المتغير x ومش هبقى فاكر هو بتاع إيه، أسميه اسم واضح زي playerName أو cityName وأطبعه.",
      },
    ],
    'أنشئ متغيراً باسم playerName بقيمة "Salma" (مختلف عن مثال الشرح) ثم اطبعه بـ console.log(playerName);.',
    'let playerName = "Salma";\nconsole.log(playerName);',
    (_, comp) =>
      comp.includes('letplayerName="Salma";') && comp.includes("console.log(playerName);")
        ? { ok: true, out: "Salma" }
        : {
            ok: false,
            hint: 'عرّف let playerName = "Salma"; ثم اطبعه بـ console.log(playerName);',
          },
    [
      {
        prompt: '1) اطبع رسالة ترحيب مختلفة: "Welcome Code" باستخدام console.log.',
        placeholder: 'console.log("Welcome Code");',
        check: (c) =>
          c.includes("console.log") && c.includes("Welcome Code") && c.endsWith(";")
            ? { ok: true, out: "Welcome Code" }
            : { ok: false, hint: 'استخدم console.log("Welcome Code");' },
      },
      {
        prompt: "2) عرّف متغيراً باسم coins بقيمة 25.",
        placeholder: "let coins = 25;",
        check: (_, comp) =>
          comp === "letcoins=25;"
            ? { ok: true, out: "coins = 25" }
            : { ok: false, hint: "اكتب: let coins = 25;" },
      },
      {
        prompt: "3) كمل البناء: عرّف coins = 20، زوّده بمقدار 5، ثم اطبع coins.",
        placeholder: "let coins = 20;\ncoins = coins + 5;\nconsole.log(coins);",
        check: (_, comp) =>
          comp.includes("letcoins=20;") &&
          (comp.includes("coins=coins+5;") || comp.includes("coins+=5;")) &&
          comp.includes("console.log(coins);")
            ? { ok: true, out: "25" }
            : { ok: false, hint: "عرّف coins = 20 وزوّد 5 واطبع coins." },
      },
      {
        prompt: '4) عرّف متغيراً باسم city بقيمة "Alex".',
        placeholder: 'let city = "Alex";',
        check: (_, comp) =>
          comp === 'letcity="Alex";'
            ? { ok: true, out: "Alex" }
            : { ok: false, hint: 'اكتب: let city = "Alex";' },
      },
      {
        prompt: "5) اطبع ناتج ضرب 7 * 4.",
        placeholder: "console.log(7 * 4);",
        check: (_, comp) =>
          comp === "console.log(7*4);"
            ? { ok: true, out: "28" }
            : { ok: false, hint: "اكتب: console.log(7 * 4);" },
      },
    ]
  ),

  // ==========================================
  // المستوى 2: العمليات الحسابية وتحديث القيم
  // ==========================================
  ...createStandardLevel(
    2,
    "المستوى 2",
    "الجمع والطرح في محفظة اللاعب",
    [
      {
        speaker: "teacher",
        text: "في المستوى الأول اتعلمنا نبدأ متغير ونزوّده؛ دلوقتي في المستوى التاني هنكمل بنفس الفكرة مع الجمع والطرح كأننا بندير محفظة نقود في لعبة.",
      },
      {
        speaker: "student",
        text: "تمام يا أستاذ ألفا! يعني لو معايا رصيد في المحفظة واشتريت حاجة، بطرح منها القيمة والرصيد بيتحدث؟",
      },
      {
        speaker: "teacher",
        text: "بالظبط! بنبدأ بالرصيد الأساسي ثم نطرح المصروف ثم نطبع الرصيد الجديد عشان نعرف اللي اتبقى.",
        codeExample: "let balance = 120;\nbalance = balance - 45;\nconsole.log(balance);",
      },
      {
        speaker: "student",
        text: "فهمت الفكرة! هنبني الكود بنفس التسلسل بس بأرقام جديدة تناسب التحدي بتاعي.",
      },
    ],
    "عرّف balance = 100 ثم اطرح 30 ثم اطبع balance.",
    "let balance = 100;\nbalance = balance - 30;\nconsole.log(balance);",
    (_, comp) =>
      comp.includes("letbalance=100;") &&
      (comp.includes("balance=balance-30;") || comp.includes("balance-=30;")) &&
      comp.includes("console.log(balance);")
        ? { ok: true, out: "70" }
        : { ok: false, hint: "عرّف balance = 100 واطرح 30 واطبع balance." },
    "الضرب والقسمة وحساب الإجمالي التراكمي",
    [
      {
        speaker: "student",
        text: "لو أنا بجهز طلبات لمتجر صغير وعندي عدد قطع وسعر كل قطعة، إزاي أطلع الإجمالي وبعدين أزوّد عليه شحن أو مكافأة؟",
      },
      {
        speaker: "teacher",
        text: "هنا بنجمع بين الضرب والجمع في نفس الكود؛ الأول نحسب الإجمالي بالضرب، وبعدين نقدر نضيف قيمة إضافية ونطبع النتيجة النهائية.",
        codeExample:
          "let total = 3 * 20;\ntotal = total + 10;\nconsole.log(total);",
      },
      {
        speaker: "student",
        text: "جميل جداً! كده الكود بقى أعمق من مجرد رقم واحد، بقى يحسب خطوتين ورا بعض.",
      },
    ],
    "احسب total = 4 * 15 ثم أضف 5 إلى total واطبع total.",
    "let total = 4 * 15;\ntotal = total + 5;\nconsole.log(total);",
    (_, comp) =>
      comp.includes("lettotal=4*15;") &&
      (comp.includes("total=total+5;") || comp.includes("total+=5;")) &&
      comp.includes("console.log(total);")
        ? { ok: true, out: "65" }
        : {
            ok: false,
            hint: "احسب total = 4 * 15; ثم أضف 5 إلى total واطبع total.",
          },
    "بناء برنامج رصيد كامل بعمليات متعددة",
    [
      {
        speaker: "teacher",
        text: "دلوقتي نجمع كل اللي اتعلمناه في برنامج واحد: رصيد يبدأ بقيمة، يأخذ إضافة، ثم يُخصم منه مبلغ، وفي الآخر يُطبع الرصيد النهائي.",
        codeExample:
          "let wallet = 80;\nwallet = wallet + 20;\nwallet = wallet - 15;\nconsole.log(wallet);",
      },
      {
        speaker: "student",
        text: "تمام! أنا هعمل برنامج رصيد خاص بيا يبدأ بـ 50، يضيف 20، ويطبع النتيجة.",
      },
    ],
    "عرّف wallet = 50، أضف 20، ثم اطبع wallet.",
    "let wallet = 50;\nwallet = wallet + 20;\nconsole.log(wallet);",
    (_, comp) =>
      comp.includes("letwallet=50;") &&
      (comp.includes("wallet=wallet+20;") || comp.includes("wallet+=20;")) &&
      comp.includes("console.log(wallet);")
        ? { ok: true, out: "70" }
        : { ok: false, hint: "عرّف wallet = 50 وأضف 20 واطبع wallet." },
    [
      {
        prompt: "1) اطبع ناتج 15 + 10.",
        placeholder: "console.log(15 + 10);",
        check: (_, comp) =>
          comp === "console.log(15+10);"
            ? { ok: true, out: "25" }
            : { ok: false, hint: "اكتب: console.log(15 + 10);" },
      },
      {
        prompt: "2) عرّف price = 60 ثم اطرح 15 واطبع price.",
        placeholder: "let price = 60;\nprice = price - 15;\nconsole.log(price);",
        check: (_, comp) =>
          comp.includes("letprice=60;") &&
          (comp.includes("price=price-15;") || comp.includes("price-=15;")) &&
          comp.includes("console.log(price);")
            ? { ok: true, out: "45" }
            : { ok: false, hint: "عرّف price = 60 واطرح 15 واطبع price." },
      },
      {
        prompt: "3) اطبع ناتج 24 / 6.",
        placeholder: "console.log(24 / 6);",
        check: (_, comp) =>
          comp === "console.log(24/6);"
            ? { ok: true, out: "4" }
            : { ok: false, hint: "اكتب: console.log(24 / 6);" },
      },
      {
        prompt: "4) عرّف points = 10 وأضف 15 ثم اطبع points.",
        placeholder: "let points = 10;\npoints = points + 15;\nconsole.log(points);",
        check: (_, comp) =>
          comp.includes("letpoints=10;") &&
          (comp.includes("points=points+15;") || comp.includes("points+=15;")) &&
          comp.includes("console.log(points);")
            ? { ok: true, out: "25" }
            : { ok: false, hint: "عرّف points = 10 وأضف 15 واطبع points." },
      },
      {
        prompt: "5) اطبع ناتج 5 * 6.",
        placeholder: "console.log(5 * 6);",
        check: (_, comp) =>
          comp === "console.log(5*6);"
            ? { ok: true, out: "30" }
            : { ok: false, hint: "اكتب: console.log(5 * 6);" },
      },
    ]
  ),

  // ==========================================
  // المستوى 3: اتخاذ القرار والشروط (if / else)
  // ==========================================
  ...createStandardLevel(
    3,
    "المستوى 3",
    "الشرط الأول مع if وبناء قرار ذكي",
    [
      {
        speaker: "teacher",
        text: "لحد دلوقتي الكود بينفذ سطر ورا سطر بدون تفكير؛ في المستوى التالت هنخلي البرنامج ياخد قرار بناءً على قيمة متغير زي النتيجة أو الدرجة.",
      },
      {
        speaker: "student",
        text: "يعني أقدر أقول له لو الدرجة عدّت حد معين يطبع رسالة نجاح؟",
      },
      {
        speaker: "teacher",
        text: "أيوه! بنستخدم if (الشرط) { الكود }؛ لو الشرط صحيح بيتنفذ اللي جوه القوسين، ولو مش صحيح بيتجاهله.",
        codeExample:
          'let score = 85;\nif (score >= 60) {\n  console.log("Success");\n}',
      },
      {
        speaker: "student",
        text: "تمام جداً! هجرب أعمل شرط مختلف بقيمة ورسالة مختلفة عن المثال.",
      },
    ],
    'عرّف score = 75 واكتب if (score >= 50) لطباعة "Pass".',
    'let score = 75;\nif (score >= 50) {\n  console.log("Pass");\n}',
    (_, comp) =>
      comp.includes("letscore=75;") &&
      comp.includes("if(score>=50)") &&
      comp.includes('console.log("Pass");')
        ? { ok: true, out: "Pass" }
        : { ok: false, hint: 'اكتب score = 75 وشرط if (score >= 50) يطبع "Pass".' },
    "إضافة البديل مع else وتوسيع القرار",
    [
      {
        speaker: "student",
        text: "طيب لو الدرجة أو الحرارة مش محققة الشرط، مش أحسن يكون في رد تاني بدل ما يسكت؟",
      },
      {
        speaker: "teacher",
        text: "فكرة ممتازة! هنا بنضيف else بعد قوس if عشان نقول له: لو الشرط الأول متحققش، نفّذ البديل ده.",
        codeExample:
          'let temp = 35;\nif (temp > 30) {\n  console.log("Hot");\n} else {\n  console.log("Normal");\n}',
      },
      {
        speaker: "student",
        text: "تمام! كده البرنامج بقى ليه مسارين: مسار للشرط ومسار بديل مع else.",
      },
    ],
    'عرّف temp = 20 واكتب if (temp > 30) يطبع "Hot" و else يطبع "Normal".',
    'let temp = 20;\nif (temp > 30) {\n  console.log("Hot");\n} else {\n  console.log("Normal");\n}',
    (_, comp) =>
      comp.includes("lettemp=20;") &&
      comp.includes("if(temp>30)") &&
      comp.includes("else") &&
      comp.includes('console.log("Normal");')
        ? { ok: true, out: "Normal" }
        : { ok: false, hint: "أضف جملة if و else بشكل صحيح." },
    "فحص صلاحية الدخول مع تحديث حالة الحساب",
    [
      {
        speaker: "teacher",
        text: "نقدر ندمج المتغيرات والحسابات مع الشروط؛ مثلاً نتحقق من العمر أو الرصيد ونطبع حالة واضحة.",
        codeExample:
          'let age = 21;\nif (age >= 18) {\n  console.log("Member Ready");\n}',
      },
      {
        speaker: "student",
        text: "واضح! هنطبق فحص العمر أو الدخول برسالة مناسبة للمطلوب.",
      },
    ],
    'عرّف age = 18 ولو age >= 18 اطبع "Allowed".',
    'let age = 18;\nif (age >= 18) {\n  console.log("Allowed");\n}',
    (_, comp) =>
      comp.includes("letage=18;") &&
      comp.includes("if(age>=18)") &&
      comp.includes('console.log("Allowed");')
        ? { ok: true, out: "Allowed" }
        : { ok: false, hint: 'عرّف age = 18 واكتب if (age >= 18) يطبع "Allowed".' },
    [
      {
        prompt: '1) عرّف x = 12 ولو x > 5 اطبع "Big".',
        placeholder: 'let x = 12;\nif (x > 5) {\n  console.log("Big");\n}',
        check: (_, comp) =>
          comp.includes("letx=12;") && comp.includes("if(x>5)") && comp.includes('console.log("Big");')
            ? { ok: true, out: "Big" }
            : { ok: false, hint: 'استخدم let x = 12; و if (x > 5) لطباعة "Big".' },
      },
      {
        prompt: '2) أضف else تطبع "Small" للكود السابق.',
        placeholder:
          'let x = 12;\nif (x > 5) {\n  console.log("Big");\n} else {\n  console.log("Small");\n}',
        check: (_, comp) =>
          comp.includes("if(x>5)") && comp.includes("else") && comp.includes('console.log("Small");')
            ? { ok: true, out: "Big" }
            : { ok: false, hint: 'أضف else { console.log("Small"); }.' },
      },
      {
        prompt: '3) عرّف grade = 90 ولو grade >= 85 اطبع "Top".',
        placeholder: 'let grade = 90;\nif (grade >= 85) {\n  console.log("Top");\n}',
        check: (_, comp) =>
          comp.includes("letgrade=90;") &&
          comp.includes("if(grade>=85)") &&
          comp.includes('console.log("Top");')
            ? { ok: true, out: "Top" }
            : { ok: false, hint: 'اكتب شرط grade >= 85 لطباعة "Top".' },
      },
      {
        prompt: '4) عرّف loggedIn = true ولو loggedIn اطبع "Online".',
        placeholder: 'let loggedIn = true;\nif (loggedIn) {\n  console.log("Online");\n}',
        check: (_, comp) =>
          comp.includes("letloggedIn=true;") &&
          comp.includes("if(loggedIn)") &&
          comp.includes('console.log("Online");')
            ? { ok: true, out: "Online" }
            : { ok: false, hint: "تحقق من المتغير loggedIn داخل if." },
      },
      {
        prompt: '5) عرّف discount = 0 وإلا اطبع "No Sale".',
        placeholder:
          'let discount = 0;\nif (discount > 0) {\n  console.log("Sale");\n} else {\n  console.log("No Sale");\n}',
        check: (_, comp) =>
          comp.includes("letdiscount=0;") &&
          comp.includes("else") &&
          comp.includes('console.log("No Sale");')
            ? { ok: true, out: "No Sale" }
            : { ok: false, hint: 'اكتب الشرط مع else لطباعة "No Sale".' },
      },
    ]
  ),

  // ==========================================
  // المستوى 4: المقارنات والشروط المركبة
  // ==========================================
  ...createStandardLevel(
    4,
    "المستوى 4",
    "المساواة الدقيقة والاختلاف (=== و !==)",
    [
      {
        speaker: "teacher",
        text: "في المستوى الرابع هنعمّق الشروط اللي خدناها في المستوى التالت؛ بدل ما نقارن بأكبر وأصغر بس، أحياناً نحتاج نتحقق من التطابق التام أو الاختلاف باستخدام === و !==.",
      },
      {
        speaker: "student",
        text: "ليه نستخدم === بدل == مثلاً؟ وهل بتفيد في فحص الصلاحيات أو الحالات؟",
      },
      {
        speaker: "teacher",
        text: "لأن === بتمنع اللخبطة بين القيم والأنواع وبتخلي المقارنة دقيقة ومضمونة، وده مهم جداً في فحص دور المستخدم أو حالة الطلب.",
        codeExample:
          'let role = "editor";\nif (role === "editor") {\n  console.log("Edit Allowed");\n}',
      },
      {
        speaker: "student",
        text: "تمام جداً! هجرب فحص التطابق التام بقيمة مختلفة عن المثال.",
      },
    ],
    'عرّف role = "admin" ولو role === "admin" اطبع "Access Granted".',
    'let role = "admin";\nif (role === "admin") {\n  console.log("Access Granted");\n}',
    (_, comp) =>
      comp.includes('letrole="admin";') &&
      comp.includes('if(role==="admin")') &&
      comp.includes('console.log("Access Granted");')
        ? { ok: true, out: "Access Granted" }
        : { ok: false, hint: 'استخدم === مع "admin".' },
    "الربط المنطقي (&&) ودمج أكثر من شرط",
    [
      {
        speaker: "student",
        text: "يا أستاذ ألفا، في لعبة أو بوابة دخول أحياناً يكون في شرطين لازم يتنفذوا مع بعض مش شرط واحد؛ إزاي نربطهم؟",
      },
      {
        speaker: "teacher",
        text: "نستخدم && (ومعناها «و»): الشرط الكلي مش بيتحقق إلا لما الطرف الأول والطرف الثاني يكونوا صح مع بعض.",
        codeExample:
          'let hasKey = true;\nlet hasPass = true;\nif (hasKey && hasPass) {\n  console.log("Door Open");\n}',
      },
      {
        speaker: "student",
        text: "حلو أوي! كده بنبني شرط مركب أقوى من شرط واحد.",
      },
    ],
    'عرّف hasTicket = true و hasId = true ولو (hasTicket && hasId) اطبع "Enter".',
    'let hasTicket = true;\nlet hasId = true;\nif (hasTicket && hasId) {\n  console.log("Enter");\n}',
    (_, comp) =>
      comp.includes("lethasTicket=true;") &&
      comp.includes("lethasId=true;") &&
      comp.includes("if(hasTicket&&hasId)") &&
      comp.includes('console.log("Enter");')
        ? { ok: true, out: "Enter" }
        : { ok: false, hint: "اكتب الشرط المركب باستخدام &&." },
    "الربط المنطقي (||) مع بديل else",
    [
      {
        speaker: "teacher",
        text: "أحياناً يكفي تحقق أي شرط من شرطين عشان نسمح أو ندي ميزة؛ هنا بنستخدم || (ومعناها «أو»)، وممكن نضيف else لأي حالة تانية.",
        codeExample:
          'let isVip = false;\nlet hasCoupon = true;\nif (isVip || hasCoupon) {\n  console.log("Discount Applied");\n} else {\n  console.log("Standard Price");\n}',
      },
      {
        speaker: "student",
        text: "عظيم! كده دمجنا && و || و else في نفس التفكير المنطقي.",
      },
    ],
    'عرّف isVip = true ولو (isVip || false) اطبع "Fast Track".',
    'let isVip = true;\nif (isVip || false) {\n  console.log("Fast Track");\n}',
    (_, comp) =>
      comp.includes("letisVip=true;") &&
      comp.includes("||") &&
      comp.includes('console.log("Fast Track");')
        ? { ok: true, out: "Fast Track" }
        : { ok: false, hint: "استخدم || داخل شرط if." },
    [
      {
        prompt: '1) تحقق أن status === "ready" واطبع "Go".',
        placeholder: 'let status = "ready";\nif (status === "ready") {\n  console.log("Go");\n}',
        check: (_, comp) =>
          comp.includes('letstatus="ready";') &&
          comp.includes('if(status==="ready")') &&
          comp.includes('console.log("Go");')
            ? { ok: true, out: "Go" }
            : { ok: false, hint: 'اكتب status === "ready" واطبع "Go".' },
      },
      {
        prompt: '2) استخدم && مع a = true و b = true لطباعة "Both".',
        placeholder: 'let a = true;\nlet b = true;\nif (a && b) {\n  console.log("Both");\n}',
        check: (_, comp) =>
          comp.includes("leta=true;") &&
          comp.includes("letb=true;") &&
          comp.includes("a&&b") &&
          comp.includes('console.log("Both");')
            ? { ok: true, out: "Both" }
            : { ok: false, hint: "استخدم a && b داخل if." },
      },
      {
        prompt: '3) استخدم || مع x = 5 لطباعة "OK".',
        placeholder: 'let x = 5;\nif (x === 5 || x === 10) {\n  console.log("OK");\n}',
        check: (_, comp) =>
          comp.includes("letx=5;") && comp.includes("||") && comp.includes('console.log("OK");')
            ? { ok: true, out: "OK" }
            : { ok: false, hint: 'استخدم || لطباعة "OK".' },
      },
      {
        prompt: '4) تحقق أن count !== 0 واطبع "Active".',
        placeholder: 'let count = 3;\nif (count !== 0) {\n  console.log("Active");\n}',
        check: (_, comp) =>
          comp.includes("letcount=3;") &&
          comp.includes("count!==0") &&
          comp.includes('console.log("Active");')
            ? { ok: true, out: "Active" }
            : { ok: false, hint: "استخدم !== مع 0." },
      },
      {
        prompt: '5) عرّف n = 15 ولو n >= 10 && n <= 20 اطبع "In Range".',
        placeholder:
          'let n = 15;\nif (n >= 10 && n <= 20) {\n  console.log("In Range");\n}',
        check: (_, comp) =>
          comp.includes("letn=15;") &&
          comp.includes("n>=10&&n<=20") &&
          comp.includes('console.log("In Range");')
            ? { ok: true, out: "In Range" }
            : { ok: false, hint: "اكتب الشرط المركب للنطاق من 10 إلى 20." },
      },
    ]
  ),

  // ==========================================
  // المستوى 5: المصفوفات وتخزين القوائم (Arrays)
  // ==========================================
  ...createStandardLevel(
    5,
    "المستوى 5",
    "إنشاء مصفوفة (Array) ومعرفة طولها",
    [
      {
        speaker: "teacher",
        text: "لو عندنا قائمة مهام أو سلة مشتريات فيها عناصر كتير، مش منطقي نعمل متغير لكل عنصر لوحده؛ المصفوفة [] بتجمعهم كلهم في قائمة واحدة مرتبة.",
      },
      {
        speaker: "student",
        text: "زي شنطة فيها كذا حاجة مرتبة؟ وإزاي أعرف عدد العناصر اللي جواها؟",
      },
      {
        speaker: "teacher",
        text: "بالظبط! وبنقدر نعرف عدد العناصر بـ .length ونطبعها بـ console.log().",
        codeExample:
          'let notes = ["Math", "Code", "Art"];\nconsole.log(notes.length);',
      },
      {
        speaker: "student",
        text: "تمام جداً! هعمل مصفوفة باسم مختلف وعناصر مختلفة وأطبع طولها.",
      },
    ],
    'أنشئ مصفوفة باسم items فيها ["Book", "Pen"] ثم اطبع items.length.',
    'let items = ["Book", "Pen"];\nconsole.log(items.length);',
    (_, comp) =>
      comp.includes('letitems=["Book","Pen"];') && comp.includes("console.log(items.length);")
        ? { ok: true, out: "2" }
        : { ok: false, hint: 'اكتب let items = ["Book", "Pen"]; ثم console.log(items.length);' },
    "الوصول لعنصر بالمؤشر (Index) وربطه بشرط",
    [
      {
        speaker: "student",
        text: "يا أستاذ ألفا، لما بكون عايز أول عنصر في المصفوفة بكتب [1] ولا في حاجة تانية؟",
      },
      {
        speaker: "teacher",
        text: "نقطة مهمة جداً! الترقيم في المصفوفات بيبدأ من 0؛ يعني [0] هو أول عنصر، و[1] هو تاني عنصر، وممكن نستخدمه جوه شرط أو طباعة.",
        codeExample:
          'let players = ["Ali", "Mona"];\nconsole.log(players[0]);',
      },
      {
        speaker: "student",
        text: "فهمت! الصفر هو البداية دايماً في المصفوفات.",
      },
    ],
    'عرّف colors = ["Red", "Blue"] واطبع أول عنصر colors[0].',
    'let colors = ["Red", "Blue"];\nconsole.log(colors[0]);',
    (_, comp) =>
      comp.includes('letcolors=["Red","Blue"];') && comp.includes("console.log(colors[0]);")
        ? { ok: true, out: "Red" }
        : { ok: false, hint: "اطبع العنصر الأول باستخدام colors[0]." },
    "إضافة عنصر للمصفوفة بـ push ومتابعة التغير",
    [
      {
        speaker: "teacher",
        text: "القائمة الحية بتتغير؛ لما نضيف عنصر جديد باستخدام .push() عدد العناصر بيزيد تلقائياً، وبنقدر نطبع الطول الجديد بعد الإضافة.",
        codeExample:
          'let cart = ["Milk"];\ncart.push("Bread");\nconsole.log(cart.length);',
      },
      {
        speaker: "student",
        text: "جميل! كده بنبني المصفوفة الأول، نضيف عليها، وبعدين نطبع النتيجة بعد التحديث.",
      },
    ],
    'عرّف list = ["A"] ثم أضف "B" بـ push واطبع list.length.',
    'let list = ["A"];\nlist.push("B");\nconsole.log(list.length);',
    (_, comp) =>
      comp.includes('letlist=["A"];') &&
      comp.includes('list.push("B");') &&
      comp.includes("console.log(list.length);")
        ? { ok: true, out: "2" }
        : { ok: false, hint: 'استخدم list.push("B"); ثم اطبع list.length.' },
    [
      {
        prompt: "1) عرّف nums = [1, 2, 3] واطبع nums[1].",
        placeholder: "let nums = [1, 2, 3];\nconsole.log(nums[1]);",
        check: (_, comp) =>
          comp.includes("letnums=[1,2,3];") && comp.includes("console.log(nums[1]);")
            ? { ok: true, out: "2" }
            : { ok: false, hint: "اكتب let nums = [1, 2, 3]; واطبع nums[1]." },
      },
      {
        prompt: "2) اطبع طول المصفوفة nums.length.",
        placeholder: "let nums = [1, 2, 3];\nconsole.log(nums.length);",
        check: (_, comp) =>
          comp.includes("letnums=[1,2,3];") && comp.includes("console.log(nums.length);")
            ? { ok: true, out: "3" }
            : { ok: false, hint: "اطبع nums.length." },
      },
      {
        prompt: "3) أضف 4 للمصفوفة nums باستخدام push واطبع nums.length.",
        placeholder: "let nums = [1, 2, 3];\nnums.push(4);\nconsole.log(nums.length);",
        check: (_, comp) =>
          comp.includes("nums.push(4);") && comp.includes("console.log(nums.length);")
            ? { ok: true, out: "4" }
            : { ok: false, hint: "استخدم nums.push(4); ثم اطبع nums.length." },
      },
      {
        prompt: '4) عرّف cities = ["Cairo", "Alex"] واطبع cities[0].',
        placeholder: 'let cities = ["Cairo", "Alex"];\nconsole.log(cities[0]);',
        check: (_, comp) =>
          comp.includes('letcities=["Cairo","Alex"];') && comp.includes("console.log(cities[0]);")
            ? { ok: true, out: "Cairo" }
            : { ok: false, hint: "اطبع العنصر الأول من cities." },
      },
      {
        prompt: '5) أضف "Giza" إلى cities بـ push واطبع cities.length.',
        placeholder:
          'let cities = ["Cairo", "Alex"];\ncities.push("Giza");\nconsole.log(cities.length);',
        check: (_, comp) =>
          comp.includes('cities.push("Giza");') && comp.includes("console.log(cities.length);")
            ? { ok: true, out: "3" }
            : { ok: false, hint: 'أضف "Giza" عبر cities.push("Giza");.' },
      },
    ]
  ),

  // ==========================================
  // المستوى 6: التكرار والحلقات (Loops)
  // ==========================================
  ...createStandardLevel(
    6,
    "المستوى 6",
    "فكرة التكرار وحلقة for",
    [
      {
        speaker: "teacher",
        text: "تخيل لو عايز تطبع رسالة أو عدّاد 20 مرة؛ كتابة الأمر 20 سطر متعبة ومليانة أخطاء. حلقة for بتخلينا نحدد بداية ونهاية وزيادة والكمبيوتر يكرر الشغل بدقة.",
      },
      {
        speaker: "student",
        text: "يعني في أجزاء الحلقة بنقول له ابدأ من كام، واستمر لحد إمتى، وزوّد العداد إزاي؟",
      },
      {
        speaker: "teacher",
        text: "بالظبط! ده جوهر حلقة for.",
        codeExample: "for (let i = 1; i <= 4; i++) {\n  console.log(i);\n}",
      },
      {
        speaker: "student",
        text: "واضح جداً! هكتب حلقة for تطبع العداد حسب المطلوب في التحدي.",
      },
    ],
    "اكتب حلقة for تطبع i من 1 إلى 3.",
    "for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}",
    (_, comp) =>
      comp.includes("for(") && comp.includes("console.log(i);")
        ? { ok: true, out: "1, 2, 3" }
        : { ok: false, hint: "اكتب حلقة for تطبع i بداخلها." },
    "تجميع القيم داخل حلقة (بناء تراكمي)",
    [
      {
        speaker: "student",
        text: "فاكر لما كنا بنجمع أرقام في متغير سطر ورا سطر؟ نقدر نعمل ده تلقائياً جوه حلقة التكرار؟",
      },
      {
        speaker: "teacher",
        text: "أكيد! ده بناء تراكمي مثالي: نعرّف متغير للمجموع بره الحلقة مثلاً 0، وجوه كل لفة نضيف عليه قيمة i، وبعد ما الحلقة تخلص نطبع المجموع الكلي.",
        codeExample:
          "let sum = 0;\nfor (let i = 1; i <= 4; i++) {\n  sum = sum + i;\n}\nconsole.log(sum);",
      },
      {
        speaker: "student",
        text: "جميل جداً! كده الحلقة بتجمع وتراكم النتيجة والطباعة بتيجي بعد انتهاء الدوران.",
      },
    ],
    "عرّف sum = 0 واجمع i من 1 إلى 3 ثم اطبع sum.",
    "let sum = 0;\nfor (let i = 1; i <= 3; i++) {\n  sum = sum + i;\n}\nconsole.log(sum);",
    (_, comp) =>
      comp.includes("letsum=0;") && comp.includes("for(") && comp.includes("console.log(sum);")
        ? { ok: true, out: "6" }
        : { ok: false, hint: "عرّف sum = 0 واستخدم for ثم اطبع sum." },
    "المرور على عناصر مصفوفة داخل حلقة",
    [
      {
        speaker: "teacher",
        text: "الآن ندمج المستوى الخامس مع السادس: عندنا مصفوفة فيها عناصر، وبنمر عليها كلها في حلقة for من 0 لحد .length عشان نطبع كل عنصر بـ [i].",
        codeExample:
          'let levels = ["L1", "L2"];\nfor (let i = 0; i < levels.length; i++) {\n  console.log(levels[i]);\n}',
      },
      {
        speaker: "student",
        text: "رائع! كده المصفوفة والحلقة بقوا يشتغلوا مع بعض كفريق واحد.",
      },
    ],
    'عرّف tasks = ["Code", "Test"] واطبع عناصرها في حلقة.',
    'let tasks = ["Code", "Test"];\nfor (let i = 0; i < tasks.length; i++) {\n  console.log(tasks[i]);\n}',
    (_, comp) =>
      comp.includes('lettasks=["Code","Test"];') &&
      comp.includes("for(") &&
      comp.includes("console.log(tasks[i]);")
        ? { ok: true, out: "Code, Test" }
        : { ok: false, hint: "استخدم حلقة لطباعة tasks[i]." },
    [
      {
        prompt: "1) اكتب حلقة for تطبع i من 0 إلى 2.",
        placeholder: "for (let i = 0; i < 3; i++) {\n  console.log(i);\n}",
        check: (_, comp) =>
          comp.includes("for(") && comp.includes("console.log(i);")
            ? { ok: true, out: "0, 1, 2" }
            : { ok: false, hint: "اكتب حلقة for تطبع i." },
      },
      {
        prompt: "2) عرّف total = 0 واجمع i من 1 إلى 2 ثم اطبع total.",
        placeholder:
          "let total = 0;\nfor (let i = 1; i <= 2; i++) {\n  total += i;\n}\nconsole.log(total);",
        check: (_, comp) =>
          comp.includes("lettotal=0;") && comp.includes("console.log(total);")
            ? { ok: true, out: "3" }
            : { ok: false, hint: "عرّف total = 0 واطبع total." },
      },
      {
        prompt: '3) اطبع "Loop" داخل حلقة for.',
        placeholder: 'for (let i = 0; i < 2; i++) {\n  console.log("Loop");\n}',
        check: (_, comp) =>
          comp.includes("for(") && comp.includes('console.log("Loop");')
            ? { ok: true, out: "Loop x2" }
            : { ok: false, hint: 'اطبع "Loop" داخل حلقة for.' },
      },
      {
        prompt: "4) عرّف arr = [5, 10] واطبع arr[0].",
        placeholder: "let arr = [5, 10];\nconsole.log(arr[0]);",
        check: (_, comp) =>
          comp.includes("letarr=[5,10];") && comp.includes("console.log(arr[0]);")
            ? { ok: true, out: "5" }
            : { ok: false, hint: "عرّف arr واطبع arr[0]." },
      },
      {
        prompt: "5) اطبع arr[1] من المصفوفة السابقة.",
        placeholder: "let arr = [5, 10];\nconsole.log(arr[1]);",
        check: (_, comp) =>
          comp.includes("letarr=[5,10];") && comp.includes("console.log(arr[1]);")
            ? { ok: true, out: "10" }
            : { ok: false, hint: "اطبع arr[1]." },
      },
    ]
  ),

  // ==========================================
  // المستوى 7: الدوال وإعادة الاستخدام (Functions)
  // ==========================================
  ...createStandardLevel(
    7,
    "المستوى 7",
    "تعريف دالة واستدعاؤها (Function)",
    [
      {
        speaker: "teacher",
        text: "تخيل عندك وصفة أو أداة بتستخدمها كتير في مشروعك؛ بدل ما تكتب خطواتها كل مرة، بنحطها جوه دالة (function) وننادي عليها وقت ما نحب.",
      },
      {
        speaker: "student",
        text: "يعني لو عرّفت الدالة بس من غير ما أنادي عليها، هل هتشتغل لوحدها؟",
      },
      {
        speaker: "teacher",
        text: "لأ! تعريف الدالة بيجهزها، ولازم نستدعيها باسمها وقوسين () عشان تتنفذ.",
        codeExample: 'function welcomeUser() {\n  console.log("Welcome!");\n}\nwelcomeUser();',
      },
      {
        speaker: "student",
        text: "ممتاز! هعرّف دالة باسم المطلوب وأستدعيها بنفسي.",
      },
    ],
    'أنشئ دالة باسم sayHi تطبع "Hi!" ثم استدعها.',
    'function sayHi() {\n  console.log("Hi!");\n}\nsayHi();',
    (_, comp) =>
      comp.includes("functionsayHi()") &&
      comp.includes('console.log("Hi!");') &&
      comp.includes("sayHi();")
        ? { ok: true, out: "Hi!" }
        : { ok: false, hint: 'عرّف function sayHi() تطبع "Hi!" واستدعها بـ sayHi();.' },
    "إرسال مدخلات للدالة (Parameters)",
    [
      {
        speaker: "student",
        text: "طيب لو عايز الدالة متعملش نفس الرقم كل مرة، وتاخد رقم مختلف كل ما أنادي عليها؟",
      },
      {
        speaker: "teacher",
        text: "هنا بنحط معامل (Parameter) جوه قوس الدالة زي (n)، ولما نستدعيها بنبعت لها القيمة اللي عايزينها تحسب عليها.",
        codeExample:
          "function tripleNum(n) {\n  console.log(n * 3);\n}\ntripleNum(4);",
      },
      {
        speaker: "student",
        text: "جميل جداً! كده الدالة بقت مرنة وتقدر تشتغل على أي رقم نبعتهولها.",
      },
    ],
    "عرّف دالة doubleNum(n) تطبع n * 2 واستدعها بالقيمة 6.",
    "function doubleNum(n) {\n  console.log(n * 2);\n}\ndoubleNum(6);",
    (_, comp) =>
      comp.includes("functiondoubleNum(n)") &&
      comp.includes("console.log(n*2);") &&
      comp.includes("doubleNum(6);")
        ? { ok: true, out: "12" }
        : { ok: false, hint: "عرّف doubleNum(n) واستدعها بـ doubleNum(6);" },
    "إرجاع قيمة من الدالة (return) واستخدامها",
    [
      {
        speaker: "teacher",
        text: "أحياناً نحتاج الدالة ترجع الناتج لبره عشان نطبعه أو نستخدمه في مكان تاني؛ هنا نستخدم كلمة return.",
        codeExample:
          "function multiply(a, b) {\n  return a * b;\n}\nconsole.log(multiply(3, 5));",
      },
      {
        speaker: "student",
        text: "فهمت! return بترجع النتيجة من جوه الدالة، وبعدين بنطبعها بـ console.log().",
      },
    ],
    "عرّف دالة add(a, b) ترجع a + b واطبع add(3, 4).",
    "function add(a, b) {\n  return a + b;\n}\nconsole.log(add(3, 4));",
    (_, comp) =>
      comp.includes("functionadd(a,b)") &&
      comp.includes("returna+b;") &&
      comp.includes("console.log(add(3,4));")
        ? { ok: true, out: "7" }
        : { ok: false, hint: "استخدم return a + b داخل add(a, b)." },
    [
      {
        prompt: '1) عرّف دالة greet() تطبع "Hello" واستدعها.',
        placeholder: 'function greet() {\n  console.log("Hello");\n}\ngreet();',
        check: (_, comp) =>
          comp.includes("functiongreet()") && comp.includes("greet();")
            ? { ok: true, out: "Hello" }
            : { ok: false, hint: "عرّف greet() واستدعها." },
      },
      {
        prompt: "2) عرّف دالة square(x) ترجع x * x واطبع square(4).",
        placeholder: "function square(x) {\n  return x * x;\n}\nconsole.log(square(4));",
        check: (_, comp) =>
          comp.includes("functionsquare(x)") && comp.includes("returnx*x;")
            ? { ok: true, out: "16" }
            : { ok: false, hint: "اكتب return x * x داخل square(x)." },
      },
      {
        prompt: "3) استدعِ square(5) واطبع الناتج.",
        placeholder: "function square(x) {\n  return x * x;\n}\nconsole.log(square(5));",
        check: (_, comp) =>
          comp.includes("square(5)") && comp.includes("console.log")
            ? { ok: true, out: "25" }
            : { ok: false, hint: "استدعِ square(5) داخل console.log." },
      },
      {
        prompt: "4) عرّف دالة sumTwo(a, b) ترجع a + b واطبع sumTwo(2, 8).",
        placeholder: "function sumTwo(a, b) {\n  return a + b;\n}\nconsole.log(sumTwo(2, 8));",
        check: (_, comp) =>
          comp.includes("functionsumTwo(a,b)") && comp.includes("returna+b;")
            ? { ok: true, out: "10" }
            : { ok: false, hint: "عرّف sumTwo(a, b) مع return a + b." },
      },
      {
        prompt: '5) اطبع "Done" من دالة finish() واستدعها.',
        placeholder: 'function finish() {\n  console.log("Done");\n}\nfinish();',
        check: (_, comp) =>
          comp.includes("functionfinish()") && comp.includes("finish();")
            ? { ok: true, out: "Done" }
            : { ok: false, hint: "عرّف finish() واستدعها." },
      },
    ]
  ),

  // ==========================================
  // المستوى 8: الكائنات والبيانات المنظمة (Objects)
  // ==========================================
  ...createStandardLevel(
    8,
    "المستوى 8",
    "إنشاء كائن (Object) والوصول لخصائصه",
    [
      {
        speaker: "teacher",
        text: "لما يكون عندنا بيانات مرتبطة بحاجة واحدة—زي اسم مستخدم، عمره، أو بيانات منتج—الكائن {} بيجمعهم في شكل (خاصية: قيمة) عشان نرجعلهم بنقطة (.).",
      },
      {
        speaker: "student",
        text: "يعني بدل ما أعمل متغيرات متفرقة، أجمع خصائص الحاجة دي في كائن واحد وأقرأ الخاصية اللي عايزها؟",
      },
      {
        speaker: "teacher",
        text: "بالظبط! ده بينظّم البيانات جداً في أي تطبيق أو موقع.",
        codeExample:
          'const member = { name: "Laila", points: 90 };\nconsole.log(member.name);',
      },
      {
        speaker: "student",
        text: "واضح! هعرّف كائن باسم المطلوب وأطبع الخاصية المطلوبة منه.",
      },
    ],
    'عرّف كائناً باسم user به name: "Nour" واطبع user.name.',
    'const user = { name: "Nour" };\nconsole.log(user.name);',
    (_, comp) =>
      comp.includes('user={name:"Nour"}') && comp.includes("console.log(user.name);")
        ? { ok: true, out: "Nour" }
        : { ok: false, hint: 'اكتب const user = { name: "Nour" }; واطبع user.name.' },
    "تحديث خاصية داخل كائن (بناء وتعديل)",
    [
      {
        speaker: "student",
        text: "طيب لو سعر منتج أو عدد صفحات كتاب اتغير بعد ما عرّفنا الكائن، نعدّله إزاي؟",
      },
      {
        speaker: "teacher",
        text: "بنوصل للخاصية بالنقطة ونعطيها القيمة الجديدة؛ مثلاً item.price = 120; وبعدين نطبعها عشان نتأكد من التحديث.",
        codeExample:
          "const item = { price: 100 };\nitem.price = 120;\nconsole.log(item.price);",
      },
      {
        speaker: "student",
        text: "تمام! كده رجعنا لفكرة تحديث القيم بس جوه كائن منظم.",
      },
    ],
    "عرّف كائناً product به price: 50 ثم اجعله 75 واطبع product.price.",
    "const product = { price: 50 };\nproduct.price = 75;\nconsole.log(product.price);",
    (_, comp) =>
      comp.includes("product={price:50}") &&
      comp.includes("product.price=75;") &&
      comp.includes("console.log(product.price);")
        ? { ok: true, out: "75" }
        : { ok: false, hint: "حدّث product.price = 75 واطبعه." },
    "إضافة خاصية جديدة للكائن وقراءتها",
    [
      {
        speaker: "teacher",
        text: "الكائنات مرنة؛ نقدر نبدأ بكائن بسيط ثم نضيف له خاصية جديدة ونطبع قيمتها للتحقق.",
        codeExample:
          'const app = { name: "CODIO" };\napp.active = true;\nconsole.log(app.active);',
      },
      {
        speaker: "student",
        text: "ممتاز! هكتب الكائن وأطبع الخاصية المطلوبة بوضوح.",
      },
    ],
    "أضف خاصية active = true للكائن box واطبع box.active.",
    "const box = { active: true };\nconsole.log(box.active);",
    (_, comp) =>
      comp.includes("box={active:true}") && comp.includes("console.log(box.active);")
        ? { ok: true, out: "true" }
        : { ok: false, hint: "عرّف active: true داخل box واطبعه." },
    [
      {
        prompt: '1) عرّف car = { brand: "Toyota" } واطبع car.brand.',
        placeholder: 'const car = { brand: "Toyota" };\nconsole.log(car.brand);',
        check: (_, comp) =>
          comp.includes('car={brand:"Toyota"}') && comp.includes("console.log(car.brand);")
            ? { ok: true, out: "Toyota" }
            : { ok: false, hint: "اطبع car.brand." },
      },
      {
        prompt: "2) عرّف book = { pages: 120 } واطبع book.pages.",
        placeholder: "const book = { pages: 120 };\nconsole.log(book.pages);",
        check: (_, comp) =>
          comp.includes("book={pages:120}") && comp.includes("console.log(book.pages);")
            ? { ok: true, out: "120" }
            : { ok: false, hint: "اطبع book.pages." },
      },
      {
        prompt: "3) عدّل book.pages إلى 150 واطبعه.",
        placeholder: "const book = { pages: 120 };\nbook.pages = 150;\nconsole.log(book.pages);",
        check: (_, comp) =>
          comp.includes("book.pages=150;") && comp.includes("console.log(book.pages);")
            ? { ok: true, out: "150" }
            : { ok: false, hint: "حدّث book.pages = 150." },
      },
      {
        prompt: '4) عرّف profile = { city: "Cairo" } واطبع profile.city.',
        placeholder: 'const profile = { city: "Cairo" };\nconsole.log(profile.city);',
        check: (_, comp) =>
          comp.includes('profile={city:"Cairo"}') && comp.includes("console.log(profile.city);")
            ? { ok: true, out: "Cairo" }
            : { ok: false, hint: "اطبع profile.city." },
      },
      {
        prompt: "5) عرّف order = { total: 200 } واطبع order.total.",
        placeholder: "const order = { total: 200 };\nconsole.log(order.total);",
        check: (_, comp) =>
          comp.includes("order={total:200}") && comp.includes("console.log(order.total);")
            ? { ok: true, out: "200" }
            : { ok: false, hint: "اطبع order.total." },
      },
    ]
  ),

  // ==========================================
  // المستوى 9: بناء صفحات الويب وعناصرها
  // ==========================================
  ...createStandardLevel(
    9,
    "المستوى 9",
    "بناء العناوين والفقرات في الويب",
    [
      {
        speaker: "teacher",
        text: "الآن ننتقل لمرحلة مهمة جداً: إزاي البرمجة بتبني صفحات ويب حقيقية! في الويب بنستخدم وسوم مثل <h1> للعناوين الكبيرة و<p> للفقرات النصية.",
      },
      {
        speaker: "student",
        text: "يعني الكود اللي كنت بطبعه قبل كده يقدر يولّد عناصر صفحة ويب زي العناوين والنصوص؟",
      },
      {
        speaker: "teacher",
        text: "أيوه! لأن المتصفح بيفهم وسوم الويب ويحوّلها لعناصر مرئية على الشاشة.",
        codeExample: 'console.log("<h1>منصة التعلم</h1>");',
      },
      {
        speaker: "student",
        text: "تمام! هكتب وسم العنوان المطلوب للتحدي بتاعي بنفسي.",
      },
    ],
    'اطبع كود عنوان الصفحة: "<h1>My Store</h1>".',
    'console.log("<h1>My Store</h1>");',
    (c) =>
      c.includes("<h1>") && c.includes("</h1>") && c.endsWith(";")
        ? { ok: true, out: "<h1>My Store</h1>" }
        : { ok: false, hint: 'اكتب console.log("<h1>My Store</h1>");' },
    "بناء الأزرار والتفاعل في صفحة الويب",
    [
      {
        speaker: "student",
        text: "الصفحة مش عنوان بس؛ المستخدم بيحتاج زر يضغط عليه مثلاً للشراء أو البدء؛ بنكتبه إزاي؟",
      },
      {
        speaker: "teacher",
        text: "بنستخدم وسم <button> ونحط جواه نص الزر، وبعدين نقدر نطبعه أو ندمجه مع باقي عناصر الواجهة.",
        codeExample: 'console.log("<button>ابدأ الآن</button>");',
      },
      {
        speaker: "student",
        text: "واضح جداً! هطبع الزر المطلوب للتحدي ده.",
      },
    ],
    'اطبع كود زر: "<button>Buy Now</button>".',
    'console.log("<button>Buy Now</button>");',
    (c) =>
      c.includes("<button>") && c.includes("</button>") && c.endsWith(";")
        ? { ok: true, out: "<button>Buy Now</button>" }
        : { ok: false, hint: 'اكتب console.log("<button>Buy Now</button>");' },
    "دمج المتغيرات مع عناصر الويب (بناء ديناميكي)",
    [
      {
        speaker: "teacher",
        text: "هنا نجمع المتغيرات اللي اتعلمناها في المستوى الأول مع وسوم الويب؛ بدل ما نكتب العنوان ثابت، نخليه يقرأ من متغير ويدمج مع الوسم بعلامة +.",
        codeExample:
          'let courseName = "JavaScript";\nconsole.log("<h2>" + courseName + "</h2>");',
      },
      {
        speaker: "student",
        text: "فكرة رائعة! كده لو غيّرنا قيمة المتغير، العنوان في الصفحة هيتغير معاه تلقائياً.",
      },
    ],
    'عرّف title = "App" واطبع "<h2>" + title + "</h2>".',
    'let title = "App";\nconsole.log("<h2>" + title + "</h2>");',
    (_, comp) =>
      comp.includes('lettitle="App";') && comp.includes("<h2>") && comp.includes("</h2>")
        ? { ok: true, out: "<h2>App</h2>" }
        : { ok: false, hint: 'عرّف title = "App" واطبعه داخل وسم <h2>.' },
    [
      {
        prompt: '1) اطبع وسم فقرة: "<p>Welcome</p>".',
        placeholder: 'console.log("<p>Welcome</p>");',
        check: (c) =>
          c.includes("<p>") && c.includes("</p>") && c.endsWith(";")
            ? { ok: true, out: "<p>Welcome</p>" }
            : { ok: false, hint: 'اكتب console.log("<p>Welcome</p>");' },
      },
      {
        prompt: '2) اطبع وسم عنوان: "<h1>Home</h1>".',
        placeholder: 'console.log("<h1>Home</h1>");',
        check: (c) =>
          c.includes("<h1>") && c.includes("</h1>") && c.endsWith(";")
            ? { ok: true, out: "<h1>Home</h1>" }
            : { ok: false, hint: 'اكتب console.log("<h1>Home</h1>");' },
      },
      {
        prompt: '3) اطبع وسم زر: "<button>Save</button>".',
        placeholder: 'console.log("<button>Save</button>");',
        check: (c) =>
          c.includes("<button>") && c.includes("</button>") && c.endsWith(";")
            ? { ok: true, out: "<button>Save</button>" }
            : { ok: false, hint: 'اكتب console.log("<button>Save</button>");' },
      },
      {
        prompt: '4) عرّف brand = "Nova" واطبع "<h1>" + brand + "</h1>".',
        placeholder: 'let brand = "Nova";\nconsole.log("<h1>" + brand + "</h1>");',
        check: (_, comp) =>
          comp.includes('letbrand="Nova";') && comp.includes("<h1>")
            ? { ok: true, out: "<h1>Nova</h1>" }
            : { ok: false, hint: "عرّف brand واطبعه داخل <h1>." },
      },
      {
        prompt: '5) اطبع وسم حاوية: "<div>Card</div>".',
        placeholder: 'console.log("<div>Card</div>");',
        check: (c) =>
          c.includes("<div>") && c.includes("</div>") && c.endsWith(";")
            ? { ok: true, out: "<div>Card</div>" }
            : { ok: false, hint: 'اكتب console.log("<div>Card</div>");' },
      },
    ]
  ),

  // ==========================================
  // المستوى 10: ربط المنطق بالواجهة وبناء الأنظمة
  // ==========================================
  ...createStandardLevel(
    10,
    "المستوى 10",
    "منطق السلة وحساب الإجمالي التراكمي",
    [
      {
        speaker: "teacher",
        text: "في المستوى العاشر بنجمع كل اللي اتعلمناه عشان نبني منطق أنظمة حقيقية؛ مثلاً في سلة شراء عندنا مصفوفة أسعار وبنحسب مجموعها ونطبعه.",
      },
      {
        speaker: "student",
        text: "يعني بنستخدم المصفوفة من المستوى الخامس مع الحساب والطباعة من الأول والتاني؟",
      },
      {
        speaker: "teacher",
        text: "بالظبط! ده البناء التراكمي اللي كنا بنتكلم عنه: كل مهارة قديمة بتخدم النظام الجديد.",
        codeExample:
          "let prices = [120, 80];\nlet total = prices[0] + prices[1];\nconsole.log(total);",
      },
      {
        speaker: "student",
        text: "جميل جداً! هحسب مجموع السلة حسب أرقام التحدي وأطبعه.",
      },
    ],
    "عرّف cart = [100, 200] واحسب total = cart[0] + cart[1] واطبعه.",
    "let cart = [100, 200];\nlet total = cart[0] + cart[1];\nconsole.log(total);",
    (_, comp) =>
      comp.includes("letcart=[100,200];") &&
      comp.includes("cart[0]+cart[1]") &&
      comp.includes("console.log(total);")
        ? { ok: true, out: "300" }
        : { ok: false, hint: "اجمع cart[0] + cart[1] داخل total واطبعه." },
    "التحقق من حالة الطلب أو الدفع بمنطق واضح",
    [
      {
        speaker: "student",
        text: "بعد حساب السلة، النظام محتاج يقرر هل الطلب اتأكد ولا لسه؛ ده بيتم بالشروط اللي خدناها؟",
      },
      {
        speaker: "teacher",
        text: "أكيد! بنفحص حالة الدفع أو التأكيد داخل if ونطبع رسالة واضحة للنظام والمستخدم.",
        codeExample:
          'let confirmed = true;\nif (confirmed) {\n  console.log("Payment Verified");\n}',
      },
      {
        speaker: "student",
        text: "واضح جداً! هكتب الشرط المطلوب للتأكد من حالة الطلب.",
      },
    ],
    'عرّف paid = true ولو paid اطبع "Order Confirmed".',
    'let paid = true;\nif (paid) {\n  console.log("Order Confirmed");\n}',
    (_, comp) =>
      comp.includes("letpaid=true;") &&
      comp.includes("if(paid)") &&
      comp.includes('console.log("Order Confirmed");')
        ? { ok: true, out: "Order Confirmed" }
        : { ok: false, hint: 'اكتب شرط if (paid) يطبع "Order Confirmed".' },
    "تجميع دالة وشرط لبناء نظام متكامل",
    [
      {
        speaker: "teacher",
        text: "هنا نجمع الدوال (المستوى السابع) مع الشروط (المستوى التالت): دالة بتستقبل قيمة، تختبرها بشرط، وترجع النتيجة، وبنطبع استدعاء الدالة.",
        codeExample:
          'function checkPass(m) {\n  if (m >= 50) return "Passed";\n  return "Retry";\n}\nconsole.log(checkPass(75));',
      },
      {
        speaker: "student",
        text: "رائع! كده الكود بقى منظم وقابل لإعادة الاستخدام وبياخد قرار منطقي.",
      },
    ],
    "عرّف دالة checkScore(s) ترجع s >= 60 واطبع نتيجتها مع 80.",
    'function checkScore(s) {\n  if (s >= 60) return "Passed";\n  return "Retry";\n}\nconsole.log(checkScore(80));',
    (_, comp) =>
      comp.includes("functioncheckScore(s)") &&
      comp.includes("80") &&
      comp.includes("console.log")
        ? { ok: true, out: "Passed" }
        : { ok: false, hint: "عرّف دالة checkScore(s) واستدعها بالقيمة 80." },
    [
      {
        prompt: "1) عرّف prices = [50, 50] واطبع مجموعهما.",
        placeholder: "let prices = [50, 50];\nconsole.log(prices[0] + prices[1]);",
        check: (_, comp) =>
          comp.includes("letprices=[50,50];") && comp.includes("prices[0]+prices[1]")
            ? { ok: true, out: "100" }
            : { ok: false, hint: "اجمع prices[0] + prices[1]." },
      },
      {
        prompt: '2) عرّف active = true ولو active اطبع "Live".',
        placeholder: 'let active = true;\nif (active) {\n  console.log("Live");\n}',
        check: (_, comp) =>
          comp.includes("letactive=true;") && comp.includes('console.log("Live");')
            ? { ok: true, out: "Live" }
            : { ok: false, hint: 'اطبع "Live" عند تحقق active.' },
      },
      {
        prompt: "3) عرّف دالة calc(x) ترجع x * 3 واطبع calc(4).",
        placeholder: "function calc(x) {\n  return x * 3;\n}\nconsole.log(calc(4));",
        check: (_, comp) =>
          comp.includes("functioncalc(x)") && comp.includes("returnx*3;")
            ? { ok: true, out: "12" }
            : { ok: false, hint: "اكتب return x * 3 داخل calc(x)." },
      },
      {
        prompt: '4) اطبع عنوان قسم: "<h2>Projects</h2>".',
        placeholder: 'console.log("<h2>Projects</h2>");',
        check: (c) =>
          c.includes("<h2>") && c.includes("</h2>") && c.endsWith(";")
            ? { ok: true, out: "<h2>Projects</h2>" }
            : { ok: false, hint: 'اكتب console.log("<h2>Projects</h2>");' },
      },
      {
        prompt: "5) عرّف points = 100 واطبع points.",
        placeholder: "let points = 100;\nconsole.log(points);",
        check: (_, comp) =>
          comp.includes("letpoints=100;") && comp.includes("console.log(points);")
            ? { ok: true, out: "100" }
            : { ok: false, hint: "عرّف points = 100 واطبعه." },
      },
    ]
  ),

  // ==========================================
  // المستوى 11: مشروع التخرج الكامل للطالب
  // ==========================================
  {
    id: "l11-capstone",
    levelId: 11,
    number: "مشروع التخرج",
    title: "بناء كود مشروع أو موقع متكامل بنفسك 🚀",
    isCapstone: true,
    steps: [
      {
        id: 1,
        dialogue: [
          {
            speaker: "teacher",
            text: "مبروك وصولك للمستوى 11: مشروع التخرج! هنا أنت القائد والمعماري؛ اجمع كل المهارات اللي اتعلمتها من أول المستوى الأول لحد العاشر في كود مشروع أو نظام أو صفحة من اختيارك، وشغّله لتثبت قدرتك على البناء الكامل.",
            codeExample:
              'const siteName = "CODIO Project";\nlet visitors = 120;\nfunction summary() {\n  return siteName + " - Visitors: " + visitors;\n}\nconsole.log(summary());',
          },
          {
            speaker: "student",
            text: "جاهز يا أستاذ ألفا! هكتب كود مشروع متكامل بنفسي وأختبر نتيجته وأحفظه في حسابي.",
          },
        ],
        taskPrompt:
          "اكتب كود مشروعك الكامل (من سطرين على الأقل مع console.log) سواء على الموبايل أو اللابتوب، ثم شغّله واحفظه.",
        starterCode:
          'const projectTitle = "Smart Store";\nlet itemsCount = 3;\nconsole.log(projectTitle + " | Items: " + itemsCount);',
        placeholder: "اكتب كود مشروعك الكامل هنا...",
        validate: (raw) => {
          const execRes = executeUserJs(raw);
          const code = normalizeCode(raw);
          const lines = code
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean);

          if (execRes.runtimeError) {
            return {
              isValid: false,
              errorHint: `سبب الخطأ: ${execRes.runtimeError}. طريقة الإصلاح: راجع كتابة المتغيرات والأقواس وعلامات التنصيص ثم أعد التشغيل.`,
              output: execRes.logs.join("\n") || `Error: ${execRes.runtimeError}`,
            };
          }

          if (lines.length < 2 || !code.includes("console.log")) {
            return {
              isValid: false,
              errorHint:
                "سبب الخطأ: اكتب مشروعاً متكاملاً من سطرين على الأقل يتضمن تعريف بيانات وطباعة النتيجة عبر console.log().",
              output:
                execRes.logs.join("\n") ||
                "أضف سطرين على الأقل مع console.log() لعرض مخرجات مشروعك.",
            };
          }

          return {
            isValid: true,
            output:
              execRes.logs.join("\n") ||
              "تم تشغيل مشروع التخرج وحفظه في ملفك الشخصي بنجاح!",
          };
        },
      },
    ],
  },
];

function isLessonUnlockedInLevel(
  levelLessons: Lesson[],
  lessonIndex: number,
  completedLessons: string[]
): boolean {
  if (lessonIndex <= 0) return true;
  const previousLesson = levelLessons[lessonIndex - 1];
  return completedLessons.includes(previousLesson.id);
}

export default function CodioPlatform() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [authMode, setAuthMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [loginPassword, setLoginPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regAge, setRegAge] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [syncNotice, setSyncNotice] = useState("");
  const [showVisionModal, setShowVisionModal] = useState(false);

  const [view, setView] = useState<"MAP" | "LESSON">("MAP");
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [currentLessonId, setCurrentLessonId] = useState<string>("l1-d1");

  const [stepIndex, setStepIndex] = useState(0);
  const [visibleDialogueCount, setVisibleDialogueCount] = useState(1);
  const [userCode, setUserCode] = useState("");
  const [examScore, setExamScore] = useState(0);
  const [examResultModal, setExamResultModal] = useState<{
    show: boolean;
    grade: string;
    passed: boolean;
    score: number;
    total: number;
  } | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "IDLE" | "ERROR" | "SUCCESS";
    message: string;
    output?: string;
  }>({ type: "IDLE", message: "" });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    if (!loginPassword.trim()) {
      setAuthError("من فضلك اكتب كلمة المرور الخاصة بك.");
      return;
    }

    const sb = getSupabase();
    if (!sb) {
      setAuthError("إعدادات قاعدة البيانات غير متاحة حالياً.");
      return;
    }

    setAuthLoading(true);
    try {
      const { data, error } = await sb
        .from("qureo_students")
        .select("*")
        .eq("password", loginPassword.trim())
        .limit(1)
        .single();

      setAuthLoading(false);
      if (error || !data) {
        setAuthError("كلمة المرور غير صحيحة أو غير مسجلة.");
        return;
      }
      const profile = data as StudentProfile;
      setStudent(profile);
      setSelectedLevel(Math.min(profile.current_level || 1, LEVELS_INFO.length));
    } catch {
      setAuthLoading(false);
      setAuthError("تعذر الاتصال بقاعدة البيانات حالياً، تحقق من الاتصال وحاول مرة أخرى.");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    if (!regName.trim() || !regAge.trim() || !regPassword.trim()) {
      setAuthError("يرجى إدخال الاسم والعمر وكلمة المرور.");
      return;
    }

    const sb = getSupabase();
    if (!sb) {
      setAuthError("إعدادات قاعدة البيانات غير متاحة حالياً.");
      return;
    }

    setAuthLoading(true);
    try {
      const { data: existing } = await sb
        .from("qureo_students")
        .select("id")
        .eq("password", regPassword.trim());

      if (existing && existing.length > 0) {
        setAuthLoading(false);
        setAuthError("كلمة المرور مستخدمة بالفعل، اختر كلمة مرور أخرى.");
        return;
      }

      const { data, error } = await sb
        .from("qureo_students")
        .insert([
          {
            student_name: regName.trim(),
            age: parseInt(regAge, 10),
            password: regPassword.trim(),
            current_level: 1,
            completed_lessons: [],
            level_grades: {},
            capstone_project: "",
          },
        ])
        .select()
        .single();

      setAuthLoading(false);
      if (error || !data) {
        setAuthError("تعذر حفظ الحساب. راجع إعدادات جدول qureo_students.");
        return;
      }
      setStudent(data as StudentProfile);
      setSelectedLevel(1);
    } catch {
      setAuthLoading(false);
      setAuthError("تعذر الاتصال بقاعدة البيانات حالياً، تحقق من الاتصال وحاول مرة أخرى.");
    }
  };

  const syncStudentProgress = async (
    updatedCompleted: string[],
    updatedLevel: number,
    updatedGrades: Record<string, string>,
    updatedCapstone?: string
  ) => {
    if (!student) return;
    const capstoneVal =
      updatedCapstone !== undefined ? updatedCapstone : student.capstone_project || "";
    const updatedProfile: StudentProfile = {
      ...student,
      completed_lessons: updatedCompleted,
      current_level: updatedLevel,
      level_grades: updatedGrades,
      capstone_project: capstoneVal,
    };
    setStudent(updatedProfile);

    const sb = getSupabase();
    if (!sb) {
      setSyncNotice("تم حفظ التقدّم محلياً في الجلسة الحالية.");
      return;
    }

    try {
      const { error } = await sb
        .from("qureo_students")
        .update({
          completed_lessons: updatedCompleted,
          current_level: updatedLevel,
          level_grades: updatedGrades,
          capstone_project: capstoneVal,
        })
        .eq("id", student.id);

      if (error) {
        setSyncNotice("تم حفظ التقدّم محلياً وسيتم مزامنته عند استقرار الاتصال.");
      } else {
        setSyncNotice("");
      }
    } catch {
      setSyncNotice("تم حفظ التقدّم محلياً وسيتم مزامنته عند استقرار الاتصال.");
    }
  };

  const currentLesson =
    ALL_LESSONS.find((l) => l.id === currentLessonId) || ALL_LESSONS[0];
  const currentStep = currentLesson.steps[stepIndex];
  const isDialogueFinished = visibleDialogueCount >= currentStep.dialogue.length;

  const startLesson = (lessonId: string) => {
    const lesson = ALL_LESSONS.find((l) => l.id === lessonId);
    if (!lesson || !student) return;

    const sameLevelLessons = ALL_LESSONS.filter((l) => l.levelId === lesson.levelId);
    const idxInLevel = sameLevelLessons.findIndex((l) => l.id === lesson.id);
    if (
      !isLessonUnlockedInLevel(
        sameLevelLessons,
        idxInLevel,
        student.completed_lessons || []
      )
    ) {
      return;
    }

    const initialCode =
      lesson.isCapstone && student.capstone_project
        ? student.capstone_project
        : lesson.steps[0].starterCode;
    setCurrentLessonId(lessonId);
    setStepIndex(0);
    setVisibleDialogueCount(1);
    setUserCode(initialCode);
    setExamScore(0);
    setExamResultModal(null);
    setFeedback({ type: "IDLE", message: "" });
    setView("LESSON");
  };

  const insertSnippet = (snippet: string) => {
    if (
      !isDialogueFinished ||
      feedback.type === "SUCCESS" ||
      (currentLesson.isExam && feedback.type !== "IDLE")
    ) {
      return;
    }
    setUserCode((prev) => {
      const needsSpace =
        prev.length > 0 &&
        !prev.endsWith(" ") &&
        !prev.endsWith("\n") &&
        snippet.startsWith("let");
      return `${prev}${needsSpace ? " " : ""}${snippet}`;
    });
  };

  const handleRunCode = () => {
    const result = currentStep.validate(userCode);

    if (currentLesson.isExam) {
      if (result.isValid) {
        setExamScore((prev) => prev + 1);
        setFeedback({
          type: "SUCCESS",
          message: "إجابة صحيحة! أحسنت.",
          output: result.output || "OK",
        });
      } else {
        setFeedback({
          type: "ERROR",
          message: `إجابة غير صحيحة. ${result.errorHint || ""}`,
          output: result.output || "",
        });
      }
      return;
    }

    if (result.isValid) {
      setFeedback({
        type: "SUCCESS",
        message: currentLesson.isCapstone
          ? "رائع! مشروعك البرمجي يعمل بنجاح وجاهز للحفظ."
          : "ممتاز! الكود صحيح تماماً.",
        output: result.output || "OK",
      });
    } else {
      setFeedback({
        type: "ERROR",
        message: result.errorHint || "راجع الكود وحاول مرة أخرى.",
        output: result.output || "",
      });
    }
  };

  const handleNextStep = async () => {
    if (!student) return;

    if (stepIndex + 1 < currentLesson.steps.length) {
      const nextIdx = stepIndex + 1;
      setStepIndex(nextIdx);
      setVisibleDialogueCount(1);
      setUserCode(currentLesson.steps[nextIdx].starterCode);
      setFeedback({ type: "IDLE", message: "" });
      return;
    }

    if (currentLesson.isExam) {
      const total = currentLesson.steps.length;
      const finalScore = examScore;
      let grade = "راسب";
      let passed = false;

      if (finalScore === 5) {
        grade = "امتياز";
        passed = true;
      } else if (finalScore === 4) {
        grade = "جيد جداً";
        passed = true;
      } else if (finalScore === 3) {
        grade = "جيد";
        passed = true;
      } else {
        grade = "راسب";
        passed = false;
      }

      const updatedGrades = {
        ...student.level_grades,
        [currentLesson.levelId.toString()]: grade,
      };

      if (passed) {
        const updatedCompleted = student.completed_lessons.includes(currentLesson.id)
          ? student.completed_lessons
          : [...student.completed_lessons, currentLesson.id];

        const nextLevel = Math.min(
          LEVELS_INFO.length,
          Math.max(student.current_level, currentLesson.levelId + 1)
        );

        await syncStudentProgress(updatedCompleted, nextLevel, updatedGrades);
        setSelectedLevel(nextLevel);
      } else {
        const filteredCompleted = student.completed_lessons.filter(
          (id) => !id.startsWith(`l${currentLesson.levelId}-`)
        );
        await syncStudentProgress(
          filteredCompleted,
          currentLesson.levelId,
          updatedGrades
        );
        setSelectedLevel(currentLesson.levelId);
      }

      setExamResultModal({
        show: true,
        grade,
        passed,
        score: finalScore,
        total,
      });
      return;
    }

    const updatedCompleted = student.completed_lessons.includes(currentLesson.id)
      ? student.completed_lessons
      : [...student.completed_lessons, currentLesson.id];

    const updatedGrades = currentLesson.isCapstone
      ? { ...student.level_grades, "11": "امتياز (مشروع مكتمل)" }
      : student.level_grades;

    await syncStudentProgress(
      updatedCompleted,
      student.current_level,
      updatedGrades,
      currentLesson.isCapstone ? userCode : undefined
    );

    setView("MAP");
  };

  const renderVisionFooter = () => (
    <footer className="max-w-6xl mx-auto px-4 pb-8 pt-2">
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <p className="text-xs text-slate-600 font-semibold">
          منصة <span className="font-extrabold text-slate-900">CODIO</span> • تعلّم البرمجة خطوة بخطوة بوضوح وتطبيق عملي.
        </p>
        <button
          type="button"
          onClick={() => setShowVisionModal(true)}
          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold transition shadow-sm"
        >
          رؤية المنصة
        </button>
      </div>
    </footer>
  );

  const renderVisionModal = () =>
    showVisionModal ? (
      <div className="fixed inset-0 z-40 bg-slate-950/60 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xl text-right">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="inline-block px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-extrabold">
              رؤية المنصة
            </span>
            <button
              type="button"
              onClick={() => setShowVisionModal(false)}
              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              إغلاق
            </button>
          </div>

          <h2 className="text-xl font-extrabold text-slate-900">
            ما هي رؤية منصة CODIO ولماذا أُنشئت؟
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            أُنشئت منصة <strong className="text-blue-700">CODIO</strong> لتجعل تعلّم البرمجة تجربة بسيطة، متدرجة، وممتعة بعيداً عن التعقيد والحفظ النظري الجاف، بحيث يبدأ المتعلّم من الصفر ويصل إلى بناء مشروع كامل خطوة بخطوة.
          </p>
          <ul className="space-y-2 text-xs text-slate-700 font-semibold bg-blue-50/70 border border-blue-100 rounded-2xl p-4">
            <li>• حوار تفاعلي بين «الأستاذ ألفا» والطالب يشرح الفكرة في سياق عملي وقصصي واضح.</li>
            <li>• بناء تراكمي يشبه قواعد اللغة: كل خطوة تضيف وتبني فوق ما سبقها حتى يتكون الكود الكامل.</li>
            <li>• تطبيق عملي فوري على الموبايل أو اللابتوب مع قفل تدريجي يضمن إتقان كل درس قبل الانتقال للتالي.</li>
          </ul>

          <button
            type="button"
            onClick={() => setShowVisionModal(false)}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold transition"
          >
            فهمت الرؤية، نكمل التعلّم
          </button>
        </div>
      </div>
    ) : null;

  if (!student) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between"
      >
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="text-center mb-6">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-600 mb-2">
                CODIO • 11 مستويات تفاعلية
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900">
                أهلاً بك في منصة CODIO
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                تعلّم البرمجة خطوة بخطوة مع الأستاذ ألفا من الموبايل أو اللابتوب
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl mb-5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("LOGIN");
                  setAuthError("");
                }}
                className={`py-2 rounded-xl text-sm font-bold transition ${
                  authMode === "LOGIN"
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("REGISTER");
                  setAuthError("");
                }}
                className={`py-2 rounded-xl text-sm font-bold transition ${
                  authMode === "REGISTER"
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                حساب جديد
              </button>
            </div>

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {authError}
              </div>
            )}

            {authMode === "LOGIN" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور الخاصة بك"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-400 text-white font-bold text-sm transition"
                >
                  {authLoading ? "جاري الدخول..." : "دخول إلى المنصة"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الاسم
                  </label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="اكتب اسمك"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    العمر
                  </label>
                  <input
                    type="number"
                    value={regAge}
                    onChange={(e) => setRegAge(e.target.value)}
                    placeholder="مثال: 16"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="اختر كلمة مرور لحفظ تقدمك"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-400 text-white font-bold text-sm transition"
                >
                  {authLoading ? "جاري إنشاء الحساب..." : "إنشاء حساب والبدء"}
                </button>
              </form>
            )}
          </div>
        </div>
        {renderVisionFooter()}
        {renderVisionModal()}
      </div>
    );
  }

  const levelLessons = ALL_LESSONS.filter((l) => l.levelId === selectedLevel);
  const currentLevelMeta =
    LEVELS_INFO.find((lv) => lv.id === selectedLevel) || LEVELS_INFO[0];
  const completedSet = new Set(student.completed_lessons || []);

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      <div>
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setView("MAP")}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-extrabold text-sm"
              >
                CODIO
              </button>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  مرحباً، {student.student_name}
                </p>
                <p className="text-xs text-slate-500">
                  المستوى الحالي: {student.current_level} من {LEVELS_INFO.length}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {view === "LESSON" && (
                <button
                  type="button"
                  onClick={() => setView("MAP")}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                >
                  العودة لخريطة المستويات
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setStudent(null);
                  setView("MAP");
                  setFeedback({ type: "IDLE", message: "" });
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                خروج
              </button>
            </div>
          </div>
          {syncNotice && (
            <div className="bg-amber-50 border-t border-amber-200 text-amber-800 text-xs px-4 py-1.5 text-center font-semibold">
              {syncNotice}
            </div>
          )}
        </header>

        {view === "MAP" ? (
          <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
            <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-extrabold text-slate-800 mb-3">
                خريطة الـ 11 مستوى
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {LEVELS_INFO.map((lv) => {
                  const isUnlocked = lv.id <= (student.current_level || 1);
                  const isSelected = lv.id === selectedLevel;
                  const grade = student.level_grades?.[lv.id.toString()];

                  return (
                    <button
                      key={lv.id}
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => setSelectedLevel(lv.id)}
                      className={`shrink-0 px-4 py-2.5 rounded-2xl border text-right transition ${
                        isSelected
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : isUnlocked
                          ? "bg-white text-slate-800 border-slate-200 hover:border-indigo-300"
                          : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                      }`}
                    >
                      <div className="text-xs font-extrabold">المستوى {lv.id}</div>
                      <div className="text-[11px] opacity-85">{lv.tag}</div>
                      {grade && (
                        <div
                          className={`mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${
                            isSelected
                              ? "bg-white/20 text-white"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {grade}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-bold text-indigo-600">
                    {currentLevelMeta.tag}
                  </span>
                  <h1 className="text-xl font-extrabold text-slate-900">
                    {currentLevelMeta.title}
                  </h1>
                </div>
                {student.level_grades?.[selectedLevel.toString()] && (
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    تقييم المستوى: {student.level_grades[selectedLevel.toString()]}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {levelLessons.map((lesson, idx) => {
                  const isDone = completedSet.has(lesson.id);
                  const unlocked = isLessonUnlockedInLevel(
                    levelLessons,
                    idx,
                    student.completed_lessons || []
                  );
                  const prevLesson = idx > 0 ? levelLessons[idx - 1] : null;

                  return (
                    <div
                      key={lesson.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                        unlocked
                          ? "border-slate-200 bg-slate-50/50"
                          : "border-slate-200/80 bg-slate-100/70 opacity-80"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-extrabold text-indigo-600">
                            {lesson.number}
                          </span>
                          {isDone ? (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              مكتمل
                            </span>
                          ) : unlocked ? (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                              متاح الآن
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                              مغلق 🔒
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {lesson.title}
                        </h3>
                        {!unlocked && prevLesson && (
                          <p className="text-[11px] text-slate-500 mt-1.5">
                            أكمل «{prevLesson.number}» أولاً لفتح هذا الجزء.
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => startLesson(lesson.id)}
                        className={`w-full py-2.5 rounded-xl text-xs font-bold transition ${
                          unlocked
                            ? "bg-indigo-600 hover:bg-indigo-500 text-white"
                            : "bg-slate-200 text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        {!unlocked
                          ? `مغلق (أكمل ${prevLesson?.number || "السابق"})`
                          : isDone
                          ? "إعادة التدريب / المراجعة"
                          : "ابدأ الآن"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </main>
        ) : (
          <main className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-indigo-600">
                    {currentLesson.number} • المستوى {currentLesson.levelId}
                  </span>
                  {currentLesson.isExam && (
                    <span className="text-xs font-bold text-slate-600">
                      السؤال {stepIndex + 1} من {currentLesson.steps.length}
                    </span>
                  )}
                </div>

                <h1 className="text-lg font-extrabold text-slate-900">
                  {currentLesson.title}
                </h1>

                <div className="space-y-3">
                  {currentStep.dialogue
                    .slice(0, visibleDialogueCount)
                    .map((turn, idx) => (
                      <div
                        key={idx}
                        className={`rounded-2xl p-3.5 text-sm leading-relaxed ${
                          turn.speaker === "teacher"
                            ? "bg-indigo-50 border border-indigo-100 text-slate-800"
                            : "bg-slate-100 border border-slate-200 text-slate-800"
                        }`}
                      >
                        <div className="text-xs font-extrabold mb-1 text-indigo-700">
                          {turn.speaker === "teacher" ? "الأستاذ ألفا" : "الطالب"}
                        </div>
                        <p>{turn.text}</p>
                        {turn.codeExample && (
                          <pre
                            dir="ltr"
                            className="mt-2 p-2.5 rounded-xl bg-slate-900 text-emerald-400 font-mono text-xs overflow-x-auto text-left"
                          >
                            {turn.codeExample}
                          </pre>
                        )}
                      </div>
                    ))}
                </div>

                {!isDialogueFinished && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleDialogueCount((c) =>
                        Math.min(c + 1, currentStep.dialogue.length)
                      )
                    }
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                  >
                    متابعة الحوار مع الأستاذ ألفا
                  </button>
                )}

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                  <div className="text-xs font-extrabold text-amber-900 mb-1">
                    المطلوب تنفيذه:
                  </div>
                  <p className="text-sm font-semibold text-amber-950">
                    {currentStep.taskPrompt}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-slate-700">
                    محرر الأكواد (JavaScript)
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    editor.js
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {MOBILE_SNIPPETS.map((snip) => (
                    <button
                      key={snip}
                      type="button"
                      onClick={() => insertSnippet(snip)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono text-xs font-bold"
                    >
                      {snip}
                    </button>
                  ))}
                </div>

                <textarea
                  dir="ltr"
                  value={userCode}
                  disabled={
                    !isDialogueFinished ||
                    feedback.type === "SUCCESS" ||
                    (currentLesson.isExam && feedback.type !== "IDLE")
                  }
                  onChange={(e) => {
                    setUserCode(e.target.value);
                    if (feedback.type === "ERROR") {
                      setFeedback({ type: "IDLE", message: "", output: "" });
                    }
                  }}
                  placeholder={
                    isDialogueFinished
                      ? currentStep.placeholder
                      : "أكمل الحوار أولاً لفتح محرر الأكواد..."
                  }
                  className="w-full flex-1 min-h-[200px] bg-slate-950 text-emerald-400 font-mono text-sm p-4 rounded-2xl focus:outline-none text-left"
                />

                <button
                  type="button"
                  onClick={handleRunCode}
                  disabled={
                    !isDialogueFinished ||
                    feedback.type === "SUCCESS" ||
                    (currentLesson.isExam && feedback.type !== "IDLE")
                  }
                  className="mt-4 w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold py-3 rounded-xl transition flex items-center justify-center gap-2"
                >
                  <span className="font-mono text-xs">&gt;_</span>
                  <span>تشغيل وفحص الكود</span>
                </button>

                {feedback.type !== "IDLE" && (
                  <div
                    className={`mt-4 p-3.5 rounded-2xl text-xs font-bold leading-relaxed ${
                      feedback.type === "SUCCESS"
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                        : "bg-rose-50 border border-rose-200 text-rose-800"
                    }`}
                  >
                    {feedback.message}
                  </div>
                )}

                {feedback.type === "SUCCESS" && (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="mt-3 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold transition"
                  >
                    {stepIndex + 1 < currentLesson.steps.length
                      ? "السؤال التالي"
                      : currentLesson.isExam
                      ? "إنهاء الاختبار وعرض التقدير"
                      : currentLesson.isCapstone
                      ? "حفظ مشروع التخرج وإكمال المستوى 11"
                      : "إكمال الدرس وفتح الخطوة التالية"}
                  </button>
                )}
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
                  <span>مخرجات التنفيذ (Console Output):</span>
                  <span className="font-mono text-[11px] text-slate-400">
                    stdout
                  </span>
                </div>
                <div
                  dir="ltr"
                  className="bg-slate-900 rounded-xl p-3.5 font-mono text-sm min-h-[56px] text-left whitespace-pre-wrap"
                >
                  {feedback.output ? (
                    <span className="font-bold text-emerald-400">
                      &gt; {feedback.output}
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      // Ready to run code...
                    </span>
                  )}
                </div>
              </div>
            </div>
          </main>
        )}
      </div>

      {renderVisionFooter()}
      {renderVisionModal()}

      {examResultModal?.show && (
        <div className="fixed inset-0 z-30 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 text-center space-y-4 shadow-xl">
            <h2 className="text-xl font-extrabold text-slate-900">
              نتيجة اختبار المستوى {currentLesson.levelId}
            </h2>
            <p className="text-sm font-bold text-slate-700">
              الدرجة: {examResultModal.score} من {examResultModal.total}
            </p>
            <div
              className={`inline-block px-4 py-1.5 rounded-full text-sm font-extrabold ${
                examResultModal.passed
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              التقدير: {examResultModal.grade}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {examResultModal.passed
                ? "مبروك اجتياز المستوى! تم فتح المستوى التالي وحفظ نتيجتك."
                : "يلزم الحصول على 3 من 5 على الأقل لاجتياز المستوى. أعد محاولة المستوى من جديد."}
            </p>
            <button
              type="button"
              onClick={() => {
                setExamResultModal(null);
                setView("MAP");
              }}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold"
            >
              العودة إلى خريطة المستويات
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
