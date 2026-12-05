export function buildTailoredCVForJob(masterCV, job) {
  const safeName = (masterCV?.fullName || 'Candidat').replace(/\s+/g, '_');
  const safeCompany = job.company.replace(/[^a-zA-Z0-9]+/g, '_');
  const keywordsAdded = job.matchedSkills.slice(0, 5);

  const naturalSummary = `Dezvoltator ${job.level.toLowerCase()} cu experiență practică în ${keywordsAdded.slice(0, 3).join(', ')}, orientat spre aplicații rapide și ușor de folosit pe mobil. În internship-ul de la NordicSoft și proiectele personale (${masterCV?.projects?.[0]?.name?.split('—')[0]?.trim() || 'aplicații web'}), am livrat funcționalități folosite real și am redus fricțiunea în fluxurile de utilizator — exact direcția rolului de ${job.title} la ${job.company}.`;

  const rawAtsSummary = `Candidat motivat și orientat spre rezultate pentru poziția ${job.title} la ${job.company}, valorificând competențe avansate în ${keywordsAdded.join(', ')} pentru a livra soluții inovatoare de înaltă performanță și sinergie tehnică.`;

  const adaptedHighlights = [
    {
      id: `${job.id}_hl_1`,
      section: 'Experiență • NordicSoft Cluj',
      naturalText: `Am dezvoltat 12 componente React reutilizabile cu Tailwind CSS și am simplificat onboarding-ul pe mobil, reducând abandonul cu 18% — experiență direct aplicabilă pentru ${job.company}.`,
      rawAtsText: `Am orchestrat dezvoltarea de componente ${keywordsAdded[0] || 'React'} de ultimă generație optimizând fluxurile UI/UX cu 18% conform celor mai bune practici din industrie.`,
      addedKeywords: keywordsAdded.slice(0, 2),
    },
    {
      id: `${job.id}_hl_2`,
      section: `Proiect • ${masterCV?.projects?.[0]?.name || 'CampusFlow'}`,
      naturalText: `Am construit interfața web mobile-first și integrarea ${keywordsAdded[2] || 'REST API'} pentru peste 320 de studenți activi, scăzând timpul de verificare a orarului cu 60%.`,
      rawAtsText: `Am implementat o soluție scalabilă folosind ${keywordsAdded.slice(0, 3).join(', ')} care a crescut eficiența operațională cu 60% pentru 320+ utilizatori finali.`,
      addedKeywords: keywordsAdded.slice(2, 4),
    },
    {
      id: `${job.id}_hl_3`,
      section: 'Coordonare • OSUT UTCN',
      naturalText: `Am coordonat o echipă de 4 studenți pe Git și review de cod pentru platforma de înscrieri (650+ participanți, zero downtime în timpul evenimentului).`,
      rawAtsText: `Am condus inițiative cross-funcționale în echipă Agile livrând infrastructură web cu 100% disponibilitate pentru 650+ utilizatori.`,
      addedKeywords: [keywordsAdded[4] || 'Git'],
    },
  ];

  const afterScore = Math.min(98, job.matchScore + (job.matchScore >= 90 ? 4 : 7));

  return {
    jobId: job.id,
    jobTitle: job.title,
    company: job.company,
    platform: job.platform,
    channel: job.channel,
    applyTarget: job.applyTarget,
    fileName: `CV_${safeName}_${safeCompany}.pdf`,
    beforeScore: job.matchScore,
    afterScore,
    naturalMode: true,
    naturalScore: 96,
    aiClichéCount: 0,
    atsSafe: true,
    naturalSummary,
    rawAtsSummary,
    adaptedHighlights,
    emphasizedSkills: [...new Set([...job.matchedSkills, ...(masterCV?.skills || [])])].slice(0, 10),
    keywordsAdded,
    changesLog: [
      `Rezumat rescris pe ton natural pentru rolul de ${job.title}`,
      `Reordonate proiectele cu impact măsurabil în ${keywordsAdded.slice(0, 2).join(' și ')}`,
      `Eliminate formulările clișeice AI, păstrând structura pe o coloană ATS-safe`,
    ],
    coverMessage: `Bună echipa ${job.company},\n\nV-am văzut anunțul pentru ${job.title} pe ${job.platform} și mi-a atras atenția focusul pe produs curat și rapid. Sunt student în anul III la UTCN și am lucrat deja cu ${keywordsAdded.slice(0, 3).join(', ')} atât în internship, cât și în proiecte folosite de peste 300 de colegi.\n\nAtașez CV-ul adaptat pentru acest rol și mi-ar plăcea să discutăm scurt despre cum pot ajuta echipa.\n\nToate cele bune,\n${masterCV?.fullName || 'Alex Popescu'}`,
  };
}
