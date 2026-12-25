// The planned university: the 8 schools and 67 courses of courses/ai-engineering/docs/outline.md ("The schools" and "The
// courses"), copied once. Code and title only: no kitchen picture, prerequisite or topic text (docs/specs/product-page.md,
// "The university"). plan.test.ts parses the outline and fails on any drift. Courses are in ascending code order.
export type PlanCourse = { code: string; title: string }
export type PlanSchool = { code: string; title: string; purpose: string; courses: PlanCourse[] }

export const PLAN: PlanSchool[] = [
  {
    code: 'MATH',
    title: 'Mathematics',
    purpose: 'the maths every other school leans on',
    courses: [
      { code: 'MATH 101', title: 'Maths for AI, the essentials' }, // rule: plan-title-matches-course-json
      { code: 'MATH 201', title: 'Linear algebra' }, // rule: plan-equals-outline
      { code: 'MATH 202', title: 'Calculus and optimisation' },
      { code: 'MATH 203', title: 'Probability' },
      { code: 'MATH 204', title: 'Information theory' },
      { code: 'MATH 205', title: 'Numbers in a computer' },
      { code: 'MATH 301', title: 'Statistics and experiments' },
      { code: 'MATH 302', title: 'Signals' },
      { code: 'MATH 303', title: 'Graphs' },
    ],
  },
  {
    code: 'ML',
    title: 'Machine Learning',
    purpose: 'how programs learn from data',
    courses: [
      { code: 'ML 101', title: 'Machine learning foundations' },
      { code: 'ML 201', title: 'Classic algorithms' },
      { code: 'ML 202', title: 'Neural networks and how they learn' },
      { code: 'ML 203', title: 'Deep learning in code' },
      { code: 'ML 301', title: 'Reinforcement learning' },
    ],
  },
  {
    code: 'LANG',
    title: 'Language Models',
    purpose: 'how text models are built, trained and run',
    courses: [
      { code: 'LANG 101', title: 'Language as numbers' },
      { code: 'LANG 201', title: 'Attention and the transformer' },
      { code: 'LANG 202', title: 'Building and training a language model' },
      { code: 'LANG 203', title: 'Generating text' },
      { code: 'LANG 204', title: 'Reading text: classic NLP tasks' },
      { code: 'LANG 205', title: 'Translation, search, answers and dialogue' },
      { code: 'LANG 301', title: 'Adapting and aligning models' },
      { code: 'LANG 302', title: 'Modern model architectures' },
    ],
  },
  {
    code: 'MEDIA',
    title: 'Vision, Audio and Generative Media',
    purpose: 'models that see, hear and make images and sound',
    courses: [
      { code: 'MEDIA 201', title: 'Computer vision' },
      { code: 'MEDIA 202', title: 'Speech and audio' },
      { code: 'MEDIA 203', title: 'Modern computer vision' },
      { code: 'MEDIA 301', title: 'Generative models' },
      { code: 'MEDIA 302', title: 'Multimodal models' },
      { code: 'MEDIA 303', title: 'Generative media in practice' },
      { code: 'MEDIA 304', title: 'Unified, video and omni models' },
      { code: 'MEDIA 305', title: 'Multimodal retrieval and agents' },
    ],
  },
  {
    code: 'APP',
    title: 'AI Applications',
    purpose: 'building products on models: prompts, retrieval, tools, agents',
    courses: [
      { code: 'APP 101', title: 'Orientation: AI engineering in six words' },
      { code: 'APP 102', title: 'Deciding what to build' },
      { code: 'APP 201', title: 'Prompts and context' },
      { code: 'APP 202', title: 'Retrieval and RAG' },
      { code: 'APP 203', title: 'Tools and protocols' },
      { code: 'APP 204', title: 'MCP in depth and agent skills' },
      { code: 'APP 301', title: 'Agents' },
      { code: 'APP 302', title: 'Many agents together' },
      { code: 'APP 303', title: 'Voice agents' },
      { code: 'APP 304', title: 'Agent frameworks and runtimes' },
      { code: 'APP 305', title: 'The agent workbench' },
      { code: 'APP 306', title: 'Directing coding agents' },
      { code: 'APP 307', title: 'Autonomous agents' },
      { code: 'APP 308', title: 'Self improving systems' }, // rule: plan-title-no-hyphen
      { code: 'APP 309', title: 'Agent societies' },
    ],
  },
  {
    code: 'PROD',
    title: 'Production',
    purpose: 'evaluating, serving and operating AI systems',
    courses: [
      { code: 'PROD 201', title: 'Evaluation and observability' },
      { code: 'PROD 202', title: 'Inference and serving' },
      { code: 'PROD 203', title: 'Machine learning systems' },
      { code: 'PROD 204', title: 'Observability and evaluating agents' },
      { code: 'PROD 301', title: 'Infrastructure' },
      { code: 'PROD 302', title: 'Shipping LLM applications: platforms, caching and cost' },
      { code: 'PROD 303', title: 'Operating AI in production' },
    ],
  },
  {
    code: 'SAFE',
    title: 'Safety and Ethics',
    purpose: 'security, alignment and responsible use',
    courses: [
      { code: 'SAFE 201', title: 'Security for AI systems' },
      { code: 'SAFE 202', title: 'Alignment and control' },
      { code: 'SAFE 203', title: 'Ethics and governance' },
      { code: 'SAFE 204', title: 'Securing and governing tools' },
      { code: 'SAFE 301', title: 'Frontier risk and safety frameworks' },
    ],
  },
  {
    code: 'CAP',
    title: 'Capstone Studio',
    purpose: 'the final projects: guided builds in steps, and open briefs',
    courses: [
      { code: 'CAP 401', title: 'Agent projects' },
      { code: 'CAP 402', title: 'An agent harness, step by step' },
      { code: 'CAP 403', title: 'A RAG system' },
      { code: 'CAP 404', title: 'Evaluation and production' },
      { code: 'CAP 405', title: 'A language model from scratch' },
      { code: 'CAP 406', title: 'Training on a large corpus' },
      { code: 'CAP 407', title: 'Distributed training from scratch' },
      { code: 'CAP 408', title: 'A research agent' },
      { code: 'CAP 409', title: 'A vision language model and multimodal projects' },
      { code: 'CAP 410', title: 'A safety gate' },
    ],
  },
]

/** Codes being written with no published episode. Empty today. */
export const STARTED: string[] = []

/** The codes of a started list that the plan does not hold: a typo here would draw no tile at all. */
export const startedNotInPlan = (started: string[], plan: PlanSchool[] = PLAN): string[] => {
  const codes = new Set(plan.flatMap((s) => s.courses.map((c) => c.code)))
  return started.filter((code) => !codes.has(code)) // rule: started-codes-in-plan
}
