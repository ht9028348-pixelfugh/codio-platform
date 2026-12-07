"use client";

import React, { useEffect, useMemo, useState } from "react";

type DialogueTurn = {
  speaker: "mentor" | "student";
  text: string;
};

type LessonSpec = {
  id: string;
  title: string;
  taskInstruction: string;
  requiredSnippet: string;
  samplePrinted: string;
  dialogue: DialogueTurn[];
};

type QuizQuestionSpec = {
  prompt: string;
  requiredSnippet: string;
  samplePrinted: string;
};

type LevelSpec = {
  levelNumber: number;
  shortTag: string;
  category: string;
  title: string;
  lessons: [LessonSpec, LessonSpec, LessonSpec];
  quiz: QuizQuestionSpec[];
};

type GradProjectSpec = {
  title: string;
  summary: string;
  starterPrompt: string;
  requiredSnippet: string;
  samplePrinted: string;
  dialogue: DialogueTurn[];
};

type StudentProfile = {
  name: string;
  age: string;
  code: string;
  completedLessons: string[];
  levelScores: Record<number, number>;
  gradCode: string;
  gradSubmitted: boolean;
};

type StoreData = {
  activeCode: string | null;
  students: Record<string, StudentProfile>;
};

type DbStudentRow = {
  code: string;
  name: string;
  age: string | null;
  completed_lessons: string[] | null;
  level_scores: Record<string, number> | null;
  grad_code: string | null;
  grad_submitted: boolean | null;
};

const STORAGE_KEY = "codio_classic_12_levels_v1";
const PASS_MARK = 6;

const INITIAL_STORE: StoreData = {
  activeCode: null,
  students: {},
};

const QUICK_INSERT_TOKENS = [
  "+",
  "(",
  ")",
  "{",
  "}",
  ";()",
  "console.log",
  "let",
  "=",
  '"',
  ";",
];

function cleanCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function mapRowToProfile(row: DbStudentRow): StudentProfile {
  const scores: Record<number, number> = {};
  if (row.level_scores && typeof row.level_scores === "object") {
    for (const [k, v] of Object.entries(row.level_scores)) {
      const numKey = Number(k);
      if (!Number.isNaN(numKey) && typeof v === "number") {
        scores[numKey] = v;
      }
    }
  }
  return {
    code: cleanCode(row.code),
    name: row.name,
    age: row.age ?? "",
    completedLessons: Array.isArray(row.completed_lessons) ? row.completed_lessons : [],
    levelScores: scores,
    gradCode: row.grad_code ?? "",
    gradSubmitted: Boolean(row.grad_submitted),
  };
}

async function dbFetchStudentByCode(code: string): Promise<StudentProfile | null> {
  const norm = cleanCode(code);
  const res = await fetch(`/api/students?code=${encodeURIComponent(norm)}`, {
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "تعذر قراءة البيانات من جدول codio_students");
  }
  if (!data?.student) return null;
  return mapRowToProfile(data.student as DbStudentRow);
}

async function dbInsertStudent(profile: StudentProfile): Promise<StudentProfile> {
  const payload = {
    code: cleanCode(profile.code),
    name: profile.name,
    age: profile.age,
    completed_lessons: profile.completedLessons,
    level_scores: profile.levelScores,
    grad_code: profile.gradCode,
    grad_submitted: profile.gradSubmitted,
    updated_at: new Date().toISOString(),
  };
  const res = await fetch("/api/students", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "تعذر إضافة الطالب في جدول codio_students");
  }
  return data?.student ? mapRowToProfile(data.student as DbStudentRow) : profile;
}

