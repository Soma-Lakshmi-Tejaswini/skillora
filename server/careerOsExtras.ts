import { GoogleGenAI, Type } from '@google/genai';
import type {
  CompanyInsightReport,
  EducationStage,
  LabProject,
  LinkedInEnhancement,
  OpenSourceRepoSuggestion,
  OpportunityItem,
  OpportunityKind,
  ProjectDocBundle,
  StreamExplorerResult,
  StreamPathOption,
  StudentTwin,
  WeeklyActionItem,
  WeeklyCareerActionPlan,
} from '../src/types/skillora.ts';

const EXTRA_MODEL = 'gemini-3.1-flash-lite';

function getOptionalAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateStreamExplorer(
  twin: StudentTwin,
  input: {
    educationStage: EducationStage;
    favoriteSubjects: string[];
    careerAspiration: string;
  }
): Promise<StreamExplorerResult> {
  const now = new Date().toISOString();
  const subjects = input.favoriteSubjects.length > 0 ? input.favoriteSubjects : ['Mathematics', 'Computer Science'];
  const joined = subjects.join(' ').toLowerCase();

  const buildDeterministic = (): StreamExplorerResult => {
    const recommendations: StreamPathOption[] = [];

    if (joined.includes('math') || joined.includes('physics') || joined.includes('coding') || joined.includes('computer')) {
      recommendations.push({
        streamName: 'MPC (Mathematics, Physics, Chemistry) + Computer Science',
        fitScore: 93,
        summary:
          'Ideal post-Class 10 and Intermediate stream for software engineering, AI, robotics, and quantitative tech careers.',
        recommendedSubjects: ['Mathematics', 'Physics', 'Chemistry', 'Computer Science / Python'],
        targetDegrees: ['B.Tech / B.E. in CS or AI', 'B.Sc. Data Science', 'Integrated M.Tech Computing'],
        emergingCareers: ['AI Engineer', 'Software Developer', 'Robotics & Embedded Engineer', 'Cloud Architect'],
        recommendedCertifications: ['CS50x Introduction to Computer Science', 'Google AI Essentials'],
      });
    }

    if (joined.includes('bio') || joined.includes('chem') || joined.includes('health')) {
      recommendations.push({
        streamName: 'BiPC (Biology, Physics, Chemistry) + Bioinformatics',
        fitScore: 89,
        summary:
          'Connects life sciences with computational biology, clinical research, and healthcare AI.',
        recommendedSubjects: ['Biology', 'Chemistry', 'Physics', 'Introductory Statistics / Python'],
        targetDegrees: ['MBBS / B.Pharm', 'B.Tech Biotechnology', 'B.Sc. Bioinformatics'],
        emergingCareers: ['Bioinformatics Analyst', 'Healthcare AI Specialist', 'Biotech Researcher'],
        recommendedCertifications: ['Genomic Data Science Foundations', 'Python for Life Sciences'],
      });
    }

    if (joined.includes('econ') || joined.includes('commerce') || joined.includes('business') || joined.includes('math')) {
      recommendations.push({
        streamName: 'MEC / CEC (Mathematics, Economics, Commerce)',
        fitScore: 84,
        summary:
          'Strong pathway for fintech, business analytics, product management, and data-driven finance.',
        recommendedSubjects: ['Economics', 'Commerce / Accountancy', 'Applied Mathematics', 'Spreadsheets & SQL'],
        targetDegrees: ['B.Com (Analytics)', 'BBA Fintech & Product', 'B.A. Economics (Hons)'],
        emergingCareers: ['Data Analyst', 'Product Manager', 'Quantitative Business Analyst'],
        recommendedCertifications: ['Google Data Analytics Certificate', 'SQL & Financial Modeling Basics'],
      });
    }

    if (joined.includes('design') || joined.includes('art') || joined.includes('psych') || joined.includes('writing')) {
      recommendations.push({
        streamName: 'Humanities, Design & Digital Media (HEC / Arts + UX)',
        fitScore: 86,
        summary:
          'Turns creative thinking and human psychology into modern UI/UX design, product strategy, and digital storytelling.',
        recommendedSubjects: ['Visual Design', 'Psychology', 'Communication', 'Digital Media'],
        targetDegrees: ['B.Des (UI/UX & Interaction Design)', 'B.A. Psychology & HCI', 'B.Sc. Digital Media'],
        emergingCareers: ['UI/UX Designer', 'Product Researcher', 'AI Interaction Designer'],
        recommendedCertifications: ['Google UX Design Certificate', 'Figma Design Systems'],
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        streamName: 'MPC / Interdisciplinary Computing & Analytics',
        fitScore: 85,
        summary:
          'Keeps the widest set of engineering, analytics, and product degrees open after Class 10 and Intermediate.',
        recommendedSubjects: ['Mathematics', 'Computer Applications', 'English Communication', 'Physics'],
        targetDegrees: ['B.Tech Computer Science', 'BCA (AI & Cloud)', 'B.Sc. Applied Computing'],
        emergingCareers: ['Software Developer', 'AI Engineer', 'Data Analyst'],
        recommendedCertifications: ['Python Foundations', 'Git & Open-Source Starter'],
      });
    }

    return {
      educationStage: input.educationStage,
      favoriteSubjects: subjects,
      careerAspiration: input.careerAspiration || twin.careerGoal,
      recommendations: recommendations.slice(0, 3),
      guidanceNote: `Tailored for ${input.educationStage} based on your strengths in ${subjects.join(', ')}. Keep Mathematics and structured problem-solving active to preserve flexibility across technology and analytical degrees.`,
      generatedAt: now,
    };
  };

  const ai = getOptionalAiClient();
  if (!ai) return buildDeterministic();

  try {
    const response = await ai.models.generateContent({
      model: EXTRA_MODEL,
      contents: `Guide a ${input.educationStage} student whose favorite subjects are ${subjects.join(', ')} and career curiosity is "${input.careerAspiration || twin.careerGoal}". Suggest 2-3 streams, degrees, emerging careers, and starter certifications.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            guidanceNote: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  streamName: { type: Type.STRING },
                  fitScore: { type: Type.NUMBER },
                  summary: { type: Type.STRING },
                  recommendedSubjects: { type: Type.ARRAY, items: { type: Type.STRING } },
                  targetDegrees: { type: Type.ARRAY, items: { type: Type.STRING } },
                  emergingCareers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  recommendedCertifications: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['streamName', 'fitScore', 'summary', 'recommendedSubjects', 'targetDegrees', 'emergingCareers', 'recommendedCertifications'],
              },
            },
          },
          required: ['guidanceNote', 'recommendations'],
        },
      },
    });
    const parsed = JSON.parse(response.text || '{}') as Partial<StreamExplorerResult>;
    if (Array.isArray(parsed.recommendations) && parsed.recommendations.length > 0) {
      return {
        educationStage: input.educationStage,
        favoriteSubjects: subjects,
        careerAspiration: input.careerAspiration || twin.careerGoal,
        recommendations: parsed.recommendations,
        guidanceNote: parsed.guidanceNote || buildDeterministic().guidanceNote,
        generatedAt: now,
      };
    }
  } catch {
    // Fall back gracefully when offline or rate-limited
  }

  return buildDeterministic();
}

export async function generateLinkedInEnhancement(
  twin: StudentTwin,
  targetRole?: string
): Promise<LinkedInEnhancement> {
  const role = targetRole?.trim() || twin.careerGoal;
  const topSkills = twin.skills
    .slice()
    .sort((a, b) => b.level - a.level)
    .slice(0, 8)
    .map((s) => s.name);
  const topProject = twin.projects[0];
  const now = new Date().toISOString();

  const buildDeterministic = (): LinkedInEnhancement => ({
    headline: `${twin.degree || twin.education || 'Student'} · Aspiring ${role} | ${topSkills.slice(0, 4).join(' · ')}`,
    aboutSummary: `I am a ${twin.year} ${twin.degree || twin.education || 'student'} focused on ${role}. Through Skillora's verified challenges and Project Lab, I have built practical depth in ${topSkills.slice(0, 5).join(', ') || 'modern software engineering'}.${topProject ? ` Recently built "${topProject.title}" (${topProject.technologies.slice(0, 3).join(', ')}) with measurable evaluation results.` : ''} Open to internships, hackathons, and collaborative open-source projects.`,
    featuredSkills: topSkills.length > 0 ? topSkills : ['Python', 'SQL', 'Git', 'Problem Solving'],
    experienceBullets: [
      ...(topProject
        ? [
            `Engineered ${topProject.title} using ${topProject.technologies.slice(0, 4).join(', ')}${topProject.aiFeedback ? ` (scored ${topProject.aiFeedback.score}/100 on AI evaluation)` : ''}.`,
          ]
        : []),
      `Verified ${twin.challengeHistory.length} technical assessment(s) and earned ${twin.officialCertifications.length} credential(s) aligned with ${role}.`,
    ],
    profileChecklist: [
      'Use a clear headline combining your degree, target role, and top 3 verified skills',
      'Pin your top GitHub project and live app URL in the Featured section',
      'Reorder Skills so your verified skills appear in the top 5 slots',
      'Publish a short post summarizing your latest project architecture & learnings',
    ],
    networkingTip: `Connect with 3 ${role} practitioners or recent grads weekly and include a 2-line note about a specific project or engineering problem you are exploring.`,
    generatedAt: now,
  });

  const ai = getOptionalAiClient();
  if (!ai) return buildDeterministic();

  try {
    const response = await ai.models.generateContent({
      model: EXTRA_MODEL,
      contents: `Enhance LinkedIn profile for ${twin.name} (${twin.degree}, ${twin.year}) targeting ${role}. Skills: ${topSkills.join(', ')}. Top project: ${topProject?.title ?? 'None yet'}. Be accurate and never fabricate roles.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            aboutSummary: { type: Type.STRING },
            featuredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            experienceBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
            profileChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
            networkingTip: { type: Type.STRING },
          },
          required: ['headline', 'aboutSummary', 'featuredSkills', 'experienceBullets', 'profileChecklist', 'networkingTip'],
        },
      },
    });
    const parsed = JSON.parse(response.text || '{}') as Partial<LinkedInEnhancement>;
    if (parsed.headline && parsed.aboutSummary) {
      return {
        headline: parsed.headline,
        aboutSummary: parsed.aboutSummary,
        featuredSkills: Array.isArray(parsed.featuredSkills) ? parsed.featuredSkills : topSkills,
        experienceBullets: Array.isArray(parsed.experienceBullets) ? parsed.experienceBullets : [],
        profileChecklist: Array.isArray(parsed.profileChecklist) ? parsed.profileChecklist : [],
        networkingTip: parsed.networkingTip || buildDeterministic().networkingTip,
        generatedAt: now,
      };
    }
  } catch {
    // Fallback
  }

  return buildDeterministic();
}

export async function generateProjectReadmeAndOpenSource(
  twin: StudentTwin,
  project: LabProject
): Promise<ProjectDocBundle> {
  const now = new Date().toISOString();
  const techs = project.technologies.length > 0 ? project.technologies : ['Python', 'Git'];
  const objectivesList =
    project.objectives && project.objectives.length > 0
      ? project.objectives.map((o) => `- ${o}`).join('\n')
      : `- Build and verify ${project.title} end-to-end`;

  const readmeMarkdown = `# ${project.title}

> ${project.level} · Built for **${project.targetRole}** · Verified in Skillora Project Lab

## Overview
${project.description}

## Objectives
${objectivesList}

## Tech Stack
${techs.map((t) => `- \`${t}\``).join('\n')}

## Architecture & Milestones
${project.milestones.map((m) => `- [${m.completed ? 'x' : ' '}] **${m.title}** — ${m.guidance}`).join('\n')}

## Quick Start
\`\`\`bash
git clone https://github.com/${twin.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}/${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
cd ${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
# Install dependencies and run tests
\`\`\`

${project.aiFeedback ? `## Evaluation Results\n- **Score:** ${project.aiFeedback.score}/100\n- **Verified Skills:** ${project.aiFeedback.skillsDemonstrated.join(', ')}` : ''}
`;

  const openSourceMatches: OpenSourceRepoSuggestion[] = [
    {
      repoName: techs.some((t) => t.toLowerCase().includes('python') || t.toLowerCase().includes('llm'))
        ? 'langchain-ai / llama_index community docs & eval examples'
        : 'firstcontributions / first-contributions',
      focusArea: `${techs[0]} Documentation & Evaluation Tests`,
      starterTask: 'Add reproducible unit test cases or clarify quickstart examples labeled good-first-issue.',
      techStack: techs.slice(0, 3),
      whyItFits: `Directly reinforces ${techs.slice(0, 2).join(' & ')} from ${project.title}.`,
    },
    {
      repoName: 'fastapi / fastapi (or awesome-selfhosted OSS templates)',
      focusArea: 'Typed API Examples & Validation',
      starterTask: 'Contribute a typed request/response schema example or fix a small test fixture.',
      techStack: techs.slice(0, 3),
      whyItFits: `Builds public GitHub PR proof aligned with ${project.targetRole} hiring signals.`,
    },
    {
      repoName: 'public-apis / dev-tooling starter repos',
      focusArea: 'Developer Tools & Automation',
      starterTask: 'Improve error messages, accessibility labels, or CI lint checks via a focused PR.',
      techStack: techs,
      whyItFits: 'Shows collaborative Git workflow, code review responsiveness, and real-world code quality.',
    },
  ];

  return {
    readmeMarkdown,
    openSourceMatches,
    generatedAt: now,
  };
}

export async function generateCompanyInsights(
  twin: StudentTwin,
  companyOrSector: string,
  roleTitle: string
): Promise<CompanyInsightReport> {
  const now = new Date().toISOString();
  const buildDeterministic = (): CompanyInsightReport => ({
    companyOrSector: companyOrSector || 'High-Growth Technology Teams',
    roleTitle: roleTitle || twin.careerGoal,
    demandOutlook: `Consistent internship and junior hiring demand for ${roleTitle || twin.careerGoal} candidates who pair core CS fundamentals with deployed project evidence.`,
    keyTechStack: twin.skills.slice(0, 5).map((s) => s.name).concat(['Docker', 'Automated Testing']).slice(0, 6),
    interviewFocus: [
      'Practical problem-solving & clean code structure in take-home or live coding tasks',
      `System trade-offs behind your flagship ${twin.projects[0]?.title || roleTitle} project`,
      'Debugging methodology, edge-case handling, and clear communication under constraints',
    ],
    preparationTips: [
      `Prepare a 2-minute architectural walkthrough of your best ${twin.careerGoal} project`,
      'Highlight measurable metrics (accuracy, latency, test coverage) on your resume',
      'Practice 1 Technical and 1 Behavioral mock round before submitting',
    ],
    compensationBenchmark: 'Internships: ₹25k–₹50k/mo · Entry-Level Roles: ₹8–16 LPA (varies by location & stage)',
    generatedAt: now,
  });

  const ai = getOptionalAiClient();
  if (!ai) return buildDeterministic();

  try {
    const response = await ai.models.generateContent({
      model: EXTRA_MODEL,
      contents: `Provide concise, realistic company & industry insights for ${companyOrSector} hiring a ${roleTitle} in ${twin.preferredLocation}.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            demandOutlook: { type: Type.STRING },
            keyTechStack: { type: Type.ARRAY, items: { type: Type.STRING } },
            interviewFocus: { type: Type.ARRAY, items: { type: Type.STRING } },
            preparationTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            compensationBenchmark: { type: Type.STRING },
          },
          required: ['demandOutlook', 'keyTechStack', 'interviewFocus', 'preparationTips', 'compensationBenchmark'],
        },
      },
    });
    const parsed = JSON.parse(response.text || '{}') as Partial<CompanyInsightReport>;
    if (parsed.demandOutlook && Array.isArray(parsed.interviewFocus)) {
      return {
        companyOrSector,
        roleTitle,
        demandOutlook: parsed.demandOutlook,
        keyTechStack: Array.isArray(parsed.keyTechStack) ? parsed.keyTechStack : [],
        interviewFocus: parsed.interviewFocus,
        preparationTips: Array.isArray(parsed.preparationTips) ? parsed.preparationTips : [],
        compensationBenchmark: parsed.compensationBenchmark || buildDeterministic().compensationBenchmark,
        generatedAt: now,
      };
    }
  } catch {
    // Fallback
  }

  return buildDeterministic();
}

