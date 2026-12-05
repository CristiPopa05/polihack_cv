export const DEMO_USER = {
  id: 'usr_demo_01',
  fullName: 'Alex Popescu',
  email: 'alex.popescu@student.utcluj.ro',
  isDemo: true,
};

export const SUGGESTED_SKILLS = [
  'JavaScript',
  'React',
  'Tailwind CSS',
  'Node.js',
  'Python',
  'SQL',
  'Git',
  'REST API',
  'HTML/CSS',
  'Cloudflare Workers',
  'Docker',
  'Figma',
  'Vite',
  'PostgreSQL',
  'FastAPI',
  'Agile / Scrum',
];

export const EMPTY_CV = {
  fullName: '',
  email: '',
  phone: '',
  location: '',
  targetRole: '',
  github: '',
  linkedin: '',
  summary: '',
  education: [
    {
      id: 'edu_1',
      institution: '',
      degree: '',
      period: '',
      highlights: '',
    },
  ],
  projects: [
    {
      id: 'proj_1',
      name: '',
      description: '',
      tech: '',
      link: '',
    },
  ],
  skills: [],
  experience: [
    {
      id: 'exp_1',
      role: '',
      organization: '',
      period: '',
      impact: '',
    },
  ],
};

export const DEMO_MASTER_CV = {
  id: 'cv_master_01',
  fileName: 'Alex_Popescu_CV_2026.pdf',
  updatedAt: 'Astăzi, 18:40',
  completeness: 94,
  fullName: 'Alex Popescu',
  email: 'alex.popescu@student.utcluj.ro',
  phone: '+40 742 318 905',
  location: 'Cluj-Napoca, România',
  targetRole: 'Junior Frontend / Full-Stack Developer',
  github: 'github.com/alexpopescu-dev',
  linkedin: 'linkedin.com/in/alexpopescu-dev',
  summary:
    'Student în anul III la Calculatoare (UTCN), pasionat de produse web rapide și interfețe mobile-first. Am construit aplicații React și API-uri REST pentru proiecte de facultate și hackathoane, cu accent pe cod curat și experiență clară pentru utilizator.',
  education: [
    {
      id: 'edu_1',
      institution: 'Universitatea Tehnică din Cluj-Napoca (UTCN)',
      degree: 'Licență — Calculatoare și Tehnologia Informației',
      period: '2023 – 2027',
      highlights: 'Top 15% din an • Finalist PoliHack 2025',
    },
  ],
  projects: [
    {
      id: 'proj_1',
      name: 'CampusFlow — Planificator orar și examene',
      description:
        'Aplicație web PWA folosită de 320+ colegi din facultate; sincronizează orarul și trimite alerte pentru predări, reducând timpul de verificare cu 60%.',
      tech: 'React, Vite, Tailwind CSS, SQLite',
      link: 'github.com/alexpopescu-dev/campusflow',
    },
    {
      id: 'proj_2',
      name: 'QuickSplit — Împărțire cheltuieli de grup',
      description:
        'Interfață mobilă pentru calculul automat al datoriilor între prieteni, cu export rezumat PDF și timp de încărcare sub 0.8s.',
      tech: 'JavaScript, React, REST API, Cloudflare Workers',
      link: 'github.com/alexpopescu-dev/quicksplit',
    },
  ],
  skills: [
    'JavaScript',
    'React',
    'Tailwind CSS',
    'Vite',
    'REST API',
    'SQL',
    'Git',
    'Cloudflare Workers',
    'Node.js',
    'Figma',
  ],
  experience: [
    {
      id: 'exp_1',
      role: 'Web Development Intern',
      organization: 'NordicSoft Cluj',
      period: 'Iul 2025 – Sep 2025',
      impact:
        'Am implementat 12 componente reutilizabile în React și am optimizat formularele de onboarding, scăzând rata de abandon pe mobil cu 18%.',
    },
    {
      id: 'exp_2',
      role: 'Coordonator Tehnic & Voluntariat',
      organization: 'OSUT — Organizația Studenților din UTCN',
      period: 'Oct 2024 – Prezent',
      impact:
        'Am coordonat echipa web (4 studenți) pentru site-ul de înscrieri al hackathonului, gestionând peste 650 de participanți fără downtime.',
    },
  ],
};
