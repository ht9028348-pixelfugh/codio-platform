"use client";

import React, { useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js"

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
 "[https://hawbihuiehocabxgxnmf.supabase.co](https://hawbihuiehocabxgxnmf.supabase.co)"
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
      const res = fn(normalizeCode(raw), compactCode(raw));
      return res.ok
        ? { isValid: true, output: res.out || "OK" }
        : { isValid: false, errorHint: res.hint || "راجع الكود وحاول مرة أخرى." };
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
            text: `السؤال ${idx + 1} من 5 في اختبار ${topicName}: اكتب الكود الصحيح كاملاً ثم اضغط تشغيل وفحص الكود.`,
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
  // المستوى 1
  ...createStandardLevel(
    1,
    "المستوى 1",
    "الطباعة والتعارف مع الأستاذ ألفا",
    [
      {
        speaker: "teacher",
        text: "أهلاً بك في رحلة البرمجة على CODIO! تقدر تشتغل من الموبايل أو اللابتوب بنفس الكفاءة. أول خطوة إننا نرسل رسالة واضحة للنظام عشان نعرف إنه شغال.",
        codeExample: 'console.log("Start Game");',
      },
      {
        speaker: "student",
        text: "جميل جداً! يعني أي رسالة عايز أظهرها في شاشة التنفيذ بكتبها جوه console.log().",
      },
      {
        speaker: "teacher",
        text: 'بالظبط، وبنحط النص بين علامتي تنصيص "" ونقفل السطر بفاصلة منقوطة (;). جرّب تطبع جملة "Hello Code".',
      },
    ],
    'اكتب كود يطبع "Hello Code" منتهياً بفاصلة منقوطة (;).',
    'console.log("Hello Code");',
    (c) =>
      c.includes("console.log") && c.toLowerCase().includes("hello code") && c.endsWith(";")
        ? { ok: true, out: "Hello Code" }
        : { ok: false, hint: 'استخدم console.log("Hello Code"); وتأكد من الفاصلة المنقوطة ;.' },
    "قصة رحلة الصيد وبناء كود متعدد الأسطر",
    [
      {
        speaker: "student",
        text: "يا أستاذ، أنا طلعت رحلة صيد؛ في البداية اصطدت 0 سمكة، وبعدين اصطدت 3 سمكات، وبالليل اصطدت 10 سمكات كمان! إزاي أكتب كود يحسبهم؟",
      },
      {
        speaker: "teacher",
        text: "قصة رائعة! بنبدأ بمتغير let fish = 0; ثم نحدث قيمته سطر ورا سطر بإضافة 3 ثم إضافة 10، وفي الآخر نطبع fish.",
        codeExample: "let fish = 0;\nfish = fish + 3;\nfish = fish + 10;\nconsole.log(fish);",
      },
      {
        speaker: "student",
        text: "كده الكود بقى واضح كأنه قصة متسلسلة خطوة بخطوة!",
      },
    ],
    "اكتب كوداً كاملاً: let fish = 0; ثم أضف 3 ثم أضف 10 ثم اطبع fish.",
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
    "تسمية المتغيرات بوضوح وتنظيم الكود",
    [
      {
        speaker: "teacher",
        text: "في المشاريع الكبيرة، اسم المتغير لازم يدل على معناه؛ مثلاً playerName لاسم اللاعب بدل اسم غامض.",
        codeExample: 'let playerName = "Omar";\nconsole.log(playerName);',
      },
    ],
    'أنشئ متغيراً باسم playerName بقيمة "Omar" ثم اطبعه بـ console.log(playerName);.',
    'let playerName = "Omar";\nconsole.log(playerName);',
    (_, comp) =>
      comp.includes('letplayername="Omar";') && comp.includes("console.log(playerName);")
        ? { ok: true, out: "Omar" }
        : { ok: false, hint: 'اكتب let playerName = "Omar"; متبوعاً بـ console.log(playerName);' },
    [
      {
        prompt: '1) اطبع "Welcome" باستخدام console.log.',
        placeholder: 'console.log("Welcome");',
        check: (c) =>
          c.includes("console.log") && c.toLowerCase().includes("welcome") && c.endsWith(";")
            ? { ok: true, out: "Welcome" }
            : { ok: false, hint: 'استخدم console.log("Welcome");' },
      },
      {
        prompt: "2) عرّف متغيراً باسم coins بقيمة 20.",
        placeholder: "let coins = 20;",
        check: (_, comp) =>
          comp === "letcoins=20;"
            ? { ok: true, out: "coins = 20" }
            : { ok: false, hint: "اكتب: let coins = 20;" },
      },
      {
        prompt: "3) زوّد المتغير coins بمقدار 5 ثم اطبعه.",
        placeholder: "let coins = 20;\ncoins = coins + 5;\nconsole.log(coins);",
        check: (_, comp) =>
          comp.includes("letcoins=20;") &&
          (comp.includes("coins=coins+5;") || comp.includes("coins+=5;")) &&
          comp.includes("console.log(coins);")
            ? { ok: true, out: "25" }
            : { ok: false, hint: "عرّف coins = 20 وزوّد 5 واطبع coins." },
      },
      {
        prompt: '4) عرّف متغيراً باسم city بقيمة "Cairo".',
        placeholder: 'let city = "Cairo";',
        check: (_, comp) =>
          comp === 'letcity="Cairo";'
            ? { ok: true, out: "Cairo" }
            : { ok: false, hint: 'اكتب: let city = "Cairo";' },
      },
      {
        prompt: "5) اطبع ناتج ضرب 6 * 4.",
        placeholder: "console.log(6 * 4);",
        check: (_, comp) =>
          comp === "console.log(6*4);"
            ? { ok: true, out: "24" }
            : { ok: false, hint: "اكتب: console.log(6 * 4);" },
      },
    ]
  ),

  // المستوى 2
  ...createStandardLevel(
    2,
    "المستوى 2",
    "الجمع والطرح في التطبيقات",
    [
      {
        speaker: "teacher",
        text: "في أي متجر أو محفظة إلكترونية، بنحتاج نجمع الإضافات ونطرح المصروفات بدقة.",
        codeExample: "let balance = 100;\nbalance = balance - 30;\nconsole.log(balance);",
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
    "الضرب والقسمة وحساب الإجمالي",
    [
      {
        speaker: "teacher",
        text: "لو اشتريت 4 قطع بسعر 15 لكل قطعة، بنحسب الإجمالي بالضرب ونطبعه.",
        codeExample: "let total = 4 * 15;\nconsole.log(total);",
      },
    ],
    "احسب total = 4 * 15 واطبع total.",
    "let total = 4 * 15;\nconsole.log(total);",
    (_, comp) =>
      comp.includes("lettotal=4*15;") && comp.includes("console.log(total);")
        ? { ok: true, out: "60" }
        : { ok: false, hint: "اكتب let total = 4 * 15; ثم console.log(total);" },
    "بناء برنامج حساب رصيد كامل",
    [
      {
        speaker: "teacher",
        text: "اجمع كل اللي اتعلمته في كود واحد يبدأ برصيد 50، يضيف 20، ويطبع النتيجة.",
        codeExample: "let wallet = 50;\nwallet = wallet + 20;\nconsole.log(wallet);",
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
        prompt: "1) اطبع ناتج 12 + 8.",
        placeholder: "console.log(12 + 8);",
        check: (_, comp) =>
          comp === "console.log(12+8);"
            ? { ok: true, out: "20" }
            : { ok: false, hint: "اكتب: console.log(12 + 8);" },
      },
      {
        prompt: "2) عرّف price = 40 ثم اطرح 10 واطبع price.",
        placeholder: "let price = 40;\nprice = price - 10;\nconsole.log(price);",
        check: (_, comp) =>
          comp.includes("letprice=40;") &&
          (comp.includes("price=price-10;") || comp.includes("price-=10;")) &&
          comp.includes("console.log(price);")
            ? { ok: true, out: "30" }
            : { ok: false, hint: "عرّف price = 40 واطرح 10 واطبع price." },
      },
      {
        prompt: "3) اطبع ناتج 20 / 4.",
        placeholder: "console.log(20 / 4);",
        check: (_, comp) =>
          comp === "console.log(20/4);"
            ? { ok: true, out: "5" }
            : { ok: false, hint: "اكتب: console.log(20 / 4);" },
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
        prompt: "5) اطبع ناتج 3 * 7.",
        placeholder: "console.log(3 * 7);",
        check: (_, comp) =>
          comp === "console.log(3*7);"
            ? { ok: true, out: "21" }
            : { ok: false, hint: "اكتب: console.log(3 * 7);" },
      },
    ]
  ),

  // المستوى 3
  ...createStandardLevel(
    3,
    "المستوى 3",
    "الشرط الأول مع if",
    [
      {
        speaker: "teacher",
        text: 'الآن نجعل البرنامج يأخذ قراراً: إذا كانت الدرجة أكبر من أو تساوي 50 نطبع "Pass".',
        codeExample: 'let score = 75;\nif (score >= 50) {\n  console.log("Pass");\n}',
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
    "إضافة البديل مع else",
    [
      {
        speaker: "teacher",
        text: "لو الشرط لم يتحقق، نستخدم else لتنفيذ أمر بديل واضح.",
        codeExample:
          'let temp = 20;\nif (temp > 30) {\n  console.log("Hot");\n} else {\n  console.log("Normal");\n}',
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
    "فحص صلاحية الدخول بشرط",
    [
      {
        speaker: "teacher",
        text: "نستخدم الشروط للتحقق من عمر المستخدم قبل السماح بالدخول.",
        codeExample: 'let age = 18;\nif (age >= 18) {\n  console.log("Allowed");\n}',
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
        prompt: '1) عرّف x = 10 ولو x > 5 اطبع "Big".',
        placeholder: 'let x = 10;\nif (x > 5) {\n  console.log("Big");\n}',
        check: (_, comp) =>
          comp.includes("letx=10;") && comp.includes("if(x>5)") && comp.includes('console.log("Big");')
            ? { ok: true, out: "Big" }
            : { ok: false, hint: 'استخدم let x = 10; و if (x > 5) لطباعة "Big".' },
      },
      {
        prompt: '2) أضف else تطبع "Small" للكود السابق.',
        placeholder:
          'let x = 10;\nif (x > 5) {\n  console.log("Big");\n} else {\n  console.log("Small");\n}',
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

  // المستوى 4
  ...createStandardLevel(
    4,
    "المستوى 4",
    "المساواة والاختلاف (=== و !==)",
    [
      {
        speaker: "teacher",
        text: "نستخدم === للتحقق من التطابق التام بين قيمتين بأمان.",
        codeExample: 'let role = "admin";\nif (role === "admin") {\n  console.log("Access Granted");\n}',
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
    "الربط المنطقي (&&)",
    [
      {
        speaker: "teacher",
        text: "العلامة && تعني (و): لازم الشرطان معاً يتحققوا.",
        codeExample:
          'let hasTicket = true;\nlet hasId = true;\nif (hasTicket && hasId) {\n  console.log("Enter");\n}',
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
    "الربط المنطقي (||)",
    [
      {
        speaker: "teacher",
        text: "العلامة || تعني (أو): يكفي تحقق شرط واحد على الأقل.",
        codeExample: 'let isVip = true;\nif (isVip || false) {\n  console.log("Fast Track");\n}',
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

  // المستوى 5
  ...createStandardLevel(
    5,
    "المستوى 5",
    "إنشاء مصفوفة (Array)",
    [
      {
        speaker: "teacher",
        text: "المصفوفة [] بتخزن أكتر من عنصر في متغير واحد، زي قائمة منتجات أو مهام.",
        codeExample: 'let fruits = ["Apple", "Banana"];\nconsole.log(fruits.length);',
      },
    ],
    'أنشئ مصفوفة باسم items فيها ["Book", "Pen"] ثم اطبع items.length.',
    'let items = ["Book", "Pen"];\nconsole.log(items.length);',
    (_, comp) =>
      comp.includes('letitems=["Book","Pen"];') && comp.includes("console.log(items.length);")
        ? { ok: true, out: "2" }
        : { ok: false, hint: 'اكتب let items = ["Book", "Pen"]; ثم console.log(items.length);' },
    "الوصول لعنصر بالمؤشر (Index)",
    [
      {
        speaker: "teacher",
        text: "العد في المصفوفات يبدأ من الصفر [0]، يعني أول عنصر هو index 0.",
        codeExample: 'let colors = ["Red", "Blue"];\nconsole.log(colors[0]);',
      },
    ],
    'عرّف colors = ["Red", "Blue"] واطبع أول عنصر colors[0].',
    'let colors = ["Red", "Blue"];\nconsole.log(colors[0]);',
    (_, comp) =>
      comp.includes('letcolors=["Red","Blue"];') && comp.includes("console.log(colors[0]);")
        ? { ok: true, out: "Red" }
        : { ok: false, hint: "اطبع العنصر الأول باستخدام colors[0]." },
    "إضافة عنصر للمصفوفة بـ push",
    [
      {
        speaker: "teacher",
        text: "بأمر push() بنضيف عنصر جديد في نهاية المصفوفة.",
        codeExample: 'let list = ["A"];\nlist.push("B");\nconsole.log(list.length);',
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
        prompt: "3) أضف 4 للمصفوفة nums باستخدام push.",
        placeholder: "let nums = [1, 2, 3];\nnums.push(4);\nconsole.log(nums.length);",
        check: (_, comp) =>
          comp.includes("nums.push(4);") && comp.includes("console.log(nums.length);")
            ? { ok: true, out: "4" }
            : { ok: false, hint: "استخدم nums.push(4);." },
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

  // المستوى 6
  ...createStandardLevel(
    6,
    "المستوى 6",
    "فكرة التكرار وحلقة for",
    [
      {
        speaker: "teacher",
        text: "بدل ما نكرر الكود يدوياً، حلقة for بتنفذ الأمر تلقائياً حسب العدد اللي بنحدده.",
        codeExample: "for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}",
      },
    ],
    "اكتب حلقة for تطبع i من 1 إلى 3.",
    "for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}",
    (_, comp) =>
      comp.includes("for(") && comp.includes("console.log(i);")
        ? { ok: true, out: "1, 2, 3" }
        : { ok: false, hint: "اكتب حلقة for تطبع i بداخلها." },
    "تجميع القيم داخل حلقة",
    [
      {
        speaker: "teacher",
        text: "نقدر نجمع أرقام جوه متغير sum أثناء دوران الحلقة.",
        codeExample:
          "let sum = 0;\nfor (let i = 1; i <= 3; i++) {\n  sum = sum + i;\n}\nconsole.log(sum);",
      },
    ],
    "عرّف sum = 0 واجمع i من 1 إلى 3 ثم اطبع sum.",
    "let sum = 0;\nfor (let i = 1; i <= 3; i++) {\n  sum = sum + i;\n}\nconsole.log(sum);",
    (_, comp) =>
      comp.includes("letsum=0;") && comp.includes("for(") && comp.includes("console.log(sum);")
        ? { ok: true, out: "6" }
        : { ok: false, hint: "عرّف sum = 0 واستخدم for ثم اطبع sum." },
    "المرور على عناصر مصفوفة",
    [
      {
        speaker: "teacher",
        text: "الدمج بين المصفوفات وحلقات التكرار بيخلينا نتعامل مع مئات العناصر بسهولة.",
        codeExample:
          'let tasks = ["Code", "Test"];\nfor (let i = 0; i < tasks.length; i++) {\n  console.log(tasks[i]);\n}',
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
        prompt: "2) عرّف total = 0 واطبع total بعد حلقة بسيطة.",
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

  // المستوى 7
  ...createStandardLevel(
    7,
    "المستوى 7",
    "تعريف دالة واستدعاؤها (Function)",
    [
      {
        speaker: "teacher",
        text: "الدالة عبارة عن كتلة كود جاهزة بننادي عليها وقت ما نحتاجها بدل ما نكررها.",
        codeExample: 'function sayHi() {\n  console.log("Hi!");\n}\nsayHi();',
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
        speaker: "teacher",
        text: "نقدر نبعت قيمة للدالة جوه الأقواس عشان تتعامل معاها.",
        codeExample: "function doubleNum(n) {\n  console.log(n * 2);\n}\ndoubleNum(6);",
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
    "إرجاع قيمة من الدالة (return)",
    [
      {
        speaker: "teacher",
        text: "كلمة return بتخلي الدالة ترجع نتيجة نقدر نطبعها أو نخزنها.",
        codeExample: "function add(a, b) {\n  return a + b;\n}\nconsole.log(add(3, 4));",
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
        prompt: "2) عرّف دالة square(x) ترجع x * x.",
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
        prompt: "4) عرّف دالة sumTwo(a, b) ترجع a + b.",
        placeholder: "function sumTwo(a, b) {\n  return a + b;\n}\nconsole.log(sumTwo(2, 8));",
        check: (_, comp) =>
          comp.includes("functionsumTwo(a,b)") && comp.includes("returna+b;")
            ? { ok: true, out: "10" }
            : { ok: false, hint: "عرّف sumTwo(a, b) مع return a + b." },
      },
      {
        prompt: '5) اطبع "Done" من دالة finish().',
        placeholder: 'function finish() {\n  console.log("Done");\n}\nfinish();',
        check: (_, comp) =>
          comp.includes("functionfinish()") && comp.includes("finish();")
            ? { ok: true, out: "Done" }
            : { ok: false, hint: "عرّف finish() واستدعها." },
      },
    ]
  ),

  // المستوى 8
  ...createStandardLevel(
    8,
    "المستوى 8",
    "إنشاء كائن (Object)",
    [
      {
        speaker: "teacher",
        text: "الكائن {} بيجمع خصائص حاجة واحدة مع بعض؛ مثلاً بيانات طالب أو منتج.",
        codeExample: 'const student = { name: "Sara", level: 8 };\nconsole.log(student.name);',
      },
    ],
    'عرّف كائناً باسم user به name: "Nour" واطبع user.name.',
    'const user = { name: "Nour" };\nconsole.log(user.name);',
    (_, comp) =>
      comp.includes('user={name:"Nour"}') && comp.includes("console.log(user.name);")
        ? { ok: true, out: "Nour" }
        : { ok: false, hint: 'اكتب const user = { name: "Nour" }; واطبع user.name.' },
    "تحديث خاصية داخل كائن",
    [
      {
        speaker: "teacher",
        text: "نقدر نعدّل قيمة أي خاصية داخل الكائن بسهولة.",
        codeExample: "const item = { price: 100 };\nitem.price = 120;\nconsole.log(item.price);",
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
    "إضافة خاصية جديدة للكائن",
    [
      {
        speaker: "teacher",
        text: "نقدر نضيف خاصية جديدة لأي كائن في أي وقت.",
        codeExample: 'const app = { name: "CODIO" };\napp.version = "1.0";\nconsole.log(app.version);',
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

  // المستوى 9
  ...createStandardLevel(
    9,
    "المستوى 9",
    "بناء العناوين والفقرات في الويب",
    [
      {
        speaker: "teacher",
        text: "الآن نبدأ نربط البرمجة ببناء صفحات الويب؛ العناوين الكبيرة تكتب داخل <h1> والفقرات داخل <p>.",
        codeExample: 'console.log("<h1>متجر البرمجة</h1>");',
      },
    ],
    'اطبع كود عنوان الصفحة: "<h1>My Store</h1>".',
    'console.log("<h1>My Store</h1>");',
    (c) =>
      c.includes("<h1>") && c.includes("</h1>") && c.endsWith(";")
        ? { ok: true, out: "<h1>My Store</h1>" }
        : { ok: false, hint: 'اكتب console.log("<h1>My Store</h1>");' },
    "بناء الأزرار والروابط التفاعلية",
    [
      {
        speaker: "teacher",
        text: "الأزرار والنماذج هي اللي بتخلي المستخدم يتفاعل مع الموقع أو المنصة.",
        codeExample: 'console.log("<button>ابدأ الآن</button>");',
      },
    ],
    'اطبع كود زر: "<button>Buy Now</button>".',
    'console.log("<button>Buy Now</button>");',
    (c) =>
      c.includes("<button>") && c.includes("</button>") && c.endsWith(";")
        ? { ok: true, out: "<button>Buy Now</button>" }
        : { ok: false, hint: 'اكتب console.log("<button>Buy Now</button>");' },
    "تجميع بطاقة منتج أو قسم موقع",
    [
      {
        speaker: "teacher",
        text: "تقدر تجمع المتغير مع عنصر الويب عشان تبني أجزاء صفحة ديناميكية.",
        codeExample: 'let title = "Course";\nconsole.log("<h2>" + title + "</h2>");',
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

  // المستوى 10
  ...createStandardLevel(
    10,
    "المستوى 10",
    "منطق السلة وحساب الإجمالي",
    [
      {
        speaker: "teacher",
        text: "في أي موقع أو منصة، بنحتاج نجمع أسعار العناصر ونطبق شرط لو الإجمالي تجاوز حداً معيناً.",
        codeExample:
          'let cart = [100, 200];\nlet total = cart[0] + cart[1];\nconsole.log(total);',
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
    "التحقق من حالة الطلب أو المستخدم",
    [
      {
        speaker: "teacher",
        text: "نربط الشروط بالبيانات عشان نعرض رسالة واضحة للمستخدم.",
        codeExample:
          'let paid = true;\nif (paid) {\n  console.log("Order Confirmed");\n}',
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
    "توليد مخرجات نظام متكامل",
    [
      {
        speaker: "teacher",
        text: "نجمع دالة مع شرط لإنشاء نظام تقييم أو خصم جاهز للاستخدام.",
        codeExample:
          'function checkScore(s) {\n  if (s >= 60) return "Passed";\n  return "Retry";\n}\nconsole.log(checkScore(80));',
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
        prompt: "3) عرّف دالة calc(x) ترجع x * 3.",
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

  // المستوى 11: مشروع التخرج الكامل لكل طالب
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
            text: "وصلت للمستوى الأخير: مشروع التخرج! هنا أنت القائد؛ اكتب كوداً كاملاً لمشروع أو صفحة أو نظام من اختيارك يجمع المتغيرات والشروط والدوال أو عناصر الويب، وشغّله لتثبت قدرتك على البناء الكامل.",
            codeExample:
              'const siteName = "CODIO Project";\nlet visitors = 120;\nfunction summary() {\n  return siteName + " - Visitors: " + visitors;\n}\nconsole.log(summary());',
          },
          {
            speaker: "student",
            text: "جاهز! هكتب كود متكامل يخص مشروعي وأختبر نتيجته وأحفظه في حسابي.",
          },
        ],
        taskPrompt:
          "اكتب كود مشروعك الكامل (من سطرين على الأقل مع console.log) سواء على الموبايل أو اللابتوب، ثم شغّله واحفظه.",
        starterCode:
          'const projectTitle = "Smart Store";\nlet itemsCount = 3;\nconsole.log(projectTitle + " | Items: " + itemsCount);',
        placeholder: "اكتب كود مشروعك الكامل هنا...",
        validate: (raw) => {
          const code = normalizeCode(raw);
          const lines = code
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean);
          if (lines.length < 2 || !code.includes("console.log")) {
            return {
              isValid: false,
              errorHint:
                "اكتب مشروعاً متكاملاً من سطرين على الأقل يتضمن تعريف بيانات وطباعة النتيجة عبر console.log().",
            };
          }
          return {
            isValid: true,
            output: "تم تشغيل مشروع التخرج وحفظه في ملفك الشخصي بنجاح!",
          };
        },
      },
    ],
  },
];

export default function CodioPlatform() {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [authMode, setAuthMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [loginPassword, setLoginPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regAge, setRegAge] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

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
    setAuthLoading(true);
    const { data, error } = await getSupabase()!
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
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    if (!regName.trim() || !regAge.trim() || !regPassword.trim()) {
      setAuthError("يرجى إدخال الاسم والعمر وكلمة المرور.");
      return;
    }
    setAuthLoading(true);

    const { data: existing } = await getSupabase()!
      .from("qureo_students")
      .select("id")
      .eq("password", regPassword.trim());

    if (existing && existing.length > 0) {
      setAuthLoading(false);
      setAuthError("كلمة المرور مستخدمة بالفعل، اختر كلمة مرور أخرى.");
      return;
    }

    const { data, error } = await getSupabase()!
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

    await getSupabase()!
      .from("qureo_students")
      .update({
        completed_lessons: updatedCompleted,
        current_level: updatedLevel,
        level_grades: updatedGrades,
        capstone_project: capstoneVal,
      })
      .eq("id", student.id);
  };

  const currentLesson =
    ALL_LESSONS.find((l) => l.id === currentLessonId) || ALL_LESSONS[0];
  const currentStep = currentLesson.steps[stepIndex];
  const isDialogueFinished = visibleDialogueCount >= currentStep.dialogue.length;

  const startLesson = (lessonId: string) => {
    const lesson = ALL_LESSONS.find((l) => l.id === lessonId);
    if (!lesson) return;
    const initialCode =
      lesson.isCapstone && student?.capstone_project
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
          output: result.output,
        });
      } else {
        setFeedback({
          type: "ERROR",
          message: `إجابة غير صحيحة. ${result.errorHint || ""}`,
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
        output: result.output,
      });
    } else {
      setFeedback({
        type: "ERROR",
        message: result.errorHint || "راجع الكود وحاول مرة أخرى.",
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

  if (!student) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-sky-50/70 text-slate-800 flex flex-col justify-between p-4"
      >
        <div className="flex-1 flex items-center justify-center">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm max-w-md w-full p-6 sm:p-8">
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="bg-indigo-600 text-white font-extrabold px-4 py-1.5 rounded-xl text-xl shadow-sm">
                CODIO
              </div>
              <span className="font-bold text-slate-700">أكاديمية البرمجة</span>
            </div>

            <p className="text-center text-xs font-mono text-indigo-700 bg-indigo-50 border border-indigo-100 py-1.5 px-3 rounded-full mb-5">
              &lt;CodeLab /&gt; • 11 Levels • Mobile &amp; Desktop Ready
            </p>

            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("LOGIN");
                  setAuthError("");
                }}
                className={`py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                  authMode === "LOGIN"
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                دخول بكلمة المرور
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("REGISTER");
                  setAuthError("");
                }}
                className={`py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                  authMode === "REGISTER"
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                طالب جديد
              </button>
            </div>

            {authError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold p-3 rounded-xl mb-4">
                {authError}
              </div>
            )}

            {authMode === "LOGIN" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    كلمة المرور الخاصة بالطالب
                  </label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="اكتب كلمة المرور لفتح مستوياتك..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition cursor-pointer"
                >
                  {authLoading ? "جاري التحقق..." : "دخول للمنصة"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    اسم الطالب
                  </label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="اكتب اسمك الكامل"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    العمر
                  </label>
                  <input
                    type="number"
                    value={regAge}
                    onChange={(e) => setRegAge(e.target.value)}
                    placeholder="مثال: 18"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    كلمة مرور خاصة بك
                  </label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="اختر كلمة مرور خاصة بك"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition cursor-pointer"
                >
                  {authLoading ? "جاري إنشاء الحساب..." : "إنشاء حساب والبدء"}
                </button>
              </form>
            )}
          </div>
        </div>

        <footer className="max-w-4xl w-full mx-auto mt-6 bg-white/90 border border-slate-200 rounded-2xl px-5 py-3.5 text-center text-xs text-slate-600">
          <span className="font-extrabold text-indigo-700">عن منصة CODIO:</span>{" "}
          منصة تعليمية تفاعلية تهدف إلى تبسيط البرمجة بأسلوب قصصي وتدريجي يناسب الجميع على الموبايل واللابتوب، وصولاً إلى بناء كود ومشروع كامل باعتماد الطالب على نفسه.
        </footer>
      </div>
    );
  }

  const currentLevelLessons = ALL_LESSONS.filter((l) => l.levelId === selectedLevel);
  const lineCount = Math.max(1, userCode.split("\n").length);

  return (
    <div dir="rtl" className="min-h-screen bg-sky-50/70 text-slate-800 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 text-white font-extrabold px-3.5 py-1.5 rounded-xl text-lg tracking-wide shadow-sm">
            CODIO
          </div>
          <div>
            <div className="text-sm font-extrabold text-slate-800">
              {student.student_name}
            </div>
            <div className="text-xs text-slate-500">
              العمر: {student.age} • المستوى الحالي: Level {student.current_level} / 11
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-block bg-slate-900 text-emerald-400 font-mono text-xs px-3 py-1 rounded-full">
            &gt;_ Dev Mode
          </span>
          <div className="bg-amber-50 border border-amber-200 px-3 py-1 rounded-full text-xs font-bold text-amber-700">
            الدروس المكتملة: {student.completed_lessons.length}
          </div>
          {view === "LESSON" && (
            <button
              onClick={() => setView("MAP")}
              className="text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3.5 py-1.5 rounded-xl transition cursor-pointer"
            >
              خريطة الـ 11 مستوى
            </button>
          )}
          <button
            onClick={() => setStudent(null)}
            className="text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-xl transition cursor-pointer"
          >
            خروج
          </button>
        </div>
      </header>

      {view === "MAP" && (
        <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-8">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 mb-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-800">
                  مسار المستويات الكامل (11 مستوى)
                </h2>
                <p className="text-xs text-slate-500">
                  متاح بالكامل على الموبايل واللابتوب • النجاح في الاختبار الخماسي من 3/5 (جيد) فأعلى، و2/5 فأقل يُعد راسباً.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {LEVELS_INFO.map((lvl) => {
                const isUnlocked = lvl.id <= student.current_level;
                const grade = student.level_grades[lvl.id.toString()];
                const isFailed = grade === "راسب";

                return (
                  <button
                    key={lvl.id}
                    onClick={() => isUnlocked && setSelectedLevel(lvl.id)}
                    disabled={!isUnlocked}
                    className={`p-3 rounded-2xl border-2 text-right transition cursor-pointer ${
                      selectedLevel === lvl.id
                        ? "bg-indigo-50/60 border-indigo-600 shadow-sm"
                        : isFailed
                        ? "bg-rose-50/60 border-rose-300"
                        : isUnlocked
                        ? "bg-white border-emerald-300 hover:border-indigo-400"
                        : "bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-extrabold text-indigo-700 font-mono">
                        L{lvl.id}
                      </span>
                      <span className="text-sm font-bold">
                        {isUnlocked ? "✅" : "🔒"}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-700 line-clamp-1">
                      {lvl.tag}
                    </div>
                    {grade && (
                      <div
                        className={`mt-1.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded inline-block ${
                          isFailed
                            ? "bg-rose-100 text-rose-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {grade}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <span className="bg-indigo-100 text-indigo-700 font-extrabold text-xs px-3 py-1 rounded-full font-mono">
                  Level {selectedLevel}
                </span>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-800 mt-2">
                  {LEVELS_INFO.find((l) => l.id === selectedLevel)?.title}
                </h1>
              </div>

              {student.level_grades[selectedLevel.toString()] && (
                <div className="bg-amber-50 border border-amber-300 px-4 py-2 rounded-2xl text-xs font-extrabold text-amber-800">
                  تقدير المستوى: {student.level_grades[selectedLevel.toString()]}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              {currentLevelLessons.map((lesson, index) => {
                const isCompleted = student.completed_lessons.includes(lesson.id);
                const isUnlocked =
                  index === 0 ||
                  student.completed_lessons.includes(currentLevelLessons[index - 1].id) ||
                  isCompleted;

                return (
                  <div
                    key={lesson.id}
                    className={`p-5 rounded-2xl border-2 transition-all flex flex-col justify-between ${
                      lesson.isCapstone
                        ? "bg-indigo-50/40 border-indigo-300 sm:col-span-2"
                        : lesson.isExam
                        ? "bg-amber-50/60 border-amber-300"
                        : isCompleted
                        ? "bg-emerald-50/50 border-emerald-300"
                        : isUnlocked
                        ? "bg-white border-indigo-200 hover:border-indigo-400 shadow-sm"
                        : "bg-slate-100 border-slate-200 opacity-60"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                            lesson.isCapstone
                              ? "bg-indigo-600 text-white"
                              : lesson.isExam
                              ? "bg-amber-200 text-amber-900"
                              : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          {lesson.number}
                        </span>
                        <span className="text-base">
                          {isCompleted ? "✅" : isUnlocked ? "🔓" : "🔒"}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-slate-800 mb-4">
                        {lesson.title}
                      </h2>
                    </div>

                    <button
                      onClick={() => startLesson(lesson.id)}
                      disabled={!isUnlocked}
                      className={`w-full py-2.5 px-4 rounded-xl font-bold text-sm transition cursor-pointer ${
                        !isUnlocked
                          ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                          : isCompleted
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-indigo-600 hover:bg-indigo-700 text-white"
                      }`}
                    >
                      {!isUnlocked
                        ? "أكمل الجزء السابق أولاً"
                        : lesson.isCapstone
                        ? "افتح مشروع التخرج"
                        : lesson.isExam
                        ? "ابدأ الاختبار (5 أسئلة)"
                        : isCompleted
                        ? "مراجعة الدرس"
                        : "ابدأ الدرس"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {view === "LESSON" && (
        <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="border-b border-slate-100 pb-3 mb-4">
                <span className="text-xs font-bold text-indigo-600 font-mono">
                  Level {currentLesson.levelId} • {currentLesson.number} • Step {stepIndex + 1}/
                  {currentLesson.steps.length}
                </span>
                <h1 className="text-base sm:text-lg font-extrabold text-slate-800">
                  {currentLesson.title}
                </h1>
              </div>

              <div className="space-y-4 max-h-[380px] overflow-y-auto pl-1">
                {currentStep.dialogue.slice(0, visibleDialogueCount).map((turn, idx) =>
                  turn.speaker === "teacher" ? (
                    <div key={idx} className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-sm font-extrabold shrink-0 shadow-sm">
                        α
                      </div>
                      <div className="bg-indigo-50 border border-indigo-100 rounded-2xl rounded-tr-none p-3.5 flex-1">
                        <div className="text-xs font-extrabold text-indigo-700 mb-1">
                          الأستاذ ألفا
                        </div>
                        <p className="text-sm leading-relaxed text-slate-700">
                          {turn.text}
                        </p>
                        {turn.codeExample && (
                          <pre
                            dir="ltr"
                            className="mt-2.5 bg-slate-900 text-sky-300 font-mono text-xs p-3 rounded-xl overflow-x-auto"
                          >
                            {turn.codeExample}
                          </pre>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div key={idx} className="flex items-start justify-end gap-3">
                      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl rounded-tl-none p-3.5 max-w-[85%]">
                        <div className="text-xs font-extrabold text-emerald-700 mb-1">
                          {student.student_name}
                        </div>
                        <p className="text-sm text-slate-700">{turn.text}</p>
                      </div>
                      <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                        {student.student_name.slice(0, 2)}
                      </div>
                    </div>
                  )
                )}
              </div>

              {!isDialogueFinished ? (
                <div className="mt-4 flex justify-end">
                  <button
                    onClick={() => setVisibleDialogueCount((c) => c + 1)}
                    className="bg-sky-500 hover:bg-sky-600 text-white font-bold text-sm py-2 px-5 rounded-2xl shadow-sm transition cursor-pointer"
                  >
                    متابعة الحوار
                  </button>
                </div>
              ) : (
                <div className="mt-4 bg-amber-50 border border-amber-200 rounded-2xl p-4">
                  <div className="text-xs font-extrabold text-amber-800 mb-1">
                    المطلوب تنفيذه الآن:
                  </div>
                  <p className="text-sm font-bold text-slate-800">
                    {currentStep.taskPrompt}
                  </p>
                </div>
              )}
            </div>

            {feedback.type !== "IDLE" && (
              <div
                className={`mt-4 p-4 rounded-2xl border-2 ${
                  feedback.type === "SUCCESS"
                    ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                    : "bg-rose-50 border-rose-400 text-rose-900"
                }`}
              >
                <div className="font-extrabold text-sm mb-1">
                  {feedback.type === "SUCCESS" ? "تم التحقق بنجاح" : "ملاحظة الكود:"}
                </div>
                <p className="text-sm whitespace-pre-line">{feedback.message}</p>

                {(feedback.type === "SUCCESS" || currentLesson.isExam) && (
                  <button
                    onClick={handleNextStep}
                    className="mt-3 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl transition cursor-pointer"
                  >
                    {stepIndex + 1 < currentLesson.steps.length
                      ? "السؤال التالي"
                      : currentLesson.isExam
                      ? "عرض نتيجة وتقدير الاختبار"
                      : currentLesson.isCapstone
                      ? "حفظ مشروع التخرج والعودة"
                      : "إنهاء الدرس وحفظ التقدم"}
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="lg:col-span-6 flex flex-col gap-4">
            <div className="bg-slate-900 rounded-3xl p-5 shadow-md flex-1 flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-rose-500"></span>
                  <span className="w-3 h-3 rounded-full bg-amber-400"></span>
                  <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                  <span className="text-xs font-mono text-slate-300 mr-2">
                    {currentLesson.isCapstone ? "capstone-project.js" : "code-lab.js"}
                  </span>
                </div>
                <span className="text-xs font-mono text-emerald-400">
                  Lines: {lineCount} • JS
                </span>
              </div>

              <div
                dir="ltr"
                className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-2.5 border-b border-slate-800"
              >
                {MOBILE_SNIPPETS.map((snip) => (
                  <button
                    key={snip}
                    type="button"
                    onClick={() => insertSnippet(snip)}
                    disabled={!isDialogueFinished}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-sky-300 font-mono text-xs shrink-0 transition cursor-pointer"
                  >
                    {snip}
                  </button>
                ))}
              </div>

              <textarea
                dir="ltr"
                value={userCode}
                onChange={(e) => {
                  setUserCode(e.target.value);
                  if (feedback.type === "ERROR" && !currentLesson.isExam) {
                    setFeedback({ type: "IDLE", message: "" });
                  }
                }}
                disabled={
                  !isDialogueFinished ||
                  feedback.type === "SUCCESS" ||
                  (currentLesson.isExam && feedback.type !== "IDLE")
                }
                placeholder={
                  isDialogueFinished
                    ? currentStep.placeholder
                    : "أكمل الحوار أولاً لفتح محرر الأكواد..."
                }
                className="w-full flex-1 min-h-[200px] bg-slate-950 text-emerald-400 font-mono text-sm sm:text-base p-4 rounded-2xl border border-slate-800 focus:outline-none focus:border-indigo-500 resize-none disabled:opacity-50"
              />

              <button
                onClick={handleRunCode}
                disabled={
                  !isDialogueFinished ||
                  feedback.type === "SUCCESS" ||
                  (currentLesson.isExam && feedback.type !== "IDLE")
                }
                className="mt-4 w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-3.5 px-5 rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="font-mono text-xs">&gt;_</span>
                <span>تشغيل وفحص الكود</span>
              </button>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-2">
                <span>مخرجات التنفيذ (Console Output):</span>
                <span className="font-mono text-[11px] text-slate-400">stdout</span>
              </div>
              <div
                dir="ltr"
                className="bg-slate-900 rounded-xl p-3.5 font-mono text-sm min-h-[56px] flex items-center text-emerald-400"
              >
                {feedback.output ? (
                  <span className="font-bold">&gt; {feedback.output}</span>
                ) : (
                  <span className="text-slate-400 text-xs font-mono">
                    // Ready to run code...
                  </span>
                )}
              </div>
            </div>
          </section>
        </main>
      )}

      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-8 pb-6">
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 text-center text-xs text-slate-600 shadow-xs">
          <span className="font-extrabold text-indigo-700">رؤية منصة CODIO:</span>{" "}
          تهدف المنصة إلى تمكين كل متعلم من فهم أساسيات البرمجة والتدرج خطوة بخطوة على الموبايل أو اللابتوب حتى يصبح قادراً على كتابة كود وبناء مشروع كامل بنفسه.
        </div>
      </footer>

      {examResultModal && examResultModal.show && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 text-center border border-slate-200 shadow-xl">
            <h2 className="text-xl font-extrabold text-slate-800 mb-2">
              نتيجة اختبار المستوى {currentLesson.levelId}
            </h2>
            <p className="text-sm text-slate-600 mb-4">
              الدرجة: {examResultModal.score} من {examResultModal.total}
            </p>

            <div
              className={`py-3 px-4 rounded-2xl font-extrabold text-lg mb-4 ${
                examResultModal.passed
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              التقدير: {examResultModal.grade}
            </div>

            <p className="text-sm text-slate-600 mb-6">
              {examResultModal.passed
                ? "مبروك اجتياز المستوى بتقدير مستحق، وتم فتح المستوى التالي."
                : "تقديرك أقل من جيد (راسب). يجب إعادة المستوى والمحاولة مرة أخرى للانتقال للمستوى التالي."}
            </p>

            <button
              onClick={() => {
                setExamResultModal(null);
                setView("MAP");
              }}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition cursor-pointer"
            >
              العودة لخريطة المستويات
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