async function dbUpdateStudent(profile: StudentProfile): Promise<void> {
  const payload = {
    code: cleanCode(profile.code),
    name: profile.name,
    age: profile.age,
    completed_lessons: profile.completedLessons,
    level_scores: profile.levelScores,
    grad_code: profile.gradCode,
    grad_submitted: profile.gradSubmitted,
    updated_at: new Date().toISOString(),
  };
  await fetch("/api/students", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

function computeResumeLevel(profile: StudentProfile): number {
  for (const lvl of LEVELS) {
    if ((profile.levelScores[lvl.levelNumber] ?? 0) < PASS_MARK) {
      return lvl.levelNumber;
    }
  }
  return 12;
}

function RobotAccent({ size = "sm" }: { size?: "sm" | "md" }) {
  const dim = size === "md" ? "h-10 w-10" : "h-7 w-7";
  return (
    <svg viewBox="0 0 64 64" className={`${dim} shrink-0`} aria-hidden="true">
      <line x1="32" y1="6" x2="32" y2="15" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="5" r="3.5" fill="#10b981" />
      <rect x="14" y="15" width="36" height="32" rx="10" fill="#eef2ff" stroke="#4f46e5" strokeWidth="2.5" />
      <rect x="20" y="24" width="9" height="8" rx="2.5" fill="#1e293b" />
      <rect x="35" y="24" width="9" height="8" rx="2.5" fill="#1e293b" />
      <circle cx="24.5" cy="28" r="1.5" fill="#38bdf8" />
      <circle cx="39.5" cy="28" r="1.5" fill="#38bdf8" />
      <path d="M23 39 Q32 44 41 39" fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="22" y="49" width="20" height="5" rx="2.5" fill="#cbd5e1" />
    </svg>
  );
}

const LEVELS: LevelSpec[] = [
  {
    levelNumber: 1,
    shortTag: "الأساسيات",
    category: "البداية والطباعة والمتغيرات",
    title: "المستوى 1: الطباعة والمتغيرات وأنواع البيانات",
    lessons: [
      {
        id: "l1-1",
        title: "الطباعة بـ console.log وتجهيز أول رسالة",
        taskInstruction: 'اكتب console.log("Hello CODIO"); بعلامتي التنصيص داخل القوسين ثم شغّل الكود.',
        requiredSnippet: "console.log",
        samplePrinted: "Hello CODIO",
        dialogue: [
          {
            speaker: "mentor",
            text: "أهلاً بك في CODIO! أنا الأستاذ ألفا، والنهاردة هنتعلم إزاي نطبع رسالة نصية على الشاشة في JavaScript باستخدام console.log.",
          },
          {
            speaker: "student",
            text: "يا سلام! متحمس جداً أبدأ أول درس، إزاي أكتب الرسالة صح عشان تتطبع من غير مشاكل؟",
          },
          {
            speaker: "mentor",
            text: 'بنكتب console.log ثم قوسين ( )، وجوا القوسين بنحط النص بين علامتي تنصيص مثل "Hello CODIO". لازم علامات التنصيص عشان JavaScript تعرف إن ده نص (String) مش اسم متغير أو أمر برمجي.',
          },
          {
            speaker: "student",
            text: "فهمت السبب! علامات التنصيص بتحدد إن اللي جوه نص هيتطبع زي ما هو، هكمل الحوار وأكتبه في المحرر.",
          },
        ],
      },
      {
        id: "l1-2",
        title: "تخزين القيم بـ let و const وطباعتها",
        taskInstruction: 'عرّف let playerName = "Hala"; (النص بين علامتي تنصيص) ثم اطبعها بـ console.log(playerName);.',
        requiredSnippet: "let",
        samplePrinted: "Hala",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نخزن قيمة جوه متغير باستخدام let وconst ونطبعها وقت ما نحتاج.",
          },
          {
            speaker: "student",
            text: "حلو جداً! وإمتى أستخدم let وإمتى أستخدم علامات التنصيص مع القيمة؟",
          },
          {
            speaker: "mentor",
            text: 'نستخدم let للقيمة اللي ممكن تتغير، ولو القيمة نصية زي اسم بنحطها بين علامتي تنصيص "..."، أما لو متغير بنطبع اسمه بدون علامات تنصيص داخل console.log(اسم_المتغير).',
          },
          {
            speaker: "student",
            text: "وضحت تماماً! النص جوه المتغير بعلامتي تنصيص، ولما أطبع المتغير بكتب اسمه من غير تنصيص.",
          },
        ],
      },
      {
        id: "l1-3",
        title: "أنواع البيانات وتحويل النصوص إلى أرقام",
        taskInstruction: 'اكتب Number("25") بعلامتي التنصيص حول "25" داخل Number واطبع الناتج بـ console.log.',
        requiredSnippet: "Number",
        samplePrinted: "25",
        dialogue: [
          {
            speaker: "mentor",
            text: 'النهاردة هنشوف الفرق بين النص والرقم، وإزاي نحول نص رقمي مكتوب بين علامتي تنصيص زي "25" إلى رقم حقيقي باستخدام Number().',
          },
          {
            speaker: "student",
            text: 'إزاي أفرق بين "25" كنص و 25 كرقم في الكود؟',
          },
          {
            speaker: "mentor",
            text: 'أي قيمة محاطة بعلامتي تنصيص "..." بتبدأ كنص، ولما نمررها جوه Number("25") بتتحول لرقم نقدر نطبع ناتجه بـ console.log.',
          },
          {
            speaker: "student",
            text: "ممتاز، هكمل الحوار وأجرب تحويل النص إلى رقم بنفسي.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: 'اطبع "Start Level 1" بعلامتي التنصيص داخل console.log.', requiredSnippet: "console.log", samplePrinted: "Start Level 1" },
      { prompt: 'عرّف متغيراً باسم player بـ let بقيمة نصية بين علامتي تنصيص واطبعه.', requiredSnippet: "let", samplePrinted: "Hala" },
      { prompt: "عرّف ثابتاً باسم maxLevel بـ const واطبع قيمته.", requiredSnippet: "const", samplePrinted: "12" },
      { prompt: 'حوّل النص "50" (بين علامتي تنصيص) باستخدام Number واطبع الناتج.', requiredSnippet: "Number", samplePrinted: "50" },
      { prompt: 'اطبع "Level 1 Done" بعلامتي التنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Level 1 Done" },
    ],
  },
  {
    levelNumber: 2,
    shortTag: "الحساب والمنطق",
    category: "الحساب والمنطق",
    title: "المستوى 2: العمليات الحسابية وتحديث القيم",
    lessons: [
      {
        id: "l2-1",
        title: "الجمع والطرح في محفظة اللاعب",
        taskInstruction: "عرّف let balance = 100; (أرقام بدون علامات تنصيص) ثم اطرح 30 ثم اطبع balance.",
        requiredSnippet: "balance",
        samplePrinted: "70",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم نعمل عمليات جمع وطرح على متغير رقمي في محفظة لاعب ونحدث قيمته خطوة بخطوة.",
          },
          {
            speaker: "student",
            text: "فكرة جميلة! هل الأرقام في العمليات الحسابية بتتكتب من غير علامات تنصيص؟",
          },
          {
            speaker: "mentor",
            text: "أيوه بالظبط، الأرقام بتتكتب بدون علامات تنصيص عشان تتجمع وتنطرح كأرقام مش كنصوص، وبعدها بنطبع balance بـ console.log.",
          },
          {
            speaker: "student",
            text: "تمام جداً، هكمل الحوار وأبدأ أكتب كود المحفظة.",
          },
        ],
      },
      {
        id: "l2-2",
        title: "الضرب والقسمة وباقي القسمة %",
        taskInstruction: "احسب باقي قسمة 10 على 3 باستخدام % واطبع الناتج بـ console.log.",
        requiredSnippet: "%",
        samplePrinted: "1",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نطلع باقي القسمة باستخدام الرمز % بين رقمين بدون علامات تنصيص.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب عملية باقي القسمة وأطبع النتيجة صح؟",
          },
          {
            speaker: "mentor",
            text: "اكتب الرقم الأول ثم % ثم الرقم الثاني داخل console.log(10 % 3); بدون علامات تنصيص لأنها عملية حسابية.",
          },
          {
            speaker: "student",
            text: "واضح، هكمل وأجربها دلوقتي.",
          },
        ],
      },
      {
        id: "l2-3",
        title: "المقارنات الصارمة === والشروط البسيطة",
        taskInstruction: "اكتب مقارنة صارمة باستخدام === واطبع النتيجة بـ console.log.",
        requiredSnippet: "===",
        samplePrinted: "true",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم المقارنة الصارمة === اللي بتقارن القيمة ونوع البيانات معاً وترجع true أو false.",
          },
          {
            speaker: "student",
            text: 'لو قارنت "10" بين علامتي تنصيص بـ === مع 10 بدون تنصيص، إيه اللي بيحصل؟',
          },
          {
            speaker: "mentor",
            text: 'لأن === بتتحقق من النوع أيضاً، النص "10" (بين علامتي تنصيص) يختلف عن الرقم 10، فالمقارنة بتوضح النوع والقيمة بدقة.',
          },
          {
            speaker: "student",
            text: "نقطة مهمة جداً، هطبق المقارنة بنفسي الآن.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: "عرّف balance بأرقام واطرح 30 ثم اطبع balance.", requiredSnippet: "balance", samplePrinted: "70" },
      { prompt: "احسب باقي قسمة 10 على 3 بـ % واطبع الناتج.", requiredSnippet: "%", samplePrinted: "1" },
      { prompt: "اكتب مقارنة باستخدام === واطبع النتيجة.", requiredSnippet: "===", samplePrinted: "true" },
      { prompt: "اجمع رقمين واطبع الناتج بـ console.log.", requiredSnippet: "console.log", samplePrinted: "25" },
      { prompt: "حدّث متغيراً بـ let واطبعه.", requiredSnippet: "let", samplePrinted: "40" },
    ],
  },
  {
    levelNumber: 3,
    shortTag: "القرارات",
    category: "القرارات والشروط",
    title: "المستوى 3: اتخاذ القرارات بـ if و else",
    lessons: [
      {
        id: "l3-1",
        title: "التحقق من الشرط باستخدام if",
        taskInstruction: 'اكتب شرط if يطبع رسالة نصية بين علامتي تنصيص مثل "Pass" عند تحقق الشرط.',
        requiredSnippet: "if",
        samplePrinted: "Pass",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نخلي البرنامج ياخد قرار وينفذ كود معين لما يتحقق شرط باستخدام if.",
          },
          {
            speaker: "student",
            text: 'ولما أطبع رسالة جوه if زي "Pass"، لازم أحطها بين علامتي تنصيص؟',
          },
          {
            speaker: "mentor",
            text: 'أيوه طبعاً، أي رسالة نصية جوه console.log لازم تكون بين علامتي تنصيص "..." وداخل أقواس console.log(...).',
          },
          {
            speaker: "student",
            text: "تمام جداً، هكمل الحوار وأكتب جملة if.",
          },
        ],
      },
      {
        id: "l3-2",
        title: "التفرع بين حالتين بـ if و else",
        taskInstruction: 'اكتب جملة تحتوي على if و else وتطبع رسالة نصية بين علامتي تنصيص.',
        requiredSnippet: "else",
        samplePrinted: "Try Again",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنكمل اتخاذ القرار بـ else عشان نحدد إيه اللي يتنفذ لو الشرط الأساسي في if متحققش.",
          },
          {
            speaker: "student",
            text: "إزاي أنظم الكود بين if و else بحيث يكون واضح؟",
          },
          {
            speaker: "mentor",
            text: 'اكتب if (الشرط) { console.log("..."); } وبعدها else { console.log("..."); } مع وضع النصوص بين علامتي تنصيص.',
          },
          {
            speaker: "student",
            text: "واضح ومرتب، هجربها في المحرر.",
          },
        ],
      },
      {
        id: "l3-3",
        title: "الربط المنطقي && بين شرطين",
        taskInstruction: "اكتب شرطاً يجمع بين شرطين باستخدام && واطبع النتيجة.",
        requiredSnippet: "&&",
        samplePrinted: "true",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم نربط شرطين معاً بالرمز && بحيث النتيجة تكون صحيحة لما الشرطين يتحققوا سوا.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب الشرطين وبينهم && وأطبع النتيجة؟",
          },
          {
            speaker: "mentor",
            text: "اكتب (الشرط_الأول && الشرط_الثاني) جوه console.log أو if واطبع النتيجة.",
          },
          {
            speaker: "student",
            text: "هجربها دلوقتي في المحرر.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: 'اكتب جملة if تطبع "OK" بين علامتي تنصيص.', requiredSnippet: "if", samplePrinted: "OK" },
      { prompt: 'اكتب if و else معاً واطبع رسالة بين علامتي تنصيص.', requiredSnippet: "else", samplePrinted: "No" },
      { prompt: "استخدم && للربط بين شرطين واطبع النتيجة.", requiredSnippet: "&&", samplePrinted: "true" },
      { prompt: "استخدم === في مقارنة واطبعها.", requiredSnippet: "===", samplePrinted: "true" },
      { prompt: 'اطبع "Approved" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Approved" },
    ],
  },
  {
    levelNumber: 4,
    shortTag: "التكرار",
    category: "الحلقات التكرارية",
    title: "المستوى 4: الحلقات التكرارية for و break",
    lessons: [
      {
        id: "l4-1",
        title: "التكرار بعدد محدد باستخدام for",
        taskInstruction: "اكتب حلقة for تطبع قيماً متكررة بـ console.log.",
        requiredSnippet: "for",
        samplePrinted: "1 2 3",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم حلقة for اللي بتخلينا نكرر تنفيذ خطوة معينة بعدد مرات محدد بدل ما نكرر الكود يدوياً.",
          },
          {
            speaker: "student",
            text: "إزاي أبدأ حلقة for صح وأشوف نتائجها؟",
          },
          {
            speaker: "mentor",
            text: "اكتب for (let i = 1; i <= 3; i++) { console.log(i); } ولاحظ إن i متغير رقمي فبنطبعه بدون علامتي تنصيص.",
          },
          {
            speaker: "student",
            text: "جميل جداً، هكمل وأجرب حلقة for.",
          },
        ],
      },
      {
        id: "l4-2",
        title: "إيقاف الحلقة مبكراً بـ break",
        taskInstruction: "استخدم break داخل حلقة واطبع النتيجة.",
        requiredSnippet: "break",
        samplePrinted: "1 2",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نوقف الحلقة فوراً باستخدام break لما يتحقق شرط إيقاف محدد.",
          },
          {
            speaker: "student",
            text: "إزاي أستخدم break جوه الحلقة بأمان؟",
          },
          {
            speaker: "mentor",
            text: "اكتب شرط if جوه الحلقة ولما يتحقق اكتب break; عشان يخرج من الحلقة فوراً.",
          },
          {
            speaker: "student",
            text: "هجربها في المحرر الآن.",
          },
        ],
      },
      {
        id: "l4-3",
        title: "التكرار بشرط باستخدام while",
        taskInstruction: "اكتب حلقة while وحدّث العداد بداخلها واطبع الناتج.",
        requiredSnippet: "while",
        samplePrinted: "1 2 3",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم حلقة while اللي بتكمل طالما الشرط صحيح، ولازم نحدث العداد جواها عشان متستمرش للأبد.",
          },
          {
            speaker: "student",
            text: "إزاي أحدث العداد جوه while وأتأكد إن الكود شغال صح؟",
          },
          {
            speaker: "mentor",
            text: "اطبع العداد بـ console.log وزوّده في كل لفة قبل نهاية الحلقة.",
          },
          {
            speaker: "student",
            text: "تمام، هبدأ التطبيق.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: "اكتب حلقة for تطبع قيماً.", requiredSnippet: "for", samplePrinted: "1 2 3" },
      { prompt: "استخدم break لإيقاف حلقة.", requiredSnippet: "break", samplePrinted: "1 2" },
      { prompt: "اكتب حلقة while مع تحديث العداد.", requiredSnippet: "while", samplePrinted: "1 2" },
      { prompt: 'استخدم if داخل حلقة واطبع "Found" بين علامتي تنصيص.', requiredSnippet: "if", samplePrinted: "Found" },
      { prompt: 'اطبع "Done" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Done" },
    ],
  },
  {
    levelNumber: 5,
    shortTag: "المصفوفات",
    category: "المصفوفات والبيانات",
    title: "المستوى 5: المصفوفات وإضافة العناصر بـ push",
    lessons: [
      {
        id: "l5-1",
        title: "إنشاء مصفوفة والوصول لعناصرها",
        taskInstruction: 'أنشئ مصفوفة داخل [ ] بعناصر نصية بين علامتي تنصيص مثل ["JS"] واطبعها.',
        requiredSnippet: "[",
        samplePrinted: "JS",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نعمل مصفوفة (Array) بتجمع أكتر من عنصر جوه قوسين مربعين [ ].",
          },
          {
            speaker: "student",
            text: 'لو العناصر جوه المصفوفة نصوص زي "JS"، لازم تكون بين علامتي تنصيص؟',
          },
          {
            speaker: "mentor",
            text: 'أيوه طبعاً، كل عنصر نصي جوه [ ] لازم يتحط بين علامتي تنصيص "..." عشان يتخزن كنص مضبوط.',
          },
          {
            speaker: "student",
            text: "فهمت، هكمل الحوار وأكتب المصفوفة.",
          },
        ],
      },
      {
        id: "l5-2",
        title: "إضافة عناصر جديدة بـ push",
        taskInstruction: 'أضف عنصراً نصياً بين علامتي تنصيص لمصفوفة باستخدام push واطبع النتيجة.',
        requiredSnippet: "push",
        samplePrinted: "Added",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم نضيف عنصر جديد لنهاية المصفوفة باستخدام الدالة push().",
          },
          {
            speaker: "student",
            text: 'إزاي أضيف نص جديد بـ push وأطبع النتيجة؟',
          },
          {
            speaker: "mentor",
            text: 'اكتب اسم_المصفوفة.push("عنصر") مع علامتي التنصيص حول النص ثم اطبع النتيجة بـ console.log.',
          },
          {
            speaker: "student",
            text: "هجرب push دلوقتي.",
          },
        ],
      },
      {
        id: "l5-3",
        title: "قراءة طول المصفوفة بـ length",
        taskInstruction: "اطبع طول مصفوفة باستخدام length داخل console.log.",
        requiredSnippet: "length",
        samplePrinted: "3",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نعرف عدد عناصر أي مصفوفة بسهولة باستخدام الخاصية length.",
          },
          {
            speaker: "student",
            text: "إزاي أطبع length من غير ما أحطها بين علامتي تنصيص؟",
          },
          {
            speaker: "mentor",
            text: "اكتب اسم_المصفوفة.length جوه console.log بدون علامتي تنصيص عشان ترجع العدد الفعلي للعناصر.",
          },
          {
            speaker: "student",
            text: "تمام، هطبقها الآن.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: 'أنشئ مصفوفة بـ [ ] وعناصر بين علامتي تنصيص واطبعها.', requiredSnippet: "[", samplePrinted: "Item 1" },
      { prompt: 'أضف عنصراً بين علامتي تنصيص لمصفوفة بـ push.', requiredSnippet: "push", samplePrinted: "New Item" },
      { prompt: "اطبع عدد العناصر بـ length.", requiredSnippet: "length", samplePrinted: "2" },
      { prompt: 'اطبع "List OK" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "List OK" },
      { prompt: "عرّف مصفوفة بـ const واطبعها.", requiredSnippet: "const", samplePrinted: "Ready" },
    ],
  },
  {
    levelNumber: 6,
    shortTag: "الدوال",
    category: "الدوال وإعادة الاستخدام",
    title: "المستوى 6: الدوال (Functions) وإرجاع القيم بـ return",
    lessons: [
      {
        id: "l6-1",
        title: "تعريف دالة واستدعاؤها",
        taskInstruction: "عرّف دالة بكلمة function واستدعِها واطبع النتيجة.",
        requiredSnippet: "function",
        samplePrinted: "Function Ready",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نعرّف دالة (Function) تجمّع منطق معين ونشغلها وقت ما نحتاج.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب تعريف الدالة وأستدعيها صح؟",
          },
          {
            speaker: "mentor",
            text: 'اكتب function greet() { console.log("Hello"); } وبعدها استدعِها بكتابة greet();.',
          },
          {
            speaker: "student",
            text: "هجرب أكتب دالة بنفسي.",
          },
        ],
      },
      {
        id: "l6-2",
        title: "إرجاع ناتج من الدالة بـ return",
        taskInstruction: "اكتب دالة تُرجع قيمة بـ return واطبع ناتج استدعائها بـ console.log.",
        requiredSnippet: "return",
        samplePrinted: "20",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي الدالة ترجع قيمة ناتجة باستخدام return عشان نطبعها أو نستخدمها في حسابات تانية.",
          },
          {
            speaker: "student",
            text: "إزاي أطبع القيمة اللي بترجعها return؟",
          },
          {
            speaker: "mentor",
            text: "اكتب return الناتج داخل الدالة، ولما تستدعيها حط الاستدعاء جوه console.log(...) بدون علامتي تنصيص.",
          },
          {
            speaker: "student",
            text: "واضح جداً، هكمل وأجرب.",
          },
        ],
      },
      {
        id: "l6-3",
        title: "الدوال السهمية Arrow Functions (=>)",
        taskInstruction: "اكتب دالة سهمية تستخدم => واطبع ناتجها.",
        requiredSnippet: "=>",
        samplePrinted: "14",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم الدالة السهمية (Arrow Function) بالرمز => كطريقة مختصرة وواضحة لكتابة الدوال.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب دالة فيها => وأطبع النتيجة؟",
          },
          {
            speaker: "mentor",
            text: "اكتب const doubleNum = (n) => n * 2; ثم اطبع ناتج استدعائها بـ console.log(doubleNum(7));.",
          },
          {
            speaker: "student",
            text: "هجربها دلوقتي في المحرر.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: 'عرّف دالة بـ function واطبع "Hello" بين علامتي تنصيص.', requiredSnippet: "function", samplePrinted: "Hello" },
      { prompt: "استخدم return داخل دالة واطبع الناتج.", requiredSnippet: "return", samplePrinted: "15" },
      { prompt: "اكتب دالة سهمية بـ => واطبع الناتج.", requiredSnippet: "=>", samplePrinted: "12" },
      { prompt: 'اطبع "Result" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Result" },
      { prompt: "اكتب دالة تحسب قيمة وتُرجعها بـ return.", requiredSnippet: "return", samplePrinted: "30" },
    ],
  },
  {
    levelNumber: 7,
    shortTag: "الكائنات",
    category: "الكائنات والبيانات المنظمة",
    title: "المستوى 7: الكائنات (Objects) و this",
    lessons: [
      {
        id: "l7-1",
        title: "إنشاء كائن بخصائص واضحة",
        taskInstruction: 'أنشئ كائناً داخل { } بقيمة نصية بين علامتي تنصيص مثل { name: "Player One" } واطبع خاصيته.',
        requiredSnippet: "{",
        samplePrinted: "Player One",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم الكائن (Object) اللي بيجمع خصائص عنصر واحد جوه { } في شكل مفتاح: قيمة.",
          },
          {
            speaker: "student",
            text: 'لو القيمة في الكائن نص زي "Player One"، لازم تتحط بين علامتي تنصيص؟',
          },
          {
            speaker: "mentor",
            text: 'أيوه، القيمة النصية لازم تكون بين علامتي تنصيص "..."، أما الأرقام فتتكتب بدون تنصيص، وبعدها نطبع الكائن.الخاصية.',
          },
          {
            speaker: "student",
            text: "هكمل وأجرب إنشاء كائن.",
          },
        ],
      },
      {
        id: "l7-2",
        title: "الوصول للخصائص واستخدام this",
        taskInstruction: "استخدم this داخل دالة في كائن واطبع النتيجة.",
        requiredSnippet: "this",
        samplePrinted: "120",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي دالة جوه كائن توصل لخصائص نفس الكائن باستخدام الكلمة this.",
          },
          {
            speaker: "student",
            text: "إزاي أستخدم this جوه دالة في كائن؟",
          },
          {
            speaker: "mentor",
            text: "اكتب دالة داخل الكائن ترجع أو تطبع this.الخاصية ثم استدعِ الدالة واطبع النتيجة.",
          },
          {
            speaker: "student",
            text: "تمام، هجربها في المحرر.",
          },
        ],
      },
      {
        id: "l7-3",
        title: "مصفوفة من الكائنات لقائمة عناصر",
        taskInstruction: "أنشئ مصفوفة تحتوي على كائنات واطبع النتيجة.",
        requiredSnippet: "[",
        samplePrinted: "Menu Ready",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم نجمع كائنات متعددة جوه مصفوفة واحدة [ ] عشان ننظم قائمة عناصر كاملة.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب مصفوفة فيها كائنات وأطبع نتيجة واضحة؟",
          },
          {
            speaker: "mentor",
            text: 'ضع كل كائن { ... } داخل المصفوفة [ ... ] مع وضع النصوص بين علامتي تنصيص، ثم اطبع النتيجة.',
          },
          {
            speaker: "student",
            text: "هبدأ التطبيق دلوقتي.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: 'أنشئ كائناً بـ { } بقيمة نصية بين علامتي تنصيص واطبعها.', requiredSnippet: "{", samplePrinted: "Item" },
      { prompt: "استخدم this داخل كائن واطبع النتيجة.", requiredSnippet: "this", samplePrinted: "90" },
      { prompt: "أنشئ مصفوفة كائنات بـ [ ] واطبعها.", requiredSnippet: "[", samplePrinted: "2 Items" },
      { prompt: 'اطبع "OK" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "OK" },
      { prompt: "عرّف كائناً بـ const واطبع خاصية.", requiredSnippet: "const", samplePrinted: "Active" },
    ],
  },
  {
    levelNumber: 8,
    shortTag: "معالجة القوائم",
    category: "أدوات المصفوفات المتقدمة",
    title: "المستوى 8: map و filter و reduce",
    lessons: [
      {
        id: "l8-1",
        title: "تحويل المصفوفات باستخدام map",
        taskInstruction: "استخدم .map() على مصفوفة واطبع النتيجة.",
        requiredSnippet: "map",
        samplePrinted: "20 40",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم الدالة map اللي بتمر على كل عنصر في المصفوفة وتحوله لقيمة جديدة في مصفوفة ناتجة.",
          },
          {
            speaker: "student",
            text: "إزاي أستخدم map وأطبع النتيجة؟",
          },
          {
            speaker: "mentor",
            text: "اكتب المصفوفة.map((x) => x * 2) واطبع النتيجة بـ console.log.",
          },
          {
            speaker: "student",
            text: "هجرب map دلوقتي.",
          },
        ],
      },
      {
        id: "l8-2",
        title: "تصفية العناصر باستخدام filter",
        taskInstruction: "استخدم .filter() لتصفية عناصر واطبع النتيجة.",
        requiredSnippet: "filter",
        samplePrinted: "80 95",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم الدالة filter اللي بتصفي المصفوفة وترجع العناصر اللي بتحقق الشرط بس.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب شرط جوه filter وأطبع النتيجة؟",
          },
          {
            speaker: "mentor",
            text: "اكتب المصفوفة.filter((n) => n >= 80) واطبع النتيجة بـ console.log.",
          },
          {
            speaker: "student",
            text: "ممتاز، هجرب filter في المحرر.",
          },
        ],
      },
      {
        id: "l8-3",
        title: "تجميع الإجمالي باستخدام reduce",
        taskInstruction: "استخدم .reduce() لحساب إجمالي واطبع الناتج.",
        requiredSnippet: "reduce",
        samplePrinted: "175",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم الدالة reduce اللي بتجمع عناصر المصفوفة في قيمة واحدة زي إجمالي الحساب.",
          },
          {
            speaker: "student",
            text: "إزاي أستخدم reduce وأطبع الإجمالي؟",
          },
          {
            speaker: "mentor",
            text: "اكتب المصفوفة.reduce((sum, item) => sum + item, 0) واطبع الناتج بـ console.log.",
          },
          {
            speaker: "student",
            text: "تمام، هكمل وأجرب reduce.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: "استخدم map على مصفوفة واطبع النتيجة.", requiredSnippet: "map", samplePrinted: "10 20" },
      { prompt: "استخدم filter لتصفية عناصر واطبعها.", requiredSnippet: "filter", samplePrinted: "50 70" },
      { prompt: "استخدم reduce لحساب مجموع واطبعه.", requiredSnippet: "reduce", samplePrinted: "120" },
      { prompt: 'اطبع "Totals Ready" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Totals Ready" },
      { prompt: "استخدم => داخل map أو filter واطبع النتيجة.", requiredSnippet: "=>", samplePrinted: "Done" },
    ],
  },
  {
    levelNumber: 9,
    shortTag: "التفاعل والـ DOM",
    category: "التحكم في الصفحة والأحداث",
    title: "المستوى 9: DOM والأحداث وتنظيف المدخلات",
    lessons: [
      {
        id: "l9-1",
        title: "اختيار العناصر وتحديث النصوص",
        taskInstruction: 'اكتب كوداً يتضمن querySelector واطبع رسالة نصية بين علامتي تنصيص.',
        requiredSnippet: "querySelector",
        samplePrinted: "Element Selected",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نختار عنصر من الصفحة باستخدام querySelector ونتعامل مع نصوصه.",
          },
          {
            speaker: "student",
            text: 'لو بكتب محدد زي "#title" أو رسالة نصية، لازم تكون بين علامتي تنصيص؟',
          },
          {
            speaker: "mentor",
            text: 'أيوه طبعاً، أي محدد نصي أو رسالة نصية بتتكتب بين علامتي تنصيص "..."، وبعدها نطبع النتيجة بـ console.log.',
          },
          {
            speaker: "student",
            text: "هجربها دلوقتي في المحرر.",
          },
        ],
      },
      {
        id: "l9-2",
        title: "الاستماع للأحداث بـ addEventListener",
        taskInstruction: 'اكتب كوداً يتضمن addEventListener واطبع رسالة نصية بين علامتي تنصيص.',
        requiredSnippet: "addEventListener",
        samplePrinted: "Event Bound",
        dialogue: [
          {
            speaker: "mentor",
            text: 'النهاردة هنتعلم إزاي نربط حدث زي "click" بعنصر باستخدام addEventListener.',
          },
          {
            speaker: "student",
            text: 'اسم الحدث زي "click" بيتكتب إزاي؟',
          },
          {
            speaker: "mentor",
            text: 'اسم الحدث نص بيتحط بين علامتي تنصيص مثل "click"، ونطبع النتيجة بـ console.log.',
          },
          {
            speaker: "student",
            text: "هكمل الحوار وأجربها.",
          },
        ],
      },
      {
        id: "l9-3",
        title: "تنظيف النصوص والمدخلات بـ trim()",
        taskInstruction: 'اكتب نصاً بين علامتي تنصيص مع مسافات ثم نظّفه بـ .trim() واطبع النتيجة.',
        requiredSnippet: "trim",
        samplePrinted: "Clean Text",
        dialogue: [
          {
            speaker: "mentor",
            text: 'النهاردة هنتعلم إزاي نشيل المسافات الزيادة من أول وآخر النص باستخدام .trim().',
          },
          {
            speaker: "student",
            text: "إزاي أستخدم .trim() على نص وأطبع الناتج؟",
          },
          {
            speaker: "mentor",
            text: 'اكتب النص بين علامتي تنصيص متبوعاً بـ .trim() مثل "  hello  ".trim() واطبعه بـ console.log.',
          },
          {
            speaker: "student",
            text: "ممتاز، هطبق trim() دلوقتي.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: "اكتب كوداً فيه querySelector واطبع النتيجة.", requiredSnippet: "querySelector", samplePrinted: "DOM OK" },
      { prompt: "اكتب كوداً فيه addEventListener واطبع النتيجة.", requiredSnippet: "addEventListener", samplePrinted: "Event OK" },
      { prompt: 'نظّف نصاً بين علامتي تنصيص بـ .trim() واطبع الناتج.', requiredSnippet: "trim", samplePrinted: "Trimmed" },
      { prompt: 'اطبع "UI Ready" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "UI Ready" },
      { prompt: "تحقق من طول النص بـ length واطبعه.", requiredSnippet: "length", samplePrinted: "5" },
    ],
  },
  {
    levelNumber: 10,
    shortTag: "JSON والتخزين",
    category: "البيانات والتخزين المحلي",
    title: "المستوى 10: JSON.stringify و JSON.parse والمؤقتات",
    lessons: [
      {
        id: "l10-1",
        title: "تحويل البيانات إلى نص بـ JSON.stringify",
        taskInstruction: "حوّل بيانات باستخدام JSON.stringify واطبع النتيجة.",
        requiredSnippet: "JSON.stringify",
        samplePrinted: '{"ok":true}',
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نحول كائن أو مصفوفة إلى نص JSON باستخدام JSON.stringify عشان يسهل حفظها.",
          },
          {
            speaker: "student",
            text: "إزاي أستخدم JSON.stringify وأطبع الناتج؟",
          },
          {
            speaker: "mentor",
            text: "مرّر الكائن أو المصفوفة داخل JSON.stringify(...) واطبع النتيجة بـ console.log.",
          },
          {
            speaker: "student",
            text: "هجربها بنفسي الآن.",
          },
        ],
      },
      {
        id: "l10-2",
        title: "إعادة قراءة JSON بـ JSON.parse",
        taskInstruction: 'حوّل نص JSON (بين علامتي تنصيص) باستخدام JSON.parse واطبع النتيجة.',
        requiredSnippet: "JSON.parse",
        samplePrinted: "Parsed Data",
        dialogue: [
          {
            speaker: "mentor",
            text: 'النهاردة هنتعلم نرجع نص JSON المكتوب بين علامتي تنصيص إلى كائن أو مصفوفة باستخدام JSON.parse.',
          },
          {
            speaker: "student",
            text: 'ليه نص JSON بيكون بين علامتي تنصيص لما نمرره لـ JSON.parse؟',
          },
          {
            speaker: "mentor",
            text: 'لأنه بيبدأ كنص محفوظ (String) جوه علامتي تنصيص، وJSON.parse بتحوله لبيانات برمجية نقدر نطبعها بـ console.log.',
          },
          {
            speaker: "student",
            text: "تمام، هكمل وأجرب.",
          },
        ],
      },
      {
        id: "l10-3",
        title: "جدولة التنفيذ بـ setTimeout",
        taskInstruction: "اكتب كوداً يستخدم setTimeout واطبع النتيجة.",
        requiredSnippet: "setTimeout",
        samplePrinted: "Timer Ready",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم الدالة setTimeout اللي بتحدد تنفيذ أمر بعد مدة زمنية بالمللي ثانية.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب مثالاً فيه setTimeout وأطبع النتيجة؟",
          },
          {
            speaker: "mentor",
            text: "اكتب setTimeout واطبع النتيجة بـ console.log مع وضع أي رسالة نصية بين علامتي تنصيص.",
          },
          {
            speaker: "student",
            text: "هجربها في المحرر دلوقتي.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: "استخدم JSON.stringify واطبع الناتج.", requiredSnippet: "JSON.stringify", samplePrinted: '{"a":1}' },
      { prompt: 'استخدم JSON.parse مع نص بين علامتي تنصيص واطبع الناتج.', requiredSnippet: "JSON.parse", samplePrinted: "1" },
      { prompt: "استخدم setTimeout واطبع الناتج.", requiredSnippet: "setTimeout", samplePrinted: "Timeout OK" },
      { prompt: 'اطبع "Saved" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Saved" },
      { prompt: "عرّف متغيراً بـ const واطبعه.", requiredSnippet: "const", samplePrinted: "Stored" },
    ],
  },
  {
    levelNumber: 11,
    shortTag: "ES6+ والـ Async",
    category: "ميزات حديثة وبرمجة غير متزامنة",
    title: "المستوى 11: القوالب النصية و async / await و try / catch",
    lessons: [
      {
        id: "l11-1",
        title: "القوالب النصية `${}` ودمج القيم",
        taskInstruction: "استخدم `${...}` داخل قالب نصي واطبع النتيجة.",
        requiredSnippet: "${",
        samplePrinted: "Level 11",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم القوالب النصية (Template Literals) اللي بتخلينا ندمج القيم جوه `${...}` بسهولة.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب `${...}` وأطبع النتيجة؟",
          },
          {
            speaker: "mentor",
            text: "اكتب التعبير داخل `${...}` واطبعه بـ console.log وشوف النتيجة في مربع التنفيذ.",
          },
          {
            speaker: "student",
            text: "هكمل وأجربها دلوقتي.",
          },
        ],
      },
      {
        id: "l11-2",
        title: "العمليات غير المتزامنة بـ async و await",
        taskInstruction: "اكتب كوداً يستخدم async واطبع النتيجة.",
        requiredSnippet: "async",
        samplePrinted: "Async Ready",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم الكلمة async لتعريف دالة غير متزامنة تتعامل مع العمليات اللي بتاخد وقت.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب كود يستخدم async وأطبع نتيجته؟",
          },
          {
            speaker: "mentor",
            text: 'عرّف دالة بـ async واطبع النتيجة بـ console.log مع وضع أي نص بين علامتي تنصيص "..." أو \'...\'.',
          },
          {
            speaker: "student",
            text: "تمام، هجرب async في المحرر.",
          },
        ],
      },
      {
        id: "l11-3",
        title: "معالجة الأخطاء بأمان بـ try / catch",
        taskInstruction: "اكتب كتلة try و catch واطبع النتيجة.",
        requiredSnippet: "catch",
        samplePrinted: "Handled Safely",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم نكتب try و catch عشان نلتقط أي خطأ محتمل ونعالجه بأمان بدون توقف البرنامج.",
          },
          {
            speaker: "student",
            text: "إزاي أكتب try و catch وأطبع نتيجة؟",
          },
          {
            speaker: "mentor",
            text: 'اكتب try { ... } catch (err) { console.log("..."); } مع وضع النصوص بين علامتي تنصيص.',
          },
          {
            speaker: "student",
            text: "ممتاز، هطبقها دلوقتي.",
          },
        ],
      },
    ],
    quiz: [
      { prompt: "استخدم `${...}` داخل قالب نصي واطبعه.", requiredSnippet: "${", samplePrinted: "Value 11" },
      { prompt: "عرّف دالة بـ async واطبع النتيجة.", requiredSnippet: "async", samplePrinted: "Async OK" },
      { prompt: "استخدم try و catch واطبع النتيجة.", requiredSnippet: "catch", samplePrinted: "Safe" },
      { prompt: "ادمج مصفوفة أو كائن بـ ... واطبع النتيجة.", requiredSnippet: "...", samplePrinted: "Spread OK" },
      { prompt: 'اطبع "Level 11 Done" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Level 11 Done" },
    ],
  },
  {
    levelNumber: 12,
    shortTag: "البيانات الحية",
    category: "APIs والجاهزية لمشروع التخرج",
    title: "المستوى 12: fetch وحالات التحميل والجاهزية للتخرج",
    lessons: [
      {
        id: "l12-1",
        title: "طلب البيانات الخارجية باستخدام fetch",
        taskInstruction: 'اكتب كوداً يتضمن fetch (مع رابط نصي بين علامتي تنصيص) واطبع النتيجة.',
        requiredSnippet: "fetch",
        samplePrinted: "Fetch Ready",
        dialogue: [
          {
            speaker: "mentor",
            text: 'النهاردة هنتعلم fetch لجلب البيانات من مصادر خارجية، وبنمرر عنوان الرابط كـ نص بين علامتي تنصيص مثل fetch("https://example.com").',
          },
          {
            speaker: "student",
            text: "ليه عنوان الرابط في fetch بيكون بين علامتي تنصيص؟",
          },
          {
            speaker: "mentor",
            text: 'لأن الرابط عنوان نصي (String)، ولازم يتحط بين علامتي تنصيص "..." أو \'...\' ثم نطبع النتيجة بـ console.log.',
          },
          {
            speaker: "student",
            text: "هكمل الحوار وأجرب fetch.",
          },
        ],
      },
      {
        id: "l12-2",
        title: "تنظيم حالة التحميل loading",
        taskInstruction: "اكتب كوداً يوضّح loading واطبع النتيجة.",
        requiredSnippet: "loading",
        samplePrinted: "loading: false",
        dialogue: [
          {
            speaker: "mentor",
            text: "النهاردة هنتعلم إزاي نتابع حالة التحميل loading في التطبيقات المتصلة ببيانات حية.",
          },
          {
            speaker: "student",
            text: "إزاي أمثّل حالة loading وأطبعها؟",
          },
          {
            speaker: "mentor",
            text: "عرّف متغيراً أو خاصية باسم loading واطبع النتيجة بـ console.log.",
          },
          {
            speaker: "student",
            text: "هجربها دلوقتي في المحرر.",
          },
        ],
      },
      {
        id: "l12-3",
        title: "الختام والجاهزية لليفل مشروع التخرج",
        taskInstruction: 'اطبع "Ready for Graduation" بين علامتي تنصيص باستخدام console.log.',
        requiredSnippet: "console.log",
        samplePrinted: "Ready for Graduation",
        dialogue: [
          {
            speaker: "mentor",
            text: 'النهاردة آخر درس في المستوى 12! هنتأكد من جاهزيتك لمستوى مشروع التخرج بطباعة "Ready for Graduation" بين علامتي تنصيص.',
          },
          {
            speaker: "student",
            text: 'إزاي أكتبها صح بين علامتي تنصيص جوه console.log؟',
          },
          {
            speaker: "mentor",
            text: 'اكتب console.log("Ready for Graduation"); مع علامتي التنصيص حول النص، وبعدها ادخل اختبار المستوى 12.',
          },
          {
            speaker: "student",
            text: "متحمس جداً، هكتب الكود وأكمل!",
          },
        ],
      },
    ],
    quiz: [
      { prompt: 'اكتب كوداً يتضمن fetch مع رابط بين علامتي تنصيص واطبع النتيجة.', requiredSnippet: "fetch", samplePrinted: "API Ready" },
      { prompt: "اكتب كوداً يتضمن loading واطبع النتيجة.", requiredSnippet: "loading", samplePrinted: "false" },
      { prompt: "اكتب كوداً يتضمن async واطبع النتيجة.", requiredSnippet: "async", samplePrinted: "Live Ready" },
      { prompt: "استخدم try و catch لمعالجة الأخطاء واطبع النتيجة.", requiredSnippet: "catch", samplePrinted: "Protected" },
      { prompt: 'اطبع "Graduation Unlocked" بين علامتي تنصيص بـ console.log.', requiredSnippet: "console.log", samplePrinted: "Graduation Unlocked" },
    ],
  },
];

