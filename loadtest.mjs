import { spawn, exec } from 'child_process';

console.log("Memulai Next.js server di port 3000...");
const server = spawn('npm', ['run', 'start'], { stdio: 'ignore', shell: true });

// Tunggu 5 detik agar server siap, lalu jalankan autocannon
setTimeout(() => {
  console.log("Server siap. Memulai Load Testing dengan 100 koneksi serentak selama 10 detik...");
  exec('npx autocannon -c 100 -d 10 http://localhost:3000/login', (err, stdout, stderr) => {
    console.log("================ HASIL LOAD TESTING ================\n");
    console.log(stdout);
    if (stderr) {
      console.error("Error:", stderr);
    }
    console.log("====================================================\n");
    console.log("Mematikan server...");
    
    // Windows: taskkill untuk membunuh seluruh proses turunannya (node server)
    exec(`taskkill /pid ${server.pid} /t /f`, () => {
      process.exit(0);
    });
  });
}, 5000);
