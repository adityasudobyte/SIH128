const DEV_DEFAULT_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw';

async function test() {
  const [herdsRes, animalsRes, reportsRes, outbreaksRes] = await Promise.all([
    fetch('http://localhost:5000/api/herds', { headers: { 'Authorization': 'Bearer ' + DEV_DEFAULT_TOKEN } }).then(r => r.json()),
    fetch('http://localhost:5000/api/animals', { headers: { 'Authorization': 'Bearer ' + DEV_DEFAULT_TOKEN } }).then(r => r.json()),
    fetch('http://localhost:5000/api/reports', { headers: { 'Authorization': 'Bearer ' + DEV_DEFAULT_TOKEN } }).then(r => r.json()),
    fetch('http://localhost:5000/api/outbreaks', { headers: { 'Authorization': 'Bearer ' + DEV_DEFAULT_TOKEN } }).then(r => r.json())
  ]);

  const hList = herdsRes.data || herdsRes;
  const aList = animalsRes.data || animalsRes;
  const rList = reportsRes.data || reportsRes;
  const obList = outbreaksRes.data || outbreaksRes;

  console.log('Outbreaks in DB:', obList);

  hList.forEach(h => {
    const hAnimals = aList.filter(a => a.herd_id === h.id);
    const hReports = rList.filter(r => r.herd_id === h.id || (r.animal_id && hAnimals.some(a => a.id === r.animal_id)));
    const activeCases = hReports.filter(r => (r.status || '').toLowerCase() !== 'resolved' && (r.status || '').toLowerCase() !== 'treated');
    
    // Check if herd location is in any outbreak cluster
    const inOutbreakCluster = obList.some(ob => {
      const matchVillage = ob.village && h.village && ob.village.toLowerCase().includes(h.village.toLowerCase());
      const matchBlock = ob.block && h.block && ob.block.toLowerCase().includes(h.block.toLowerCase());
      return matchVillage || matchBlock;
    });

    console.log(`Herd #${h.id} [${h.owner_name}, ${h.village}, ${h.block}]: ${hAnimals.length} animals, ${hReports.length} reports (${activeCases.length} active), inOutbreak=${inOutbreakCluster}`);
  });
}

test().catch(console.error);
