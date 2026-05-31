// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('path');

const pagesToModify = [
  'src/app/admin/exams/[id]/edit/page.tsx',
  'src/app/admin/exams/[id]/monitor/page.tsx',
  'src/app/admin/exams/[id]/questions/page.tsx',
  'src/app/admin/exams/[id]/results/page.tsx',
  'src/app/teacher/exams/[id]/edit/page.tsx',
  'src/app/teacher/exams/[id]/monitor/page.tsx',
  'src/app/teacher/exams/[id]/questions/page.tsx',
  'src/app/teacher/exams/[id]/results/page.tsx',
];

for (const pagePath of pagesToModify) {
  const fullPath = path.resolve(pagePath);
  if (!fs.existsSync(fullPath)) continue;

  let content = fs.readFileSync(fullPath, 'utf8');

  // Check if ExamNav is already imported
  if (content.includes('ExamNav')) continue;

  // 1. Add import
  const importStatement = `import ExamNav from "@/components/exam/ExamNav";\n`;
  content = content.replace(/(import .*;\n)+/, (match) => match + importStatement);

  // 2. Determine basePath
  const roleMatch = pagePath.match(/src\/app\/(admin|teacher)\//);
  const basePath = roleMatch ? `/${roleMatch[1]}/exams` : '/admin/exams';

  // 3. Inject ExamNav below <main className="...">
  const mainRegex = /(<main className="[^"]*">)/;
  
  content = content.replace(mainRegex, (match) => {
    return match + `\n      <ExamNav examId={id} basePath="${basePath}" isInternal={exam.tipe_ujian === "internal"} />`;
  });

  // Make sure 'exam' variable is available. 
  // In monitor and results, 'exam' is already fetched.
  // In questions, 'exam' is already fetched.
  // In edit, 'exam' is already fetched.
  fs.writeFileSync(fullPath, content, 'utf8');
  console.log(`Modified: ${pagePath}`);
}
