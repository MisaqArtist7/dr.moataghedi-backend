import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';

const envFiles =
  process.env.NODE_ENV === 'production'
    ? ['.env.production', '.env']
    : ['.env.local', '.env'];

for (const file of envFiles) {
  try {
    process.loadEnvFile(file);
    break;
  } catch {
    // Fallback to next env file
  }
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not defined in environment variables');
}

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const ASSISTANT_TOPICS = [
  {
    title: 'هزینه جراحی بینی چقدر است و چطور محاسبه می‌شود؟',
    category: 'هزینه‌ها',
    answer:
      'هزینه دقیق جراحی بینی پس از معاینه حضوری یا بررسی عکس‌ها مشخص می‌شود؛ زیرا به نوع بینی (استخوانی، گوشتی یا ترکیبی)، نیاز به اصلاح انحراف تیغه (سپتورینوپلاستی) و سابقه جراحی قبلی (عمل ترمیمی) بستگی دارد. هزینه نهایی شامل دستمزد جراح، هزینه کلینیک/بیمارستان و بیهوشی است و در جلسه مشاوره به‌صورت شفاف اعلام می‌شود.',
    ctaLabel: 'رزرو نوبت مشاوره',
    ctaUrl: '/consultation',
    sortOrder: 1,
  },
  {
    title: 'تفاوت بینی طبیعی، نیمه‌فانتزی و سپتورینوپلاستی چیست؟',
    category: 'سبک‌های جراحی',
    answer:
      'در سبک طبیعی قوس پشت بینی بسیار ملایم یا صاف است و نوک بینی در زاویه استاندارد و هماهنگ با چهره فرم داده می‌شود. در سبک نیمه‌فانتزی قوس ظریف‌تر و نوک بینی کمی بالاتر و جمع‌تر است. سپتورینوپلاستی علاوه بر زیبایی ظاهری، انحراف تیغه بینی و مشکلات تنفسی را نیز هم‌زمان برطرف می‌کند.',
    ctaLabel: 'مشاهده گالری قبل و بعد',
    ctaUrl: '/gallery',
    sortOrder: 2,
  },
  {
    title: 'دوران نقاهت بعد از عمل بینی چند روز است؟',
    category: 'دوران نقاهت',
    answer:
      'اسپلینت (گچ) بینی معمولاً ۷ روز پس از عمل برداشته می‌شود و بیشتر کبودی و تورم اولیه طی ۱۰ تا ۱۴ روز کاهش می‌یابد. بازگشت به کارهای اداری سبک معمولاً بعد از ۷ تا ۱۰ روز ممکن است، اما فروکش کامل ورم (به‌خصوص در بینی‌های گوشتی) بین ۶ ماه تا ۱ سال زمان می‌برد.',
    ctaLabel: 'مشاهده مراحل عمل',
    ctaUrl: '/steps',
    sortOrder: 3,
  },
  {
    title: 'آیا نتیجه عمل روی بینی گوشتی ماندگار است و برگشت ندارد؟',
    category: 'انواع بینی',
    answer:
      'با تکنیک‌های مدرن تقویت غضروفی (استفاده از غضروف تیغه بینی برای استحکام نوک بینی)، افتادگی یا برگشت فرم در بینی‌های گوشتی به حداقل می‌رسد. تنها تفاوت بینی گوشتی با استخوانی، ضخامت بیشتر پوست است که باعث می‌شود کاهش ورم نهایی کمی زمان‌برتر باشد.',
    ctaLabel: 'دیدن نمونه‌کارهای بینی گوشتی',
    ctaUrl: '/gallery',
    sortOrder: 4,
  },
  {
    title: 'برای مشاوره آنلاین چه عکس‌هایی باید ارسال کنم؟',
    category: 'مشاوره و نوبت',
    answer:
      'برای ارزیابی دقیق در مشاوره آنلاین، ارسال ۴ زاویه استاندارد در نور مناسب و بدون فیلتر پیشنهاد می‌شود: تمام‌رخ (روبه‌رو)، نیم‌رخ راست، نیم‌رخ چپ و نمای از پایین (زیر بینی). البته در مشاوره حضوری، ارسال عکس کاملاً اختیاری است و معاینه دقیق در مطب انجام می‌شود.',
    ctaLabel: 'ثبت درخواست مشاوره',
    ctaUrl: '/consultation',
    sortOrder: 5,
  },
  {
    title: 'حداقل سن مناسب برای انجام جراحی زیبایی بینی چقدر است؟',
    category: 'شرایط عمل',
    answer:
      'به‌طور معمول پس از تکمیل رشد استخوانی و غضروفی صورت (حدود ۱۷ سالگی در خانم‌ها و ۱۸ سالگی در آقایان) امکان انجام جراحی بینی وجود دارد. در موارد خاص و تشخیص پزشک، بررسی دقیق‌تر در جلسه معاینه انجام می‌گیرد.',
    ctaLabel: 'رزرو نوبت معاینه',
    ctaUrl: '/consultation',
    sortOrder: 6,
  },
  {
    title: 'شرایط جراحی بینی ترمیمی (عمل مجدد) چگونه است؟',
    category: 'عمل ترمیمی',
    answer:
      'برای انجام جراحی ترمیمی لازم است حداقل ۱۲ ماه از عمل قبلی گذشته باشد تا بافت‌ها نرم شده و ورم قبلی کاملاً فروکش کرده باشد. در جلسه مشاوره، وضعیت غضروف‌ها، راه تنفسی و ساختار بینی به‌دقت بررسی شده و بهترین برنامه درمانی به شما پیشنهاد می‌شود.',
    ctaLabel: 'درخواست مشاوره ترمیمی',
    ctaUrl: '/consultation',
    sortOrder: 7,
  },
];

async function main() {
  let created = 0;
  let skipped = 0;

  for (const topic of ASSISTANT_TOPICS) {
    const existing = await prisma.assistantTopic.findFirst({
      where: { title: topic.title },
    });

    if (existing) {
      skipped++;
      continue;
    }

    await prisma.assistantTopic.create({
      data: {
        ...topic,
        isActive: true,
      },
    });
    created++;
  }

  console.log(
    `Assistant topics seed completed: ${created} created, ${skipped} already existed.`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
  await pool.end();
}
