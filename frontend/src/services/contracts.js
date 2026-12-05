// Lossless adapters between the FastAPI MasterProfile contract and the UI.
const clean = (value) => String(value ?? '').trim();
const lines = (value) => clean(value).split('\n').map(clean).filter(Boolean);

export function toMasterProfile(cv) {
  const targetRoles = cv.targetRoles || [];
  const primary = clean(cv.targetRole);
  const work = (cv.experience || []).filter(
    (item) => clean(item.role) || clean(item.organization) || clean(item.impact)
  );
  const volunteers = (cv.volunteering || []).filter(
    (item) => clean(item.role) || clean(item.organization) || clean(item.impact)
  );
  const projects = (cv.projects || []).filter((item) => clean(item.name));
  return {
    ...(cv.profile || {}),
    full_name: clean(cv.fullName),
    email: clean(cv.email),
    phone: clean(cv.phone),
    summary: clean(cv.summary),
    links: {
      ...(cv.profile?.links || {}),
      github: clean(cv.github),
      linkedin: clean(cv.linkedin),
    },
    target_roles: primary
      ? [primary, ...targetRoles.slice(1).filter((role) => role !== primary)]
      : [],
    location_preference: clean(cv.location),
    salary_expectation: clean(cv.salaryExpectation),
    skills: [
      ...new Set([
        ...(cv.skills || []),
        ...projects.flatMap((item) =>
          clean(item.tech).split(',').map(clean).filter(Boolean)
        ),
      ]),
    ],
    experience: [
      ...work.map((item) => ({
        kind: 'work',
        role: clean(item.role),
        company: clean(item.organization),
        period: clean(item.period),
        highlights: lines(item.impact),
      })),
      ...volunteers.map((item) => ({
        kind: 'volunteer',
        role: clean(item.role),
        company: clean(item.organization),
        period: clean(item.period),
        highlights: lines(item.impact),
      })),
      ...projects.map((item) => ({
        kind: 'project',
        role: clean(item.name),
        company: clean(item.organization),
        period: clean(item.period),
        highlights: [
          ...lines(item.description),
          ...(clean(item.tech) ? [`Tehnologii: ${clean(item.tech)}`] : []),
          ...(clean(item.link) ? [`Link: ${clean(item.link)}`] : []),
        ],
      })),
    ],
    education: (cv.education || [])
      .filter((item) => clean(item.institution))
      .map((item) =>
        [
          clean(item.institution),
          clean(item.degree),
          clean(item.period),
          clean(item.highlights),
        ]
          .join('\n')
          .trimEnd()
      ),
    is_complete: false, // Always computed by the server.
  };
}

