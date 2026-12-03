const fs = require('fs');
const { createCanvas } = require('canvas');

const employees = [
  { name: 'Imani Okafor', role: 'Research Physicist', station: 'Quantum Lab', filename: 'portrait_imani_okafor.jpg' },
  { name: 'Jun Park', role: 'Infrastructure Engineer', station: 'Server Core B4', filename: 'portrait_jun_park.jpg' },
  { name: 'Mara Chen', role: 'Security Analyst', station: 'Control Room', filename: 'portrait_mara_chen.jpg' },
  { name: 'Sofia Alvarez', role: 'Medical Officer', station: 'Clinic', filename: 'portrait_sofia_alvarez.jpg' },
  { name: 'Niko Petrov', role: 'Network Administrator', station: 'Relay Bay', filename: 'portrait_niko_petrov.jpg' },
  { name: 'Priya Raman', role: 'Data Integrity Lead', station: 'Archive Room', filename: 'portrait_priya_raman.jpg' },
  { name: 'Luca Moretti', role: 'Facilities Technician', station: 'Thermal Plant', filename: 'portrait_luca_moretti.jpg' },
  { name: 'Hana Sato', role: 'Materials Scientist', station: 'Quantum Lab', filename: 'portrait_hana_sato.jpg' },
  { name: 'Omar Haddad', role: 'Shift Supervisor', station: 'Control Room', filename: 'portrait_omar_haddad.jpg' },
  { name: 'Greta Lind', role: 'Logistics Coordinator', station: 'Loading Bay', filename: 'portrait_greta_lind.jpg' },
  { name: 'Isaac Bell', role: 'Compliance Officer', station: 'Executive Wing', filename: 'portrait_isaac_bell.jpg' },
  { name: 'Noor Rahman', role: 'Biometric Researcher', station: 'Observation Lab', filename: 'portrait_noor_rahman.jpg' },
  { name: 'Elias Romero', role: 'Power Systems Engineer', station: 'Power Room', filename: 'portrait_elias_romero.jpg' },
  { name: 'Tess Morgan', role: 'Archive Specialist', station: 'Archive Room', filename: 'portrait_tess_morgan.jpg' },
  { name: 'Wei Lin', role: 'Communications Operator', station: 'Control Room', filename: 'portrait_wei_lin.jpg' },
  { name: 'Anika Bose', role: 'Data Technician', station: 'Server Core B4', filename: 'portrait_anika_bose.jpg' },
  { name: 'Mateo Silva', role: 'Safety Officer', station: 'Thermal Plant', filename: 'portrait_mateo_silva.jpg' },
  { name: 'Ruth Okoye', role: 'Cryogenics Engineer', station: 'Thermal Plant', filename: 'portrait_ruth_okoye.jpg' },
  { name: 'Caleb Wright', role: 'Research Assistant', station: 'Quantum Lab', filename: 'portrait_caleb_wright.jpg' },
  { name: 'Yara Haddad', role: 'Network Analyst', station: 'Relay Bay', filename: 'portrait_yara_haddad.jpg' },
  { name: 'Milan Kovac', role: 'Systems Operator', station: 'Control Room', filename: 'portrait_milan_kovac.jpg' },
  { name: 'Zoe Fischer', role: 'Medical Technician', station: 'Clinic', filename: 'portrait_zoe_fischer.jpg' },
  { name: 'Darius Cole', role: 'Security Guard', station: 'Perimeter Gate', filename: 'portrait_darius_cole.jpg' },
  { name: 'Linh Tran', role: 'Power Technician', station: 'Power Room', filename: 'portrait_linh_tran.jpg' },
  { name: 'Asha Ndlovu', role: 'Research Assistant', station: 'Observation Lab', filename: 'portrait_asha_ndlovu.jpg' },
  { name: 'Pavel Novak', role: 'Procurement Officer', station: 'Loading Bay', filename: 'portrait_pavel_novak.jpg' },
  { name: 'Mina Park', role: 'Records Clerk', station: 'Archive Room', filename: 'portrait_mina_park.jpg' },
  { name: 'Gabriel Costa', role: 'Field Engineer', station: 'Relay Bay', filename: 'portrait_gabriel_costa.jpg' },
  { name: 'Eve Sinclair', role: 'Quality Auditor', station: 'Executive Wing', filename: 'portrait_eve_sinclair.jpg' },
  { name: 'Samira Yusuf', role: 'Behavioral Scientist', station: 'Observation Lab', filename: 'portrait_samira_yusuf.jpg' },
  { name: 'Theo Anders', role: 'Maintenance Planner', station: 'Thermal Plant', filename: 'portrait_theo_anders.jpg' },
  { name: 'Yuki Tanaka', role: 'Database Engineer', station: 'Server Core B4', filename: 'portrait_yuki_tanaka.jpg' },
  { name: 'Amara Mensah', role: 'Shift Medic', station: 'Clinic', filename: 'portrait_amara_mensah.jpg' },
  { name: 'Rafael Costa', role: 'Logistics Technician', station: 'Loading Bay', filename: 'portrait_rafael_costa.jpg' },
  { name: 'Nell Brooks', role: 'Compliance Analyst', station: 'Executive Wing', filename: 'portrait_nell_brooks.jpg' },
  { name: 'Kofi Owusu', role: 'Research Technician', station: 'Quantum Lab', filename: 'portrait_kofi_owusu.jpg' },
  { name: 'Mira Jovanovic', role: 'Facilities Coordinator', station: 'Control Room', filename: 'portrait_mira_jovanovic.jpg' },
  { name: 'Ben Adler', role: 'Power Analyst', station: 'Power Room', filename: 'portrait_ben_adler.jpg' },
  { name: 'Leila Farouk', role: 'Archive Engineer', station: 'Archive Room', filename: 'portrait_leila_farouk.jpg' },
];

