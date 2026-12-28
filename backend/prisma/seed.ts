/**
 * Idempotent seed script for the Dhrubik BCS Preliminary Exam Platform.
 *
 *   npx prisma db seed        (or: npm run db:seed)
 *
 * What it does (safe to run repeatedly — every write is an upsert):
 *   1. Imports the 50 official MCQs from MARKORA_BCS_50_MCQ_Dataset.csv
 *      (auto-detects CSV/TSV, strips the UTF-8 BOM, preserves Bangla text).
 *   2. Adds 50 clearly marked BCS-style placeholder MCQs (isPlaceholder: true)
 *      so the 100-question Full Mock works out of the box.
 *   3. Seeds the default ExamConfig rows.
 *   4. Seeds 3 test accounts: Free user, Pro user, Admin.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient, AnswerOption, ExamMode, PaymentMethod, Role } from "@prisma/client";
import bcrypt from "bcrypt";
import { loadDataset } from "../src/lib/csv";

const prisma = new PrismaClient();

// Run from the backend folder, the repo root, or a deployed checkout: use the first CSV that exists.
const DATASET_CANDIDATES = [
  resolve(process.cwd(), "../MARKORA_BCS_50_MCQ_Dataset.csv"),
  resolve(process.cwd(), "MARKORA_BCS_50_MCQ_Dataset.csv"),
  resolve(__dirname, "../../MARKORA_BCS_50_MCQ_Dataset.csv"),
  resolve(__dirname, "../../../MARKORA_BCS_50_MCQ_Dataset.csv"),
];
const DEFAULT_DATASET_PATH = DATASET_CANDIDATES.find((p) => existsSync(p)) ?? DATASET_CANDIDATES[0];
const DATASET_PATH = process.env.DATASET_PATH || DEFAULT_DATASET_PATH;
const SEED_PASSWORD = process.env.SEED_PASSWORD || "Password123!";

// ── Placeholder questions ─────────────────────────────────────────────────────
// 50 extra BCS-style MCQs so the 100-question Full Mock works out of the box.
// They are flagged with isPlaceholder = true and use externalIds "PH-001"…"PH-050"
// so the seed stays idempotent. Admins can replace them from /admin.

type PlaceholderRow = [
  id: string,
  subject: string,
  topic: string,
  question: string,
  a: string,
  b: string,
  c: string,
  d: string,
  correct: AnswerOption,
  explanation: string,
];

const EN = " (Placeholder sample question.)";
const BN = " (নমুনা প্রশ্ন — placeholder।)";

const PLACEHOLDERS: PlaceholderRow[] = [
  ["PH-001", "Bangla Language & Literature", "Grammar", "‘সংবাদ’ শব্দের সন্ধি বিচ্ছেদ কোনটি?", "সং + বাদ", "সম্ + বাদ", "স + অবাদ", "সম + বাদ", "B", "সম্ + বাদ = সংবাদ" + BN],
  ["PH-002", "Bangla Language & Literature", "Grammar", "‘ঢাকের কাঠি’ বাগধারার অর্থ কী?", "প্রচণ্ড ব্যস্ততা", "নৈরাজ্যের রাজত্ব", "সাম্যাবস্থা", "অতিথি আপ্যায়ন", "B", "‘ঢাকের কাঠি’ বলতে অরাজক বিশৃঙ্খল অবস্থা বোঝায়" + BN],
  ["PH-003", "Bangla Language & Literature", "Literature", "‘সনেট’ কাব্যগ্রন্থের রচয়িতা কে?", "কাজী নজরুল ইসলাম", "রবীন্দ্রনাথ ঠাকুর", "জসীমউদ্‌দীন", "সুকান্ত ভট্টাচার্য", "B", "রবীন্দ্রনাথ ঠাকুর ‘সনেট’ কাব্যগ্রন্থটি রচনা করেন" + BN],
  ["PH-004", "Bangla Language & Literature", "Literature", "‘আবোল তাবোল’ কার রচনা?", "উপেন্দ্রকিশোর রায়", "সুকুমার রায়", "সত্যেন্দ্রনাথ দত্ত", "মুহম্মদ ওয়াজেদ আলী", "B", "নির্বোধ কবিতা সুকুমার রায়ের রচনা" + BN],
  ["PH-005", "Bangla Language & Literature", "Literature", "‘বিষাদ সিন্ধু’ কার রচনা?", "মীর মশাররফ হোসেন", "কায়কোবাদ", "ইসমাইল হোসেন সিরাজী", "নবীনচন্দ্র সেন", "A", "মীর মশাররফ হোসেন কর্তৃক রচিত একটি কাব্য" + BN],

  ["PH-006", "English Language & Literature", "Grammar", "Choose the correct sentence.", "She do not like coffee.", "She does not like coffee.", "She not like coffee.", "She don't likes coffee.", "B", "Third-person singular takes 'does not' + base verb." + EN],
  ["PH-007", "English Language & Literature", "Vocabulary", "What is the antonym of ‘scarce’?", "Rare", "Plentiful", "Limited", "Sparse", "B", "Scarce means rare; plentiful is the opposite." + EN],
  ["PH-008", "English Language & Literature", "Vocabulary", "What is the plural of ‘child’?", "Childs", "Childes", "Children", "Childrens", "C", "'Children' is an irregular plural." + EN],
  ["PH-009", "English Language & Literature", "Literature", "Who wrote ‘Pride and Prejudice’?", "Jane Austen", "Charlotte Brontë", "Emily Dickinson", "George Eliot", "A", "Jane Austen published it in 1813." + EN],
  ["PH-010", "English Language & Literature", "Grammar", "Fill in the blank: He has been working here ___ 2015.", "for", "since", "from", "by", "B", "'Since' is used with a point in time." + EN],

  ["PH-011", "Bangladesh Affairs", "Culture", "বাংলাদেশের জাতীয় সংগীতের রচয়িতা কে?", "কাজী নজরুল ইসলাম", "রবীন্দ্রনাথ ঠাকুর", "দ্বিজেন্দ্রলাল রায়", "অতুলপ্রসাদ সেন", "B", "জাতীয় সংগীত ‘আমার সোনার বাংলা’ রবীন্দ্রনাথ ঠাকুরের রচনা" + BN],
  ["PH-012", "Bangladesh Affairs", "Economy", "বাংলাদেশের কেন্দ্রীয় ব্যাংকের নাম কী?", "বাংলাদেশ ব্যাংক", "সোনালী ব্যাংক", "জনতা ব্যাংক", "গ্রামীণ ব্যাংক", "A", "বাংলাদেশ ব্যাংক দেশের কেন্দ্রীয় ব্যাংক" + BN],
  ["PH-013", "Bangladesh Affairs", "History", "ঐতিহাসিক ৬ দফা কবে ঘোষিত হয়?", "১৯৫৪ সালে", "১৯৬৬ সালে", "১৯৬৯ সালে", "১৯৭০ সালে", "B", "৬ দফা ১৯৬৬ সালে ঘোষিত হয়" + BN],
  ["PH-014", "Bangladesh Affairs", "Geography", "ঢাকা শহর কোন নদীর তীরে অবস্থিত?", "পদ্মা", "মেঘনা", "বুড়িগঙ্গা", "শীতলক্ষ্যা", "C", "ঢাকা বুড়িগঙ্গা নদীর তীরে অবস্থিত" + BN],
  ["PH-015", "Bangladesh Affairs", "Culture", "বাংলাদেশের জাতীয় পাখি কোনটি?", "ময়না", "কোকিল", "দোয়েল", "শালিক", "C", "দোয়েল বাংলাদেশের জাতীয় পাখি" + BN],

  ["PH-016", "International Affairs", "Organisations", "Where is the headquarters of UNESCO?", "Paris", "Geneva", "New York", "London", "A", "UNESCO is headquartered in Paris." + EN],
  ["PH-017", "International Affairs", "Organisations", "How many permanent members does the UN Security Council have?", "10", "15", "5", "7", "C", "China, France, Russia, the UK and the USA are the five permanent members." + EN],
  ["PH-018", "International Affairs", "World", "Which is the largest country in the world by area?", "Canada", "China", "Russia", "United States", "C", "Russia covers about 17 million square kilometres." + EN],
  ["PH-019", "International Affairs", "World", "Which country is known as the Land of the Rising Sun?", "China", "Japan", "Thailand", "South Korea", "B", "Japan is called the Land of the Rising Sun." + EN],
  ["PH-020", "International Affairs", "Organisations", "In which year was SAARC founded?", "1985", "1947", "1980", "1971", "A", "SAARC was founded on 8 December 1985 in Dhaka." + EN],

  ["PH-021", "Geography, Environment & Disaster", "Geography", "Which is the largest continent by area?", "Africa", "Europe", "Asia", "North America", "C", "Asia is the largest continent." + EN],
  ["PH-022", "Geography, Environment & Disaster", "Geography", "What is the capital of Nepal?", "Thimphu", "Colombo", "Kathmandu", "Dhaka", "C", "Kathmandu is the capital of Nepal." + EN],
  ["PH-023", "Geography, Environment & Disaster", "Environment", "Which layer of the atmosphere contains the ozone layer?", "Troposphere", "Stratosphere", "Mesosphere", "Thermosphere", "B", "The ozone layer lies in the stratosphere." + EN],
  ["PH-024", "Geography, Environment & Disaster", "Disaster", "Which scale is used to measure the magnitude of an earthquake?", "Beaufort scale", "Richter scale", "Kelvin scale", "Celsius scale", "B", "The Richter scale measures earthquake magnitude." + EN],
  ["PH-025", "Geography, Environment & Disaster", "Geography", "Which is the highest mountain peak in the world?", "K2", "Mount Everest", "Kangchenjunga", "Makalu", "B", "Mount Everest is 8,848.86 metres high." + EN],

  ["PH-026", "General Science", "Chemistry", "What is the chemical symbol of gold?", "Ag", "Au", "Gd", "Go", "B", "Gold's symbol is Au, from the Latin 'aurum'." + EN],
  ["PH-027", "General Science", "Chemistry", "What is the chemical formula of common salt?", "NaCl", "KCl", "CaCl2", "NaOH", "A", "Common salt is sodium chloride, NaCl." + EN],
  ["PH-028", "General Science", "Biology", "Which organ pumps blood around the human body?", "Liver", "Lungs", "Heart", "Kidney", "C", "The heart pumps blood through the vessels." + EN],
  ["PH-029", "General Science", "Physics", "What is the approximate speed of light in a vacuum?", "3,000 km/s", "30,000 km/s", "300,000 km/s", "3,000,000 km/s", "C", "Light travels at about 300,000 km per second." + EN],
  ["PH-030", "General Science", "Chemistry", "What is the pH of pure water?", "0", "5", "7", "14", "C", "Pure water is neutral with a pH of 7." + EN],

  ["PH-031", "Computer & ICT", "Internet", "What does URL stand for?", "United Resource Locator", "Uniform Resource Locator", "Universal Reference Link", "Uniform Remote Link", "B", "A URL is a Uniform Resource Locator." + EN],
  ["PH-032", "Computer & ICT", "Hardware", "What does CPU stand for?", "Central Program Unit", "Central Processing Unit", "Computer Personal Unit", "Central Power Unit", "B", "The CPU is the Central Processing Unit." + EN],
  ["PH-033", "Computer & ICT", "Basics", "Which company developed the Windows operating system?", "Apple", "IBM", "Microsoft", "Google", "C", "Windows is developed by Microsoft." + EN],
  ["PH-034", "Computer & ICT", "Numbers", "What is the binary representation of the decimal number 5?", "100", "110", "101", "111", "C", "4 + 1 = 5, so binary 101." + EN],
  ["PH-035", "Computer & ICT", "Memory", "What does ROM stand for?", "Random Output Memory", "Read Only Memory", "Run Online Mode", "Read Online Memory", "B", "ROM is Read Only Memory." + EN],

  ["PH-036", "Mathematical Reasoning", "Percentage", "What is 25% of 80?", "20", "25", "15", "40", "A", "80 × 25 ÷ 100 = 20." + EN],
  ["PH-037", "Mathematical Reasoning", "Algebra", "If x + 3 = 10, what is x?", "5", "13", "6", "7", "D", "x = 10 − 3 = 7." + EN],
  ["PH-038", "Mathematical Reasoning", "Average", "What is the average of 5, 10, 15 and 20?", "10", "12.5", "15", "50", "B", "50 ÷ 4 = 12.5." + EN],
  ["PH-039", "Mathematical Reasoning", "Geometry", "How many sides does a hexagon have?", "5", "8", "6", "7", "C", "A hexagon has six sides." + EN],
  ["PH-040", "Mathematical Reasoning", "Speed", "A train travels 150 km in 2 hours. What is its speed?", "70 km/h", "75 km/h", "80 km/h", "60 km/h", "B", "150 ÷ 2 = 75 km/h." + EN],

  ["PH-041", "Mental Ability", "Series", "3, 6, 9, 12, ?", "14", "15", "18", "16", "B", "Each number increases by 3." + EN],
  ["PH-042", "Mental Ability", "Series", "100, 90, 80, 70, ?", "50", "55", "60", "65", "C", "Each number decreases by 10." + EN],
  ["PH-043", "Mental Ability", "Analogy", "Doctor is to hospital as teacher is to ?", "Office", "Court", "Field", "School", "D", "A teacher works in a school." + EN],
  ["PH-044", "Mental Ability", "Odd one", "Which is the odd one out?", "Padma", "Meghna", "Everest", "Jamuna", "C", "Everest is a mountain; the others are rivers." + EN],
  ["PH-045", "Mental Ability", "Direction", "You face east and turn left. Which way do you face?", "North", "South", "West", "East", "A", "Left of east is north." + EN],

  ["PH-046", "Ethics & Good Governance", "Governance", "Which measure most effectively reduces corruption?", "Secrecy in decisions", "Transparency and accountability", "Favouritism in recruitment", "Delayed decisions", "B", "Open, accountable systems make corruption harder to hide." + EN],
  ["PH-047", "Ethics & Good Governance", "Governance", "What does whistleblowing mean?", "Reporting wrongdoing within an organisation", "Leaking state secrets for profit", "Ignoring misconduct", "Rewarding loyal staff", "A", "A whistleblower exposes improper conduct." + EN],
  ["PH-048", "Ethics & Good Governance", "Ethics", "What is a conflict of interest?", "A disagreement between two offices", "A shortage of public funds", "A clash between two laws", "Personal interest interfering with public duty", "D", "It arises when private gain could shape an official decision." + EN],
  ["PH-049", "Ethics & Good Governance", "Governance", "Which body in Bangladesh is tasked with fighting corruption?", "Bangladesh Bank", "Anti-Corruption Commission", "Election Commission", "Civil Service Commission", "B", "The Anti-Corruption Commission investigates corruption." + EN],
  ["PH-050", "Ethics & Good Governance", "Ethics", "What does empathy mean?", "Strict obedience to rules", "Winning an argument", "Understanding others' feelings", "Punishing wrongdoing", "C", "Empathy is the ability to understand another person's feelings." + EN],
];

// ── Seed steps ────────────────────────────────────────────────────────────────

async function ensureSubject(name: string) {
  return prisma.subject.upsert({ where: { name }, update: {}, create: { name } });
}

async function ensureTopic(subjectId: string, name: string) {
  return prisma.topic.upsert({
    where: { subjectId_name: { subjectId, name } },
    update: {},
    create: { subjectId, name },
  });
}

async function seedQuestions() {
  const rows = loadDataset(DATASET_PATH);
  let imported = 0;

  for (const row of rows) {
    const subject = await ensureSubject(row.subject);
    const topic = await ensureTopic(subject.id, row.topic);
    await prisma.question.upsert({
      where: { externalId: row.id },
      update: {
        subjectId: subject.id,
        topicId: topic.id,
        question: row.question,
        optionA: row.option_a,
        optionB: row.option_b,
        optionC: row.option_c,
        optionD: row.option_d,
        correctAnswer: row.correct_answer as AnswerOption,
        explanation: row.explanation,
        isPlaceholder: false,
      },
      create: {
        externalId: row.id,
        subjectId: subject.id,
        topicId: topic.id,
        question: row.question,
        optionA: row.option_a,
        optionB: row.option_b,
        optionC: row.option_c,
        optionD: row.option_d,
        correctAnswer: row.correct_answer as AnswerOption,
        explanation: row.explanation,
        isPlaceholder: false,
      },
    });
    imported++;
  }

  let placeholders = 0;
  for (const [id, subjectName, topicName, question, a, b, c, d, correct, explanation] of PLACEHOLDERS) {
    const subject = await ensureSubject(subjectName);
    const topic = await ensureTopic(subject.id, topicName);
    await prisma.question.upsert({
      where: { externalId: id },
      update: {
        subjectId: subject.id,
        topicId: topic.id,
        question,
        optionA: a,
        optionB: b,
        optionC: c,
        optionD: d,
        correctAnswer: correct,
        explanation,
        isPlaceholder: true,
      },
      create: {
        externalId: id,
        subjectId: subject.id,
        topicId: topic.id,
        question,
        optionA: a,
        optionB: b,
        optionC: c,
        optionD: d,
        correctAnswer: correct,
        explanation,
        isPlaceholder: true,
      },
    });
    placeholders++;
  }

  console.log(`  ✓ Questions: ${imported} official imported, ${placeholders} placeholders seeded`);
}

async function seedExamConfigs() {
  const configs = [
    // The Full Mock is a Pro feature; Quick Run stays in the Free daily allowance.
    { mode: ExamMode.FULL_MOCK, questionCount: 100, durationMinutes: 60, freeAccess: false },
    { mode: ExamMode.QUICK_RUN, questionCount: 50, durationMinutes: 30, freeAccess: true },
  ];
  for (const { mode, questionCount, durationMinutes, freeAccess } of configs) {
    await prisma.examConfig.upsert({
      where: { mode },
      update: { freeAccess },
      create: {
        mode,
        questionCount,
        durationMinutes,
        marksCorrect: 1.0,
        marksWrong: -0.5,
        passPercentage: 40,
        freeDailyLimit: 1,
        freeAccess,
      },
    });
  }
  console.log("  ✓ Exam configs: FULL_MOCK (100Q / 60m, Pro only), QUICK_RUN (50Q / 30m, Free allowed)");
}

async function seedUsers() {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const free = await prisma.user.upsert({
    where: { email: "free@dhrubik.test" },
    update: { passwordHash },
    create: { name: "Free User", email: "free@dhrubik.test", passwordHash, role: Role.USER, targetBcsBatch: "47th BCS" },
  });

  const pro = await prisma.user.upsert({
    where: { email: "pro@dhrubik.test" },
    update: { passwordHash },
    create: { name: "Pro User", email: "pro@dhrubik.test", passwordHash, role: Role.USER, targetBcsBatch: "47th BCS" },
  });
  await prisma.subscription.upsert({
    where: { userId: pro.id },
    update: {},
    create: {
      userId: pro.id,
      plan: "PRO",
      status: "ACTIVE",
      startDate: now,
      expiryDate: in30Days,
      paymentRef: `SEED-PRO-${pro.id.slice(-8).toUpperCase()}`,
      paymentMethod: PaymentMethod.SIMULATED_BKASH,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: "admin@dhrubik.test" },
    update: { passwordHash, role: Role.ADMIN },
    create: { name: "Admin", email: "admin@dhrubik.test", passwordHash, role: Role.ADMIN, targetBcsBatch: "47th BCS" },
  });

  console.log(`  ✓ Users: ${free.email} (FREE), ${pro.email} (PRO), ${admin.email} (ADMIN)`);
}

async function main() {
  console.log(`Seeding database…\n  dataset: ${DATASET_PATH}`);
  await seedQuestions();
  await seedExamConfigs();
  await seedUsers();
  const counts = {
    subjects: await prisma.subject.count(),
    topics: await prisma.topic.count(),
    questions: await prisma.question.count(),
    official: await prisma.question.count({ where: { isPlaceholder: false } }),
    placeholders: await prisma.question.count({ where: { isPlaceholder: true } }),
  };
  console.log("\nSeed complete:", counts);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