export function fromMasterProfile(
  profile,
  { userId = 'demo_user', fileName = '' } = {}
) {
  const experiences = profile.experience || [];
  const required = [
    profile.target_roles?.length > 0,
    profile.skills?.length > 0,
    profile.experience_status === 'none' ||
      experiences.some(
        (item) =>
          item.role?.trim() && item.highlights?.some((text) => text.trim())
      ),
  ];
  return {
    id: `cv_${userId}`,
    fileName: fileName || 'Profil Master',
    updatedAt: 'Salvat pe server',
    profile,
    completeness: Math.round(
      (required.filter(Boolean).length / required.length) * 100
    ),
    isComplete: Boolean(profile.is_complete),
    fullName: profile.full_name || '',
    email: profile.email || '',
    phone: profile.phone || '',
    summary: profile.summary || '',
    github: profile.links?.github || '',
    linkedin: profile.links?.linkedin || '',
    location: profile.location_preference || '',
    salaryExpectation: profile.salary_expectation || '',
    targetRole: profile.target_roles?.[0] || '',
    targetRoles: profile.target_roles || [],
    skills: profile.skills || [],
    experience: experiences
      .filter((item) => item.kind === 'work' || !item.kind)
      .map((item, index) => ({
        id: `exp_${index}`,
        role: item.role,
        organization: item.company,
        period: item.period,
        impact: item.highlights.join('\n'),
      })),
    volunteering: experiences
      .filter((item) => item.kind === 'volunteer')
      .map((item, index) => ({
        id: `vol_${index}`,
        role: item.role,
        organization: item.company,
        period: item.period,
        impact: item.highlights.join('\n'),
      })),
    projects: experiences
      .filter((item) => item.kind === 'project')
      .map((item, index) => ({
        id: `proj_${index}`,
        name: item.role,
        organization: item.company,
        period: item.period,
        description: item.highlights
          .filter(
            (text) =>
              !text.startsWith('Tehnologii: ') && !text.startsWith('Link: ')
          )
          .join('\n'),
        tech:
          item.highlights
            .find((text) => text.startsWith('Tehnologii: '))
            ?.slice(12) || '',
        link:
          item.highlights.find((text) => text.startsWith('Link: '))?.slice(6) ||
          '',
      })),
    education: (profile.education || []).map((text, index) => {
      const [institution = '', degree = '', period = '', ...highlights] =
        text.split('\n');
      return {
        id: `edu_${index}`,
        institution,
        degree,
        period,
        highlights: highlights.join('\n'),
      };
    }),
  };
}

export function fromTailoredCV(cv, job, masterCV) {
  const name = (masterCV?.fullName || 'Candidat').replace(
    /[^\p{L}\p{N}]+/gu,
    '_'
  );
  const company = job.company.replace(/[^\p{L}\p{N}]+/gu, '_');
  return {
    jobId: job.id,
    jobTitle: job.title,
    company: job.company,
    platform: job.platform || 'Anunț introdus',
    channel: job.channel || 'manual',
    applyTarget: job.applyTarget || '',
    fileName: `CV_${name}_${company}.json`,
    beforeScore: job.matchScore || 0,
    afterScore: cv.match_score,
    naturalMode: true,
    naturalSummary: cv.summary,
    rawAtsSummary: cv.summary,
    adaptedHighlights: cv.experience.flatMap((entry, index) =>
      entry.highlights.map((text, bullet) => ({
        id: `${job.id}_${index}_${bullet}`,
        section: [entry.role, entry.company, entry.period]
          .filter(Boolean)
          .join(' • '),
        naturalText: text,
        rawAtsText: text,
        addedKeywords: [],
      }))
    ),
    emphasizedSkills: cv.matched_skills,
    keywordsAdded: cv.matched_skills,
    changesLog: [cv.match_reasoning],
    matchReasoning: cv.match_reasoning,
    backendCV: cv,
    coverMessage: `Bună ziua,\n\nDoresc să candidez pentru rolul de ${job.title} la ${job.company}. Am pregătit un CV adaptat cerințelor anunțului.\n\nCu stimă,\n${masterCV?.fullName || ''}`,
  };
}

const normalized = (value) =>
  clean(value)
    .toLocaleLowerCase()
    .replace(/\.js\b/g, '')
    .replace(/postgres\b/g, 'postgresql');
export function scoreJob(job, cv) {
  const required = [
    ...new Set(
      job.requiredSkills || [
        ...(job.matchedSkills || []),
        ...(job.missingSkills || []),
      ]
    ),
  ];
  const skills = new Set((cv?.skills || []).map(normalized));
  const matchedSkills = required.filter((skill) =>
    skills.has(normalized(skill))
  );
  const missingSkills = required.filter(
    (skill) => !skills.has(normalized(skill))
  );
  const score = required.length
    ? Math.round((matchedSkills.length / required.length) * 100)
    : 0;
  return {
    ...job,
    requiredSkills: required,
    matchedSkills,
    missingSkills,
    matchScore: score,
    breakdown: { skills: score },
    whyItFits:
      'Estimare preliminară din skill-urile declarate. Evaluarea AI se calculează la personalizare.',
  };
}
