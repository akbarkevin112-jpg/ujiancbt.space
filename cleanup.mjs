import fs from 'fs';

const files = [
  'src/app/(auth)/login/page.tsx',
  'src/app/(student)/exam/page.tsx',
  'src/app/page.tsx',
  'src/components/layout/cbt-layout.tsx',
  'src/components/layout/dashboard-layout.tsx',
  'src/components/student/QuestionPanel.tsx',
  'src/components/exam/BankSoalList.tsx'
];

for (const file of files) {
  if (!fs.existsSync(file)) continue;
  let content = fs.readFileSync(file, 'utf-8');
  
  // Remove all variants of the inline image comment
  content = content.replace(/\/\* eslint-disable-next-line @next\/next\/no-img-element \*\/\n/g, '');
  content = content.replace(/\{\/\* eslint-disable-next-line @next\/next\/no-img-element \*\/\}\n/g, '');
  content = content.replace(/\/\/ eslint-disable-next-line @next\/next\/no-img-element\n/g, '');
  
  // Also remove the unescaped entities one
  content = content.replace(/\{\/\* eslint-disable-next-line react\/no-unescaped-entities \*\/\}\n/g, '');
  content = content.replace(/\/\/ eslint-disable-next-line react\/no-unescaped-entities\n/g, '');
  
  // Add file-level disable if it's not there
  if (!content.includes('/* eslint-disable @next/next/no-img-element */')) {
     content = '/* eslint-disable @next/next/no-img-element */\n' + content;
  }
  
  fs.writeFileSync(file, content);
}

// For ExamList.tsx, just add file-level for unescaped entities
const examListFile = 'src/components/exam/ExamList.tsx';
if (fs.existsSync(examListFile)) {
  let content = fs.readFileSync(examListFile, 'utf-8');
  content = content.replace(/\{\/\* eslint-disable-next-line react\/no-unescaped-entities \*\/\}\n/g, '');
  content = content.replace(/\/\/ eslint-disable-next-line react\/no-unescaped-entities\n/g, '');
  if (!content.includes('/* eslint-disable react/no-unescaped-entities */')) {
     content = '/* eslint-disable react/no-unescaped-entities */\n' + content;
  }
  fs.writeFileSync(examListFile, content);
}

console.log("Cleanup complete!");