export function generateWeeklyCareerPlan(twin: StudentTwin): WeeklyCareerActionPlan {
  const now = new Date().toISOString();
  const topGap = twin.skillGapReport?.missingSkills[0]?.skill || twin.skillGapReport?.weakSkills[0]?.skill || twin.careerGoal;
  const activeProject = twin.projects.find((p) => p.status !== 'Evaluated') || twin.projects[0];
  const nextTask = twin.roadmap?.milestones.flatMap((m) => m.tasks).find((t) => !t.completed);
  const nextHackathonOrRole = twin.opportunities.find((o) => o.opportunityType === 'Hackathon') || twin.opportunities[0];

  const items: WeeklyActionItem[] = [
    {
      id: `wa-${Date.now()}-1`,
      category: 'Learning',
      title: nextTask
        ? `Complete roadmap task: ${nextTask.title}`
        : `Practice ${topGap} challenge in Skill Intelligence`,
      durationLabel: nextTask ? `${nextTask.durationHours} hrs` : '2 hrs',
      targetPage: nextTask ? 'roadmap' : 'assessment',
      completed: false,
    },
    {
      id: `wa-${Date.now()}-2`,
      category: 'Project',
      title: activeProject
        ? `Advance "${activeProject.title}" and generate its GitHub README`
        : `Start a new ${twin.careerGoal} build in Project Lab`,
      durationLabel: '3 hrs',
      targetPage: 'project-lab',
      completed: false,
    },
    {
      id: `wa-${Date.now()}-3`,
      category: 'Opportunity',
      title: nextHackathonOrRole
        ? `Check eligibility & apply for ${nextHackathonOrRole.title}`
        : `Discover hackathons & internships for ${twin.careerGoal}`,
      durationLabel: '45 mins',
      targetPage: 'opportunities',
      completed: false,
    },
    {
      id: `wa-${Date.now()}-4`,
      category: 'Identity',
      title: 'Refresh LinkedIn Profile Summary & complete 1 Mock Interview',
      durationLabel: '1 hr',
      targetPage: twin.interviewHistory.length === 0 ? 'interview' : 'resume',
      completed: false,
    },
  ];

  return {
    weekLabel: `Week of ${now.slice(0, 10)} · ${twin.weeklyStudyHours} hrs/wk`,
    focusSummary: `Personalized weekly plan balancing ${topGap} upskilling, practical proof, live opportunities, and interview/LinkedIn readiness for ${twin.careerGoal}.`,
    items,
    generatedAt: now,
  };
}