const GRADUATION_PROJECTS: GradProjectSpec[] = [
  {
    title: "مشروع التخرج: نظام إدارة مصاريف وميزانية شخصية",
    summary: "بناء دالة أو منطق لحساب الدخل والمصاريف والرصيد النهائي واختباره في المحرر.",
    starterPrompt: "اكتب دالة باستخدام function لحساب الميزانية واطبع نتيجة نصية بين علامتي تنصيص.",
    requiredSnippet: "function",
    samplePrinted: "Budget Calculated",
    dialogue: [
      {
        speaker: "mentor",
        text: "النهاردة هنبدأ مستوى مشروع التخرج! مشروعك المخصص هو نظام إدارة مصاريف وميزانية شخصية.",
      },
      {
        speaker: "student",
        text: "أبدأ إزاي في كتابة منطق المشروع هنا؟",
      },
      {
        speaker: "mentor",
        text: 'ابدأ بتعريف دالة بـ function تحسب الرصيد واطبع نتيجتها بـ console.log مع وضع أي رسالة نصية بين علامتي تنصيص.',
      },
      {
        speaker: "student",
        text: "هكمل الحوار وأبدأ أكتب كود المشروع.",
      },
    ],
  },
  {
    title: "مشروع التخرج: منصة اختبارات وتقييم درجات",
    summary: "بناء منطق لتصحيح الإجابات وحساب الدرجة وبيان حالة النجاح.",
    starterPrompt: "اكتب دالة باستخدام function لحساب درجة الاختبار واطبع نتيجة نصية بين علامتي تنصيص.",
    requiredSnippet: "function",
    samplePrinted: "Quiz Graded",
    dialogue: [
      {
        speaker: "mentor",
        text: "النهاردة هنبدأ مستوى مشروع التخرج! مشروعك المخصص هو منصة اختبارات وتقييم درجات.",
      },
      {
        speaker: "student",
        text: "إزاي أبدأ أبني دالة التقييم؟",
      },
      {
        speaker: "mentor",
        text: 'عرّف دالة بـ function تقارن الدرجة وتطبع أو ترجع التقدير، وكل نص يُكتب بين علامتي تنصيص.',
      },
      {
        speaker: "student",
        text: "تمام، هكمل الحوار وأجرب في المحرر.",
      },
    ],
  },
  {
    title: "مشروع التخرج: متجر إلكتروني مصغر وسلة مشتريات",
    summary: "بناء منطق لإدارة المنتجات وحساب إجمالي السلة واختباره.",
    starterPrompt: "اكتب دالة باستخدام function لحساب إجمالي السلة واطبع نتيجة نصية بين علامتي تنصيص.",
    requiredSnippet: "function",
    samplePrinted: "Cart Total Ready",
    dialogue: [
      {
        speaker: "mentor",
        text: "النهاردة هنبدأ مستوى مشروع التخرج! مشروعك المخصص هو متجر إلكتروني مصغر وسلة مشتريات.",
      },
      {
        speaker: "student",
        text: "إزاي أبدأ في بناء دالة حساب السلة؟",
      },
      {
        speaker: "mentor",
        text: 'اكتب دالة بـ function تجمع أسعار العناصر واطبع الناتج بـ console.log مع وضع النصوص بين علامتي تنصيص.',
      },
      {
        speaker: "student",
        text: "هكمل الحوار وأبدأ التنفيذ.",
      },
    ],
  },
];

