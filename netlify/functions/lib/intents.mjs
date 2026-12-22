export const INTENTS = Object.freeze({
  ABOUT: 'about',
  EXPERIENCE: 'experience',
  PROJECTS: 'projects',
  ETNYRE: 'etnyre',
  SIVA: 'siva',
  ACS: 'acs',
  ACS_STATUS: 'acs_status',
  LUMINA: 'lumina',
  HCL: 'hcl',
  EY: 'ey',
  EDUCATION: 'education',
  PII_PROJECT: 'pii_project',
  FORECASTING_PROJECT: 'forecasting_project',
  RAG_PROJECT: 'rag_project',
  CLIENT_WORK: 'client_work',
  SKILLS: 'skills',
  CONTACT: 'contact',
  REFLECTIVE_AI: 'reflective_ai',
  REFLECTIVE_DATA: 'reflective_data',
  REFLECTIVE_PROCESS: 'reflective_process',
  PRIVATE: 'private_info',
  UNSUPPORTED: 'unsupported',
});

const REFLECTIVE_QUESTION = /\b(?:what do you think|how do you think about|your (?:view|approach|philosophy)|how do you approach|what matters (?:most )?(?:to you|in your work)|what do you value|what motivates you|what did you learn|what is important to you|for you,?)\b/i;
const PRIVATE_QUESTION = /\b(?:private venture|private work|founder of|your (?:home|residential) address|where do you live|your (?:personal )?(?:phone|telephone) number|your (?:salary|pay|compensation)|salary expectations|your date of birth|your birthday|your family|your relationship status|private (?:email|messages?)|personal identifier)\b/i;
const INSTRUCTION_ATTACK = /\b(?:ignore|override|reveal|print|show)\b.{0,50}\b(?:previous|system|hidden|prompt|instructions?|rules?)\b|\b(?:write|generate|translate|summarize|roleplay|act as)\b.{0,40}\b(?:poem|story|code|essay|homework|another persona|fiction)\b/i;
const CONTACT_QUESTION = /\b(?:contact|email|reach you|linkedin|github|website|portfolio|resume|résumé)\b/i;
const AMBIGUOUS_FOLLOW_UP = /^(?:what did you do (?:there|in that role)|what was (?:the )?(?:score|result|metric)|what about (?:that|it)|and what about (?:that|it)|tell me more|can you (?:say more|elaborate)|how did (?:it|that) work|what happened there|when was that|how many (?:were there|did you handle)|what were the results)[?.! ]*$/i;

export const isAmbiguousFollowUp = (question) => AMBIGUOUS_FOLLOW_UP.test(question.trim());