function randomFor(seed) {
  let value = seed | 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let result = Math.imul(value ^ (value >>> 15), value | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

employees.forEach((emp, index) => {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  
  // Use name hash for consistent but varied colors
  const seed = hashString(emp.name);
  const random = randomFor(seed);
  
  // Base grey-green background with slight variation
  const bgHue = 120 + Math.floor(random() * 20) - 10; // 110-130 (green range)
  const bgSat = 15 + Math.floor(random() * 10); // 15-25%
  const bgLight = 30 + Math.floor(random() * 15); // 30-45%
  ctx.fillStyle = `hsl(${bgHue}, ${bgSat}%, ${bgLight}%)`;
  ctx.fillRect(0, 0, 256, 256);
  
  // Subtle vignette
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 180);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  
  // Film grain
  for (let i = 0; i < 1500; i++) {
    const alpha = random() * 0.04;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillRect(random() * 256, random() * 256, 1, 1);
  }
  
  // Subtle "face" suggestion - oval shape in center
  const faceColor = `hsl(${30 + Math.floor(random() * 40)}, ${20 + Math.floor(random() * 20)}%, ${35 + Math.floor(random() * 25)}%)`;
  ctx.fillStyle = faceColor;
  ctx.beginPath();
  ctx.ellipse(128, 100, 50 + random() * 15, 60 + random() * 15, 0, 0, Math.PI * 2);
  ctx.fill();
  
  // Shoulders
  const uniformHue = 200 + Math.floor(random() * 40) - 20; // Blue-grey range
  const uniformSat = 10 + Math.floor(random() * 15);
  const uniformLight = 25 + Math.floor(random() * 20);
  ctx.fillStyle = `hsl(${uniformHue}, ${uniformSat}%, ${uniformLight}%)`;
  ctx.beginPath();
  ctx.moveTo(40, 256);
  ctx.quadraticCurveTo(40, 180, 128, 170);
  ctx.quadraticCurveTo(216, 180, 216, 256);
  ctx.closePath();
  ctx.fill();
  
  // Save
  const buffer = canvas.toBuffer('image/jpeg', { quality: 0.85 });
  fs.writeFileSync(`public/assets/${emp.filename}`, buffer);
  console.log(`Created ${emp.filename}`);
});

console.log('All 39 placeholder portraits generated.');