function runUserSnippet(code: string, requiredSnippet: string, fallbackPrinted: string) {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      passed: false,
      printed: "// Ready to run code...",
    };
  }

  const logs: string[] = [];
  const logRegex = /console\.log\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = logRegex.exec(trimmed)) !== null) {
    logs.push(match[1].replace(/["'`]/g, "").trim());
  }

  const matched = trimmed.includes(requiredSnippet);
  const printed = logs.length > 0 ? logs.join("\n") : matched ? fallbackPrinted : trimmed;

  return {
    passed: matched,
    printed,
  };
}

function VisionModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <RobotAccent size="md" />
            <h2 className="text-base font-bold text-slate-900">رؤية منصة CODIO</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            إغلاق
          </button>
        </div>

        <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
          منصة <strong>CODIO</strong> تساعدك على تعلّم JavaScript خطوة بخطوة عبر 12 مستوى متسلسلاً ثم مستوى المشروع التخرجي، مع حوار تدريجي يبدأه الأستاذ ألفا وتطبيق عملي في المحرر وشرط نجاح 6 من 10 فأعلى.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-indigo-700 transition"
        >
          فهمت الرؤية
        </button>
      </div>
    </div>
  );
}

export default function Page() {
  const [store, setStore] = useState<StoreData>(INITIAL_STORE);
  const [submittingAuth, setSubmittingAuth] = useState<boolean>(false);

  const [authTab, setAuthTab] = useState<"new" | "returning">("new");
  const [nameVal, setNameVal] = useState<string>("");
  const [ageVal, setAgeVal] = useState<string>("");
  const [codeVal, setCodeVal] = useState<string>("");
  const [loginCodeVal, setLoginCodeVal] = useState<string>("");
  const [authMsg, setAuthMsg] = useState<string>("");

  const [viewMode, setViewMode] = useState<"map" | "lesson" | "quiz" | "grad">("map");
  const [selectedLevelNum, setSelectedLevelNum] = useState<number>(1);
  const [selectedLessonIdx, setSelectedLessonIdx] = useState<number>(0);

  const [dialogueStep, setDialogueStep] = useState<number>(1);
  const [editorUnlocked, setEditorUnlocked] = useState<boolean>(false);
  const [codeText, setCodeText] = useState<string>("");
  const [stdoutText, setStdoutText] = useState<string>("// Ready to run code...");

  const [quizIdx, setQuizIdx] = useState<number>(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizResults, setQuizResults] = useState<Record<number, { passed: boolean; printed: string }>>({});
  const [quizSummary, setQuizSummary] = useState<string>("");

  const [gradDialogueStep, setGradDialogueStep] = useState<number>(1);
  const [gradUnlocked, setGradUnlocked] = useState<boolean>(false);
  const [gradStdout, setGradStdout] = useState<string>("// Ready to run code...");

  const [showVision, setShowVision] = useState<boolean>(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        setStore({
          activeCode: null,
          students: parsed.students ?? {},
        });
      }
    } catch {
      // تجاهل
    }
  }, []);

  const student = useMemo(() => {
    if (!store.activeCode) return null;
    return store.students[cleanCode(store.activeCode)] || null;
  }, [store]);

  const activeLevel = LEVELS.find((l) => l.levelNumber === selectedLevelNum) || LEVELS[0];
  const activeLesson = activeLevel.lessons[selectedLessonIdx] || activeLevel.lessons[0];

  const gradProject = useMemo(() => {
    if (!student) return GRADUATION_PROJECTS[0];
    const seed = `${student.name}-${student.code}`;
    let sum = 0;
    for (let i = 0; i < seed.length; i++) {
      sum += seed.charCodeAt(i) * (i + 3);
    }
    return GRADUATION_PROJECTS[sum % GRADUATION_PROJECTS.length];
  }, [student]);

  const currentLevelNumber = useMemo(() => {
    if (!student) return 1;
    return computeResumeLevel(student);
  }, [student]);

  const allTwelveDone = useMemo(() => {
    if (!student) return false;
    return LEVELS.every((lvl) => (student.levelScores[lvl.levelNumber] ?? 0) >= PASS_MARK);
  }, [student]);

  const allThreeLessonsDone = useMemo(() => {
    if (!student) return false;
    return activeLevel.lessons.every((lsn) => student.completedLessons.includes(lsn.id));
  }, [student, activeLevel]);

  function persistLocalBackup(next: StoreData) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // تجاهل
    }
  }

  function canOpenLevel(lvlNum: number): boolean {
    if (!student) return false;
    if (lvlNum === 1) return true;
    return (student.levelScores[lvlNum - 1] ?? 0) >= PASS_MARK;
  }

  function canOpenLesson(lvl: LevelSpec, idx: number): boolean {
    if (!student) return false;
    if (!canOpenLevel(lvl.levelNumber)) return false;
    if (idx === 0) return true;
    return student.completedLessons.includes(lvl.lessons[idx - 1].id);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    const n = nameVal.trim();
    const a = ageVal.trim();
    const c = cleanCode(codeVal);
    if (!n || !a || !c) {
      setAuthMsg("يرجى إدخال الاسم والعمر والكود.");
      return;
    }

    setSubmittingAuth(true);
    setAuthMsg("");
    try {
      const existingDb = await dbFetchStudentByCode(c);
      if (existingDb) {
        setAuthMsg("هذا الكود مسجل مسبقاً في قاعدة البيانات؛ اختر دخول بالكود.");
        setSubmittingAuth(false);
        return;
      }

      const created: StudentProfile = {
        name: n,
        age: a,
        code: c,
        completedLessons: [],
        levelScores: {},
        gradCode: "",
        gradSubmitted: false,
      };

      const saved = await dbInsertStudent(created);
      const nextStore: StoreData = {
        activeCode: c,
        students: {
          ...store.students,
          [c]: saved,
        },
      };
      setStore(nextStore);
      persistLocalBackup(nextStore);
      setSelectedLevelNum(1);
      setViewMode("map");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذر تسجيل الكود في قاعدة البيانات.";
      setAuthMsg(msg);
    } finally {
      setSubmittingAuth(false);
    }
  }

  async function handleLoginByCode(e: React.FormEvent) {
    e.preventDefault();
    const c = cleanCode(loginCodeVal);
    if (!c) {
      setAuthMsg("يرجى إدخال الكود.");
      return;
    }

    setSubmittingAuth(true);
    setAuthMsg("");
    try {
      const dbRecord = await dbFetchStudentByCode(c);
      if (!dbRecord) {
        setAuthMsg("هذا الكود غير موجود في قاعدة البيانات؛ تأكد من الكود أو سجل كطالب جديد.");
        setSubmittingAuth(false);
        return;
      }

      const nextStore: StoreData = {
        activeCode: c,
        students: {
          ...store.students,
          [c]: dbRecord,
        },
      };
      setStore(nextStore);
      persistLocalBackup(nextStore);
      setSelectedLevelNum(computeResumeLevel(dbRecord));
      setViewMode("map");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذر التحقق من الكود في قاعدة البيانات.";
      setAuthMsg(msg);
    } finally {
      setSubmittingAuth(false);
    }
  }

  function handleLogout() {
    const nextStore: StoreData = {
      ...store,
      activeCode: null,
    };
    setStore(nextStore);
    persistLocalBackup(nextStore);
    setLoginCodeVal(student?.code ?? "");
    setAuthTab("returning");
  }

  function openLessonScreen(lvlNum: number, idx: number) {
    const lvl = LEVELS.find((item) => item.levelNumber === lvlNum) || LEVELS[0];
    if (!canOpenLesson(lvl, idx)) return;
    setSelectedLevelNum(lvlNum);
    setSelectedLessonIdx(idx);
    setViewMode("lesson");
    setDialogueStep(1);
    setEditorUnlocked(false);
    setCodeText("");
    setStdoutText("// Ready to run code...");
  }

  function handleContinueDialogue() {
    if (dialogueStep < activeLesson.dialogue.length) {
      setDialogueStep((s) => s + 1);
    } else {
      setEditorUnlocked(true);
    }
  }

  function handleInsertToken(token: string) {
    if (!editorUnlocked) return;
    setCodeText((prev) => (prev ? `${prev} ${token}` : token));
  }

  async function handleRunLesson() {
    if (!student || !store.activeCode || !editorUnlocked) return;
    const outcome = runUserSnippet(
      codeText,
      activeLesson.requiredSnippet,
      activeLesson.samplePrinted
    );
    setStdoutText(outcome.printed);

    if (outcome.passed) {
      const id = cleanCode(store.activeCode);
      const nextList = student.completedLessons.includes(activeLesson.id)
        ? student.completedLessons
        : [...student.completedLessons, activeLesson.id];

      const updatedProfile: StudentProfile = {
        ...student,
        completedLessons: nextList,
      };

      const nextStore: StoreData = {
        ...store,
        students: {
          ...store.students,
          [id]: updatedProfile,
        },
      };
      setStore(nextStore);
      persistLocalBackup(nextStore);
      await dbUpdateStudent(updatedProfile);
    }
  }

  function openQuizScreen() {
    if (!allThreeLessonsDone) return;
    setViewMode("quiz");
    setQuizIdx(0);
    setQuizAnswers({});
    setQuizResults({});
    setQuizSummary("");
  }

  function handleRunQuizItem(index: number) {
    const q = activeLevel.quiz[index];
    if (!q) return;
    const ans = quizAnswers[index] ?? "";
    const res = runUserSnippet(ans, q.requiredSnippet, q.samplePrinted);
    setQuizResults((prev) => ({
      ...prev,
      [index]: res,
    }));
  }

  async function handleSubmitQuiz() {
    if (!student || !store.activeCode) return;
    const total = activeLevel.quiz.length;
    let correctCount = 0;

    activeLevel.quiz.forEach((q, i) => {
      const existing = quizResults[i];
      if (existing) {
        if (existing.passed) correctCount += 1;
      } else {
        const evaluated = runUserSnippet(quizAnswers[i] ?? "", q.requiredSnippet, q.samplePrinted);
        if (evaluated.passed) correctCount += 1;
      }
    });

    const finalScore = Math.round((correctCount / total) * 10);
    const id = cleanCode(store.activeCode);
    const best = Math.max(student.levelScores[activeLevel.levelNumber] ?? 0, finalScore);

    const updatedProfile: StudentProfile = {
      ...student,
      levelScores: {
        ...student.levelScores,
        [activeLevel.levelNumber]: best,
      },
    };

    const nextStore: StoreData = {
      ...store,
      students: {
        ...store.students,
        [id]: updatedProfile,
      },
    };
    setStore(nextStore);
    persistLocalBackup(nextStore);
    await dbUpdateStudent(updatedProfile);

    if (finalScore >= PASS_MARK) {
      setQuizSummary(`الدرجة: ${finalScore} من 10 — ناجح (6/10 فأعلى) وتم فتح المستوى التالي.`);
    } else {
      setQuizSummary(`الدرجة: ${finalScore} من 10 — يلزم 6 من 10 فأعلى للنجاح.`);
    }
  }

  if (!student) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#f4f6fb] text-slate-900 flex flex-col justify-between">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="inline-block rounded-lg bg-[#4f46e5] px-2.5 py-0.5 text-xs font-bold text-white">
                  CODIO
                </span>
                <h1 className="mt-1.5 text-lg font-bold text-slate-900">دخول منصة CODIO</h1>
                <p className="text-xs text-slate-500">12 مستوى + مشروع التخرج • النجاح 6/10 فأعلى</p>
              </div>
              <RobotAccent size="md" />
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("new");
                  setAuthMsg("");
                }}
                className={`rounded-lg py-2 text-xs font-bold ${
                  authTab === "new" ? "bg-white text-[#4f46e5] shadow-sm" : "text-slate-600"
                }`}
              >
                طالب جديد
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("returning");
                  setAuthMsg("");
                }}
                className={`rounded-lg py-2 text-xs font-bold ${
                  authTab === "returning" ? "bg-white text-[#4f46e5] shadow-sm" : "text-slate-600"
                }`}
              >
                دخول بالكود
              </button>
            </div>

            {authTab === "new" ? (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الاسم</label>
                  <input
                    type="text"
                    value={nameVal}
                    onChange={(e) => setNameVal(e.target.value)}
                    placeholder="اكتب اسمك"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#4f46e5] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">العمر</label>
                    <input
                      type="number"
                      min={6}
                      max={99}
                      value={ageVal}
                      onChange={(e) => setAgeVal(e.target.value)}
                      placeholder="20"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#4f46e5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">الكود</label>
                    <input
                      type="text"
                      value={codeVal}
                      onChange={(e) => setCodeVal(e.target.value)}
                      placeholder="121212"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#4f46e5] focus:outline-none"
                    />
                  </div>
                </div>
                {authMsg && <p className="text-xs font-semibold text-rose-600">{authMsg}</p>}
                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full rounded-xl bg-[#4f46e5] py-2.5 text-sm font-bold text-white hover:bg-[#4338ca] disabled:opacity-60 transition"
                >
                  {submittingAuth ? "جاري التسجيل..." : "بدء التعلم"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginByCode} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">أدخل الكود</label>
                  <input
                    type="text"
                    value={loginCodeVal}
                    onChange={(e) => setLoginCodeVal(e.target.value)}
                    placeholder="اكتب الكود الخاص بك"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#4f46e5] focus:outline-none"
                  />
                </div>
                {authMsg && <p className="text-xs font-semibold text-rose-600">{authMsg}</p>}
                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full rounded-xl bg-[#4f46e5] py-2.5 text-sm font-bold text-white hover:bg-[#4338ca] disabled:opacity-60 transition"
                >
                  {submittingAuth ? "جاري التحقق..." : "دخول"}
                </button>
              </form>
            )}
          </div>
        </div>

        <footer className="py-4 px-4">
          <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white px-5 py-3 flex items-center justify-between">
            <span className="text-xs text-slate-600">منصة CODIO • تعلّم البرمجة خطوة بخطوة بوضوح وتطبيق عملي.</span>
            <button
              type="button"
              onClick={() => setShowVision(true)}
              className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8]"
            >
              رؤية المنصة
            </button>
          </div>
        </footer>

        {showVision && <VisionModal onClose={() => setShowVision(false)} />}
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#f4f6fb] text-slate-900 flex flex-col justify-between">
      <div>
        <header className="border-b border-slate-200/80 bg-white/90">
          <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                خروج
              </button>

              {viewMode !== "map" && (
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  العودة لخريطة المستويات
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="text-left">
                <div className="text-sm font-bold text-slate-900">مرحباً، {student.name}</div>
                <div className="text-[11px] text-slate-500">
                  المستوى الحالي: {currentLevelNumber} من 12 • الكود: {student.code}
                </div>
              </div>
              <RobotAccent size="sm" />
              <span className="rounded-xl bg-[#5846f6] px-3 py-1.5 text-xs font-extrabold text-white">
                CODIO
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-5 space-y-5">
          {viewMode === "map" && (
            <>
              <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900">خريطة الـ 12 مستوى</h2>
                  <RobotAccent size="sm" />
                </div>

                <div className="overflow-x-auto pb-2">
                  <div className="flex items-stretch gap-3 min-w-max">
                    {LEVELS.map((lvl) => {
                      const unlocked = canOpenLevel(lvl.levelNumber);
                      const score = student.levelScores[lvl.levelNumber];
                      const selected = selectedLevelNum === lvl.levelNumber;
                      const isExcellent = (score ?? 0) >= 8;

                      return (
                        <button
                          key={lvl.levelNumber}
                          type="button"
                          onClick={() => {
                            if (!unlocked) return;
                            setSelectedLevelNum(lvl.levelNumber);
                          }}
                          className={`w-32 shrink-0 rounded-2xl border p-3 text-right transition ${
                            selected
                              ? "border-[#5846f6] bg-[#5846f6] text-white shadow-sm"
                              : unlocked
                              ? "border-slate-200 bg-slate-50 text-slate-900 hover:border-[#5846f6]"
                              : "border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span>المستوى {lvl.levelNumber}</span>
                            {!unlocked && <span>🔒</span>}
                          </div>
                          <div className="mt-1 text-xs font-bold truncate">{lvl.shortTag}</div>
                          {typeof score === "number" && (
                            <span
                              className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                selected
                                  ? "bg-white/20 text-white"
                                  : isExcellent
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-indigo-100 text-indigo-800"
                              }`}
                            >
                              {isExcellent ? "امتياز" : `${score}/10`}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        if (!allTwelveDone) return;
                        setGradDialogueStep(1);
                        setGradUnlocked(false);
                        setGradStdout("// Ready to run code...");
                        setViewMode("grad");
                      }}
                      className={`w-36 shrink-0 rounded-2xl border p-3 text-right transition ${
                        allTwelveDone
                          ? "border-teal-500 bg-teal-50 text-teal-950 hover:border-teal-600"
                          : "border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span>مشروع التخرج</span>
                        <span>{allTwelveDone ? "🎓" : "🔒"}</span>
                      </div>
                      <div className="mt-1 text-xs font-bold truncate">مستوى التخرج</div>
                    </button>
                  </div>
                </div>
              </section>

              <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#5846f6]">{activeLevel.category}</div>
                    <h1 className="mt-1 text-xl font-extrabold text-slate-900">{activeLevel.title}</h1>
                  </div>
                  <RobotAccent size="md" />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {activeLevel.lessons.map((lsn, idx) => {
                    const unlocked = canOpenLesson(activeLevel, idx);
                    const done = student.completedLessons.includes(lsn.id);

                    return (
                      <div
                        key={lsn.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#5846f6]">الدرس {idx + 1}</span>
                            {done ? (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                                مكتمل
                              </span>
                            ) : unlocked ? (
                              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-[#5846f6]">
                                متاح الآن
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500">
                                مغلق 🔒
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-base font-bold text-slate-900">{lsn.title}</h3>
                        </div>

                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => openLessonScreen(activeLevel.levelNumber, idx)}
                          className={`w-full rounded-xl py-2.5 text-xs font-bold transition ${
                            unlocked
                              ? "bg-[#5846f6] text-white hover:bg-[#4937e6]"
                              : "bg-slate-200 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          {done ? "إعادة التدريب / المراجعة" : unlocked ? "ابدأ الآن" : "مغلق"}
                        </button>
                      </div>
                    );
                  })}

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#5846f6]">اختبار المستوى</span>
                        {!allThreeLessonsDone && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500">
                            مغلق 🔒
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-bold text-slate-900">
                        اختبار نهاية المستوى {activeLevel.levelNumber} ({activeLevel.quiz.length} أسئلة) 🏆
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {allThreeLessonsDone
                          ? `أعلى درجة مسجلة: ${student.levelScores[activeLevel.levelNumber] ?? 0}/10 (النجاح من 6/10)`
                          : "أكمل «الدرس 3» أولاً لفتح هذا الجزء."}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!allThreeLessonsDone}
                      onClick={openQuizScreen}
                      className={`w-full rounded-xl py-2.5 text-xs font-bold transition ${
                        allThreeLessonsDone
                          ? "bg-[#5846f6] text-white hover:bg-[#4937e6]"
                          : "bg-slate-200 text-slate-400 cursor-not-allowed"
                      }`}
                    >
                      {allThreeLessonsDone ? "بدء الاختبار" : "مغلق (أكمل الدرس 3)"}
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}

          {viewMode === "lesson" && (
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
              <div className="lg:col-span-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[#5846f6]">
                    الدرس {selectedLessonIdx + 1} • المستوى {activeLevel.levelNumber}
                  </div>
                  <RobotAccent size="sm" />
                </div>

                <h1 className="text-xl font-extrabold text-slate-900">{activeLesson.title}</h1>

                <div className="space-y-3">
                  {activeLesson.dialogue.slice(0, dialogueStep).map((turn, i) => {
                    const isMentor = turn.speaker === "mentor";
                    return (
                      <div
                        key={i}
                        className={`rounded-2xl border p-4 text-sm leading-relaxed ${
                          isMentor
                            ? "border-indigo-100 bg-indigo-50/60 text-slate-800"
                            : "border-slate-200 bg-slate-50 text-slate-900 mr-4"
                        }`}
                      >
                        <div className="text-xs font-extrabold text-[#5846f6] mb-1">
                          {isMentor ? "الأستاذ ألفا" : student.name}
                        </div>
                        {turn.text}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleContinueDialogue}
                  className="w-full rounded-xl bg-[#5846f6] py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#4937e6] transition"
                >
                  {editorUnlocked
                    ? "تم فتح محرر الأكواد — ابدأ الكتابة"
                    : activeLesson.dialogue[dialogueStep]?.speaker === "student"
                    ? `رد (${student.name}) / متابعة الحوار`
                    : "متابعة الحوار مع الأستاذ ألفا"}
                </button>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                  <div className="text-xs font-extrabold text-amber-900 mb-1">المطلوب تنفيذه:</div>
                  <div className="text-sm font-bold text-slate-900">{activeLesson.taskInstruction}</div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">editor.js</span>
                    <span className="font-bold text-slate-800">محرر الأكواد (JavaScript)</span>
                  </div>

                  <div dir="ltr" className="flex flex-wrap items-center gap-1.5">
                    {QUICK_INSERT_TOKENS.map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        disabled={!editorUnlocked}
                        onClick={() => handleInsertToken(tok)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-45"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>

                  <textarea
                    dir="ltr"
                    rows={7}
                    disabled={!editorUnlocked}
                    value={editorUnlocked ? codeText : "...أكمل الحوار أولاً لفتح محرر الأكواد"}
                    onChange={(e) => setCodeText(e.target.value)}
                    className="w-full rounded-2xl bg-[#070b14] p-4 text-left font-mono text-xs sm:text-sm text-emerald-400 focus:outline-none disabled:text-emerald-500/80"
                  />

                  <button
                    type="button"
                    disabled={!editorUnlocked}
                    onClick={handleRunLesson}
                    className="w-full rounded-xl bg-[#27384c] py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#1e2c3c] disabled:opacity-50 transition"
                  >
                    &gt;_ تشغيل وفحص الكود
                  </button>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">stdout</span>
                    <span className="font-bold text-slate-800">مخرجات التنفيذ (Console Output):</span>
                  </div>
                  <div dir="ltr" className="rounded-2xl bg-[#070b14] p-4 font-mono text-xs sm:text-sm text-slate-400 min-h-[4.5rem]">
                    <pre className="whitespace-pre-wrap break-words">{stdoutText}</pre>
                  </div>
                </div>
              </div>
            </section>
          )}

          {viewMode === "quiz" && (
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-bold text-[#5846f6]">
                    اختبار نهاية المستوى {activeLevel.levelNumber} • السؤال {quizIdx + 1} من{" "}
                    {activeLevel.quiz.length}
                  </span>
                  <h1 className="mt-1 text-lg font-extrabold text-slate-900">
                    {activeLevel.quiz[quizIdx].prompt}
                  </h1>
                </div>
                <RobotAccent size="sm" />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-2">
                  <textarea
                    dir="ltr"
                    rows={6}
                    value={quizAnswers[quizIdx] ?? ""}
                    onChange={(e) =>
                      setQuizAnswers((prev) => ({
                        ...prev,
                        [quizIdx]: e.target.value,
                      }))
                    }
                    placeholder="// Write your code..."
                    className="w-full rounded-2xl bg-[#070b14] p-4 text-left font-mono text-xs sm:text-sm text-emerald-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRunQuizItem(quizIdx)}
                    className="rounded-xl bg-[#27384c] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1e2c3c]"
                  >
                    &gt;_ تشغيل وفحص الكود
                  </button>
                </div>

                <div className="lg:col-span-5 rounded-2xl bg-[#070b14] p-4 font-mono text-xs sm:text-sm text-slate-300">
                  <pre className="whitespace-pre-wrap break-words">
                    {quizResults[quizIdx]?.printed ?? "// Ready to run code..."}
                  </pre>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={quizIdx === 0}
                    onClick={() => setQuizIdx((i) => Math.max(0, i - 1))}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
                  >
                    السابق
                  </button>
                  {quizIdx < activeLevel.quiz.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setQuizIdx((i) => Math.min(activeLevel.quiz.length - 1, i + 1))}
                      className="rounded-xl bg-[#5846f6] px-4 py-2 text-xs font-bold text-white hover:bg-[#4937e6]"
                    >
                      التالي
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmitQuiz}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      إنهاء وحساب الدرجة (من 10)
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {activeLevel.quiz.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setQuizIdx(i)}
                      className={`h-7 w-7 rounded-lg text-xs font-bold ${
                        i === quizIdx
                          ? "bg-[#5846f6] text-white"
                          : quizResults[i]?.passed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>

              {quizSummary && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs sm:text-sm font-bold text-indigo-950">
                  {quizSummary}
                </div>
              )}
            </section>
          )}

          {viewMode === "grad" && (
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
              <div className="lg:col-span-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-teal-700">مستوى مشروع التخرج</span>
                  <RobotAccent size="sm" />
                </div>
                <h1 className="text-xl font-extrabold text-slate-900">{gradProject.title}</h1>
                <p className="text-xs sm:text-sm text-slate-600">{gradProject.summary}</p>

                <div className="space-y-3">
                  {gradProject.dialogue.slice(0, gradDialogueStep).map((turn, i) => {
                    const isMentor = turn.speaker === "mentor";
                    return (
                      <div
                        key={i}
                        className={`rounded-2xl border p-4 text-sm leading-relaxed ${
                          isMentor
                            ? "border-teal-100 bg-teal-50/60 text-slate-800"
                            : "border-slate-200 bg-slate-50 text-slate-900 mr-4"
                        }`}
                      >
                        <div className="text-xs font-extrabold text-teal-800 mb-1">
                          {isMentor ? "الأستاذ ألفا" : student.name}
                        </div>
                        {turn.text}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (gradDialogueStep < gradProject.dialogue.length) {
                      setGradDialogueStep((s) => s + 1);
                    } else {
                      setGradUnlocked(true);
                    }
                  }}
                  className="w-full rounded-xl bg-teal-600 py-3 text-xs sm:text-sm font-bold text-white hover:bg-teal-700"
                >
                  {gradUnlocked
                    ? "تم فتح محرر مشروع التخرج"
                    : gradProject.dialogue[gradDialogueStep]?.speaker === "student"
                    ? `رد (${student.name}) / متابعة الحوار`
                    : "متابعة الحوار مع الأستاذ ألفا"}
                </button>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                  <div className="text-xs font-extrabold text-amber-900 mb-1">المطلوب تنفيذه:</div>
                  <div className="text-sm font-bold text-slate-900">{gradProject.starterPrompt}</div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">graduation.js</span>
                    <span className="font-bold text-slate-800">محرر مشروع التخرج</span>
                  </div>

                  <textarea
                    dir="ltr"
                    rows={7}
                    disabled={!gradUnlocked}
                    value={gradUnlocked ? student.gradCode : "...أكمل الحوار أولاً لفتح محرر الأكواد"}
                    onChange={async (e) => {
                      if (!store.activeCode) return;
                      const val = e.target.value;
                      const id = cleanCode(store.activeCode);
                      const updated: StudentProfile = {
                        ...student,
                        gradCode: val,
                      };
                      const nextStore: StoreData = {
                        ...store,
                        students: {
                          ...store.students,
                          [id]: updated,
                        },
                      };
                      setStore(nextStore);
                      persistLocalBackup(nextStore);
                      await dbUpdateStudent(updated);
                    }}
                    className="w-full rounded-2xl bg-[#070b14] p-4 text-left font-mono text-xs sm:text-sm text-emerald-400 focus:outline-none disabled:text-emerald-500/80"
                  />

                  <button
                    type="button"
                    disabled={!gradUnlocked}
                    onClick={() => {
                      const out = runUserSnippet(
                        student.gradCode,
                        gradProject.requiredSnippet,
                        gradProject.samplePrinted
                      );
                      setGradStdout(out.printed);
                    }}
                    className="w-full rounded-xl bg-[#27384c] py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#1e2c3c] disabled:opacity-50"
                  >
                    &gt;_ تشغيل وفحص الكود
                  </button>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">stdout</span>
                    <span className="font-bold text-slate-800">مخرجات التنفيذ (Console Output):</span>
                  </div>
                  <div dir="ltr" className="rounded-2xl bg-[#070b14] p-4 font-mono text-xs sm:text-sm text-slate-400 min-h-[4.5rem]">
                    <pre className="whitespace-pre-wrap break-words">{gradStdout}</pre>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      <footer className="py-5 px-4">
        <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white px-5 py-3 flex items-center justify-between">
          <span className="text-xs text-slate-600">
            منصة CODIO • تعلّم البرمجة خطوة بخطوة بوضوح وتطبيق عملي.
          </span>
          <button
            type="button"
            onClick={() => setShowVision(true)}
            className="rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8]"
          >
            رؤية المنصة
          </button>
        </div>
      </footer>

      {showVision && <VisionModal onClose={() => setShowVision(false)} />}
    </div>
  );
}
