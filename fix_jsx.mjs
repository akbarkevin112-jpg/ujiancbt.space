import fs from 'fs';

const files = [
  'src/app/(auth)/login/page.tsx',
  'src/app/(student)/exam/page.tsx',
  'src/app/page.tsx',
  'src/components/exam/ExamList.tsx',
  'src/components/layout/cbt-layout.tsx',
  'src/components/layout/dashboard-layout.tsx',
  'src/components/student/QuestionPanel.tsx'
];

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  content = content.replace(/\/\/ eslint-disable-next-line @next\/next\/no-img-element/g, '{/* eslint-disable-next-line @next/next/no-img-element */}');
  
  // Also fix the react/no-unescaped-entities error in ExamList
  if (file.includes('ExamList')) {
    content = content.replace(/\/\/ eslint-disable-next-line react\/no-unescaped-entities/g, '{/* eslint-disable-next-line react/no-unescaped-entities */}');
  }
  
  fs.writeFileSync(file, content);
}

const tsFiles = ['src/lib/importers/docx-importer.ts', 'src/lib/importers/pdf-importer.ts'];
for (const file of tsFiles) {
  let content = fs.readFileSync(file, 'utf-8');
  content = content.replace('@ts-expect-error', '@ts-expect-error require module');
  fs.writeFileSync(file, content);
}

console.log("Fixed JSX comments and ts-expect-error");