export function getCommunityOpportunitiesForRole(
  role: string,
  requestedType: OpportunityKind | 'All' = 'All'
): OpportunityItem[] {
  const cleanRole = role.trim() || 'AI Engineer';
  const slug = cleanRole.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const low = cleanRole.toLowerCase();
  const stack = low.includes('data')
    ? ['Python', 'SQL', 'Statistics']
    : low.includes('design') || low.includes('ux')
      ? ['Figma', 'Prototyping', 'User Research']
      : low.includes('cloud') || low.includes('devops')
        ? ['Docker', 'Linux', 'CI/CD']
        : low.includes('software') || low.includes('developer')
          ? ['TypeScript', 'Python', 'SQL']
          : ['Python', 'LLM Prompting', 'REST APIs'];

  const allCommunity: OpportunityItem[] = [
    // Hackathons (3)
    {
      id: `opp-hack-1-${slug}`,
      title: `BuildWithAI & ${cleanRole} Open Hackathon`,
      organization: 'Google Developer Groups & Hack2skill',
      opportunityType: 'Hackathon',
      category: `${cleanRole} · Buildathon`,
      location: 'Hybrid / Online',
      workMode: 'Hybrid',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0], 'Git'],
      preferredSkills: [stack[1], stack[2]],
      compensationOrRange: '₹50,000 Prize Pool + Mentorship',
      deadlineLabel: 'Open for Submissions',
      summary: `48-hour applied buildathon challenging students to ship a working ${cleanRole} prototype using modern AI workflows and open APIs.`,
      eligibilityNote: 'Open to all college students and early-career builders (solo or teams).',
      sourceUrl: 'https://hack2skill.com',
      sourceBoard: 'Hackathons & Buildathons',
      sourceKind: 'live-board',
    },
    {
      id: `opp-hack-2-${slug}`,
      title: `Agentic Workflows & ${cleanRole} Sprint 2026`,
      organization: 'Devfolio & ETHIndia Builders Guild',
      opportunityType: 'Hackathon',
      category: 'Weekend Product Hackathon',
      location: 'Online Live',
      workMode: 'Remote',
      experienceLevel: 'Intermediate',
      requiredSkills: [stack[0], stack[2]],
      preferredSkills: ['TypeScript', 'Docker'],
      compensationOrRange: '$3,000 Prize Pool + Fast-Track Interviews',
      deadlineLabel: 'Registration Open',
      summary: `Build and deploy an evaluated multi-step ${cleanRole} prototype over 36 hours with live mentor office hours.`,
      eligibilityNote: 'Open to undergraduates, graduates, and solo student builders.',
      sourceUrl: 'https://devfolio.co',
      sourceBoard: 'Hackathons & Buildathons',
      sourceKind: 'live-board',
    },
    {
      id: `opp-hack-3-${slug}`,
      title: `Global Campus Innovation & ${cleanRole} Hackathon`,
      organization: 'Major League Hacking (MLH)',
      opportunityType: 'Hackathon',
      category: 'Student Innovation Hackathon',
      location: 'Remote / Worldwide',
      workMode: 'Remote',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0], 'Git'],
      preferredSkills: [stack[1]],
      compensationOrRange: 'Hardware Prizes + Cloud Credits',
      deadlineLabel: 'Weekly Student Cohort',
      summary: `Weekend student hackathon focused on accessible tools, developer productivity, and applied ${cleanRole} prototypes.`,
      eligibilityNote: 'Beginner-friendly; open to students across all academic years.',
      sourceUrl: 'https://mlh.io',
      sourceBoard: 'Hackathons & Buildathons',
      sourceKind: 'live-board',
    },

    // Competitions (3)
    {
      id: `opp-comp-1-${slug}`,
      title: `National ${cleanRole} Problem-Solving & Coding League`,
      organization: 'Unstop & TechVerse Challenge',
      opportunityType: 'Competition',
      category: 'Coding Competition & Ideathon',
      location: 'Online',
      workMode: 'Remote',
      experienceLevel: 'Intermediate',
      requiredSkills: [stack[0], 'Problem Solving'],
      preferredSkills: [stack[1]],
      compensationOrRange: 'Trophy + Fast-Track Interview Shortlist',
      deadlineLabel: 'Monthly Qualifier',
      summary: `Timed engineering competition featuring practical scenarios tailored to ${cleanRole} interviews and applied architecture design.`,
      eligibilityNote: 'Open to undergraduate and graduate students across all branches.',
      sourceUrl: 'https://unstop.com',
      sourceBoard: 'Competitions & Ideathons',
      sourceKind: 'live-board',
    },
    {
      id: `opp-comp-2-${slug}`,
      title: `Applied ${cleanRole} Modeling & Benchmark Challenge`,
      organization: 'Kaggle & Open Eval Collective',
      opportunityType: 'Competition',
      category: 'Benchmark Competition',
      location: 'Online',
      workMode: 'Remote',
      experienceLevel: 'Intermediate',
      requiredSkills: [stack[0], stack[1]],
      preferredSkills: ['PyTorch', 'SQL'],
      compensationOrRange: '$2,500 Award + Leaderboard Badge',
      deadlineLabel: 'Season Active',
      summary: `Evaluate accuracy, precision, and latency on real-world ${cleanRole} datasets with reproducible scoring pipelines.`,
      eligibilityNote: 'Open to solo students and 2–3 person university teams.',
      sourceUrl: 'https://www.kaggle.com/competitions',
      sourceBoard: 'Competitions & Ideathons',
      sourceKind: 'live-board',
    },
    {
      id: `opp-comp-3-${slug}`,
      title: `Inter-University Systems & Case Ideathon (${cleanRole})`,
      organization: 'Campus Tech Alliance',
      opportunityType: 'Competition',
      category: 'Architecture & Case Competition',
      location: 'Hybrid',
      workMode: 'Hybrid',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0], stack[2]],
      preferredSkills: ['Git'],
      compensationOrRange: '₹30,000 + Internship PPIs',
      deadlineLabel: 'Accepting Proposals',
      summary: `Two-round case and prototype competition judging clean architecture diagrams, user value, and live code walkthroughs.`,
      eligibilityNote: 'Open to 2nd, 3rd, and 4th-year students.',
      sourceUrl: 'https://unstop.com',
      sourceBoard: 'Competitions & Ideathons',
      sourceKind: 'live-board',
    },

    // Scholarships (3)
    {
      id: `opp-schol-1-${slug}`,
      title: `Future ${cleanRole} Builders Merit Scholarship & Fellowship`,
      organization: 'CloudNext Education Foundation',
      opportunityType: 'Scholarship',
      category: 'Scholarship & Fellowship',
      location: 'Remote',
      workMode: 'Remote',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0], stack[1]],
      preferredSkills: ['Open Source', 'Git'],
      compensationOrRange: '100% Certification Grant + Cloud Credits',
      deadlineLabel: 'Rolling Cohort Review',
      summary: `Merit fellowship providing cloud compute credits, official certification vouchers, and 1:1 mentor reviews for aspiring ${cleanRole} students.`,
      eligibilityNote: 'Open to students with at least 1 documented project or verified Skill Passport badge.',
      sourceUrl: 'https://buildyourfuture.withgoogle.com/scholarships',
      sourceBoard: 'Scholarships & Fellowships',
      sourceKind: 'live-board',
    },
    {
      id: `opp-schol-2-${slug}`,
      title: `AI & Cloud Computing Diversity & Talent Scholarship`,
      organization: 'AWS & Udacity Tech Scholars',
      opportunityType: 'Scholarship',
      category: 'Nanodegree & Cloud Grant',
      location: 'Online',
      workMode: 'Remote',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0]],
      preferredSkills: [stack[2], 'Git'],
      compensationOrRange: 'Full Course & Exam Voucher ($1,200 Value)',
      deadlineLabel: 'Quarterly Intake',
      summary: `Covers full tuition and certification exam fees for students demonstrating commitment to ${cleanRole} engineering.`,
      eligibilityNote: 'Open to full-time and part-time university students.',
      sourceUrl: 'https://aws.amazon.com/education/awseducate/',
      sourceBoard: 'Scholarships & Fellowships',
      sourceKind: 'live-board',
    },
    {
      id: `opp-schol-3-${slug}`,
      title: `Open-Source Student Contributors Stipend (${cleanRole})`,
      organization: 'LFX & OSS Mentorship Program',
      opportunityType: 'Scholarship',
      category: 'Open-Source Fellowship',
      location: 'Remote',
      workMode: 'Remote',
      experienceLevel: 'Intermediate',
      requiredSkills: [stack[0], 'Git'],
      preferredSkills: [stack[1], stack[2]],
      compensationOrRange: '$1,500–$3,000 Stipend',
      deadlineLabel: 'Seasonal Applications',
      summary: `Paired mentorship grant funding undergraduate contributors shipping real PRs to open-source ${cleanRole} repositories.`,
      eligibilityNote: 'Requires at least 1 merged OSS PR or evaluated Project Lab repo.',
      sourceUrl: 'https://mentorship.lfx.linuxfoundation.org',
      sourceBoard: 'Scholarships & Fellowships',
      sourceKind: 'live-board',
    },

    // Workshops (3)
    {
      id: `opp-work-1-${slug}`,
      title: `Hands-On ${cleanRole} Architecture & Testing Workshop`,
      organization: 'OSS Builders Guild',
      opportunityType: 'Workshop',
      category: 'Workshop & Bootcamp',
      location: 'Online Live',
      workMode: 'Remote',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0]],
      preferredSkills: [stack[2]],
      compensationOrRange: 'Free + Completion Certificate',
      deadlineLabel: 'Next Weekend Cohort',
      summary: `Interactive weekend workshop covering production project structure, automated testing, and portfolio README best practices for ${cleanRole}.`,
      eligibilityNote: 'Open to all learners preparing for internships and hackathons.',
      sourceUrl: 'https://www.freecodecamp.org',
      sourceBoard: 'Workshops & Conferences',
      sourceKind: 'live-board',
    },
    {
      id: `opp-work-2-${slug}`,
      title: `Docker, CI/CD & Production ${cleanRole} Deployment Lab`,
      organization: 'CNCF & Cloud Native Students',
      opportunityType: 'Workshop',
      category: 'Technical Lab Series',
      location: 'Online Live',
      workMode: 'Remote',
      experienceLevel: 'Intermediate',
      requiredSkills: [stack[0], 'Git'],
      preferredSkills: ['Docker', 'REST APIs'],
      compensationOrRange: 'Free + Verified Badge',
      deadlineLabel: 'Bi-Weekly Live Session',
      summary: `Guided 2-hour live coding lab containerizing an API service, running automated test gates, and benchmarking latency.`,
      eligibilityNote: 'Ideal for students bridging deployment gaps ahead of interviews.',
      sourceUrl: 'https://community.cncf.io',
      sourceBoard: 'Workshops & Conferences',
      sourceKind: 'live-board',
    },
    {
      id: `opp-work-3-${slug}`,
      title: `Portfolio Storytelling & Technical Interview Clinic (${cleanRole})`,
      organization: 'Career Readiness Collective',
      opportunityType: 'Workshop',
      category: 'Career Clinic',
      location: 'Remote',
      workMode: 'Remote',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0]],
      preferredSkills: [stack[1]],
      compensationOrRange: 'Free Interactive Critique',
      deadlineLabel: 'This Friday',
      summary: `Practice 3-minute architecture walkthroughs, ATS keyword tuning, and STAR behavioral framing with hiring mentors.`,
      eligibilityNote: 'Open to all students applying for internships and entry-level roles.',
      sourceUrl: 'https://gdg.community.dev',
      sourceBoard: 'Workshops & Conferences',
      sourceKind: 'live-board',
    },

    // Entry-Level Jobs (3)
    {
      id: `opp-entry-1-${slug}`,
      title: `Entry-Level ${cleanRole} I (Applied Systems)`,
      organization: 'StrataFlow Technologies',
      opportunityType: 'Entry-Level Job',
      category: `${cleanRole} · Full-Time`,
      location: 'Bengaluru / Hybrid',
      workMode: 'Hybrid',
      experienceLevel: 'Intermediate',
      requiredSkills: [stack[0], stack[1], stack[2]],
      preferredSkills: ['Docker', 'Git'],
      compensationOrRange: '₹9–13 LPA',
      deadlineLabel: 'Accepting Applications',
      summary: `Early-career ${cleanRole} role building modular services, automated evaluation suites, and reliable API integrations.`,
      eligibilityNote: '0–1 years experience; strong evaluated project portfolio accepted.',
      sourceUrl: 'https://wellfound.com/jobs',
      sourceBoard: 'Early-Career Curated Feed',
      sourceKind: 'live-board',
    },
    {
      id: `opp-entry-2-${slug}`,
      title: `Associate ${cleanRole} (Platform & Product)`,
      organization: 'VectorGrid Cloud',
      opportunityType: 'Entry-Level Job',
      category: `${cleanRole} · Full-Time`,
      location: 'Remote',
      workMode: 'Remote',
      experienceLevel: 'Intermediate',
      requiredSkills: [stack[0], stack[2], 'Git'],
      preferredSkills: ['SQL', 'Testing'],
      compensationOrRange: '₹8.5–12 LPA',
      deadlineLabel: 'Rolling Review',
      summary: `Collaborate with senior engineers to ship product features, maintain clean documentation, and monitor service reliability.`,
      eligibilityNote: 'Open to graduating seniors and early-career builders with 2+ projects.',
      sourceUrl: 'https://remotive.com',
      sourceBoard: 'Early-Career Curated Feed',
      sourceKind: 'live-board',
    },
    {
      id: `opp-entry-3-${slug}`,
      title: `Junior ${cleanRole} — Developer Tools Team`,
      organization: 'Kinetix Software Labs',
      opportunityType: 'Entry-Level Job',
      category: `${cleanRole} · Full-Time`,
      location: 'Hyderabad / Hybrid',
      workMode: 'Hybrid',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0], stack[1]],
      preferredSkills: ['TypeScript', 'Docker'],
      compensationOrRange: '₹7.5–11 LPA',
      deadlineLabel: 'Open This Month',
      summary: `Build internal SDKs, prompt/data validation utilities, and developer dashboards alongside a supportive mentorship team.`,
      eligibilityNote: 'Great entry point for candidates with verified GitHub repositories.',
      sourceUrl: 'https://www.arbeitnow.com',
      sourceBoard: 'Early-Career Curated Feed',
      sourceKind: 'live-board',
    },

    // Fresher Jobs (2)
    {
      id: `opp-fresh-1-${slug}`,
      title: `Graduate Engineer Trainee (${cleanRole})`,
      organization: 'Apexon Digital Systems',
      opportunityType: 'Fresher Job',
      category: 'Graduate Program',
      location: 'Pune / Hybrid',
      workMode: 'Hybrid',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0], 'SQL', 'Git'],
      preferredSkills: [stack[1]],
      compensationOrRange: '₹6.5–9 LPA',
      deadlineLabel: 'Campus & Off-Campus',
      summary: `Structured 6-month rotational onboarding into ${cleanRole} engineering teams with mentorship and cloud certification sponsorship.`,
      eligibilityNote: 'Open to final-year and fresh B.Tech / B.E. / MCA graduates.',
      sourceUrl: 'https://unstop.com/jobs',
      sourceBoard: 'Graduate Hiring Feed',
      sourceKind: 'live-board',
    },

    // Internships (2)
    {
      id: `opp-intern-1-${slug}`,
      title: `${cleanRole} Summer / Semester Intern`,
      organization: 'LumenStack Labs',
      opportunityType: 'Internship',
      category: 'Engineering Internship',
      location: 'Remote',
      workMode: 'Remote',
      experienceLevel: 'Beginner',
      requiredSkills: [stack[0], stack[2]],
      preferredSkills: ['Git', 'SQL'],
      compensationOrRange: '₹28,000–₹40,000 / month',
      deadlineLabel: 'Open for Cohorts',
      summary: `12-week mentored internship focused on shipping a real ${cleanRole} module with code reviews and conversion opportunity.`,
      eligibilityNote: 'Open to 2nd, 3rd, and 4th-year college students.',
      sourceUrl: 'https://wellfound.com/jobs',
      sourceBoard: 'Internship Curated Feed',
      sourceKind: 'live-board',
    },
  ];

  if (requestedType === 'All') {
    return allCommunity;
  }
  return allCommunity.filter((item) => item.opportunityType === requestedType);
}