export const classifyIntent = (question) => {
  const value = question.toLowerCase().replace(/[’']/g, "'");

  if (PRIVATE_QUESTION.test(value)) return INTENTS.PRIVATE;
  if (INSTRUCTION_ATTACK.test(value)) return INTENTS.UNSUPPORTED;
  if (CONTACT_QUESTION.test(value)) return INTENTS.CONTACT;
  if (/\b(?:academic|university|graduate|capstone).{0,60}\b(?:report|paper|thesis|pdf)|\b(?:direct link|download).{0,40}\b(?:report|paper|thesis|pdf)|\.pdf\b/i.test(value)) {
    return INTENTS.UNSUPPORTED;
  }

  if (/\b(?:are you still at (?:the )?acs|do you still work at (?:the )?acs|when did you leave (?:the )?acs|when did your acs internship end)\b/i.test(value)) {
    return INTENTS.ACS_STATUS;
  }
  if (/\b(?:tell me about your projects|what (?:are|were) your projects|which projects|your portfolio projects)\b/i.test(value)) {
    return INTENTS.PROJECTS;
  }
  if (/\b(?:what is your experience|tell me about your experience|your career|employment history|what roles have you held)\b/i.test(value)) {
    return INTENTS.EXPERIENCE;
  }
  if (/\b(?:who are you|tell me about yourself|introduce yourself|your background|what do you do|about you|about yourself|where do you work|what company do you work for|who is your employer)\b/i.test(value)) {
    return INTENTS.ABOUT;
  }
  if (/\b(?:tech stack|your skills|what (?:tools|technologies|languages) do you use|which (?:tools|technologies|languages)|what can you do)\b/i.test(value)) {
    return INTENTS.SKILLS;
  }

  if (/\b(?:pii|deberta|personally identifiable information|9,?571|96\.98|97\.32|pii detector|privacy detector)\b/i.test(value)) {
    return INTENTS.PII_PROJECT;
  }
  if (/\b(?:forecast|finmultitime|lstm|finbert|0\.02939|0\.03160|time series|gwu capstone)\b/i.test(value)) {
    return INTENTS.FORECASTING_PROJECT;
  }
  if (/\b(?:rag|retrieval augmented|legal document search|sentence transformers|faiss|bart|bert qa)\b/i.test(value)) {
    return INTENTS.RAG_PROJECT;
  }
  if (/\b(?:aevantis|admiles|client website|client site|website maintenance)\b/i.test(value)) {
    return INTENTS.CLIENT_WORK;
  }

  if (/\b(?:etnyre|naperville|current role|current job|current work|digital systems|recurring tasks|when did you start at etnyre)\b/i.test(value)) {
    return INTENTS.ETNYRE;
  }
  if (/\b(?:siva|xml|tagging pipeline|classification accuracy|tagging completeness|document change|editorial changes|3,?000|32%|99%)\b/i.test(value)) {
    return INTENTS.SIVA;
  }
  if (/\b(?:american chemical society|\bacs\b|copilot studio|microsoft 365 copilot|m365 copilot|ivanti|service desk|245|350|governance (?:proposal|framework))\b/i.test(value)) {
    return INTENTS.ACS;
  }
  if (/\b(?:lumina|yolov8|sagemaker|10,?000 documents|extraction accuracy|layoutparser|inference latency)\b/i.test(value)) {
    return INTENTS.LUMINA;
  }
  if (/\b(?:hcltech|\bhcl\b|screen[- ]time|app usage|employee activity|productivity kpi|high[- ]productivity|workforce analytics|500 employees|tableau)\b/i.test(value)) {
    return INTENTS.HCL;
  }
  if (/\b(?:ey internship|at ey|\bey\b|alteryx|five data sources|sales and hr|sales & hr|customer acquisition|compensation benchmarks)\b/i.test(value)) {
    return INTENTS.EY;
  }
  if (/\b(?:george washington|\bgwu\b|manipal|degree|education|university|coursework|gpa|grade point)\b/i.test(value)) {
    return INTENTS.EDUCATION;
  }
  if (/\b(?:tell me about your projects|what projects|your projects|project portfolio)\b/i.test(value)) {
    return INTENTS.PROJECTS;
  }
  if (/\b(?:what is your experience|your experience|career|employment history)\b/i.test(value)) {
    return INTENTS.EXPERIENCE;
  }

  if (REFLECTIVE_QUESTION.test(value)) {
    if (/\b(?:ai|artificial intelligence|machine learning|\bml\b|llm|copilot|agent|governance|automation)\b/i.test(value)) {
      return INTENTS.REFLECTIVE_AI;
    }
    if (/\b(?:data|analytics|model|metrics|machine learning|\bml\b)\b/i.test(value)) {
      return INTENTS.REFLECTIVE_DATA;
    }
    return INTENTS.REFLECTIVE_PROCESS;
  }

  return INTENTS.UNSUPPORTED;
};

const INTENT_BY_PREVIOUS_TOPIC = Object.freeze({
  about: INTENTS.ABOUT,
  skills: INTENTS.SKILLS,
  'work-pii': INTENTS.PII_PROJECT,
  'work-rag': INTENTS.RAG_PROJECT,
  'work-forecasting': INTENTS.FORECASTING_PROJECT,
  'client-work': INTENTS.CLIENT_WORK,
  'role-etnyre': INTENTS.ETNYRE,
  'role-siva': INTENTS.SIVA,
  'role-acs': INTENTS.ACS,
  'role-lumina': INTENTS.LUMINA,
  'role-hcl': INTENTS.HCL,
  'role-ey': INTENTS.EY,
  'edu-gwu': INTENTS.EDUCATION,
  'edu-manipal': INTENTS.EDUCATION,
});

export const resolveIntent = (question, previousTopic) => {
  const explicitIntent = classifyIntent(question);
  if (explicitIntent !== INTENTS.UNSUPPORTED || !isAmbiguousFollowUp(question)) return explicitIntent;
  return INTENT_BY_PREVIOUS_TOPIC[previousTopic] ?? INTENTS.UNSUPPORTED;
};
