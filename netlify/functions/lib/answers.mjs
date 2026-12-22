import { INTENTS } from './intents.mjs';

export const ANSWERS = Object.freeze({
  [INTENTS.ABOUT]: {
    answer: "I'm Pranav Dhawan, an AI Solutions Engineer in the Greater Chicago Area. I work at Etnyre International on business systems and process automation, and part-time with Siva Info on document workflows.",
    sourceIds: ['about', 'role-etnyre', 'role-siva'],
  },
  [INTENTS.ETNYRE]: {
    answer: "I'm an AI Solutions Engineer at Etnyre International in Naperville. I maintain digital systems, work with teams to improve recurring processes, and build AI agents and automation tools.",
    sourceIds: ['role-etnyre'],
  },
  [INTENTS.SIVA]: {
    answer: "I work part-time with Siva Info LLC. I redesigned an XML tagging pipeline across about 3,000 entries, raising classification accuracy and tagging completeness from 32% to 99%; recorded runs showed processing time falling by about half. I also built a tool to compare PDF editions and identify editorial changes.",
    sourceIds: ['role-siva'],
  },
  [INTENTS.ACS]: {
    answer: "At the American Chemical Society, I built a Copilot, Ivanti, and SharePoint service-desk workflow that autonomously resolved about 245 of 350 monthly tickets. I personally designed and implemented a Copilot Studio pilot and Microsoft 365 Copilot workflow prototypes. My AI governance framework was under formal consideration when my internship ended.",
    sourceIds: ['role-acs'],
  },
  [INTENTS.LUMINA]: {
    answer: "At Lumina Datamatics, I built and deployed a YOLOv8 document pipeline on AWS SageMaker that handled over 10,000 documents per day and improved extraction accuracy by 16% relative to the previous pipeline. I also built legal retrieval tools that reduced retrieval time from minutes to under five seconds.",
    sourceIds: ['role-lumina', 'work-rag'],
  },
  [INTENTS.HCL]: {
    answer: "At HCLTech, I built workforce analytics models on data from more than 500 employees. I engineered 12+ behavioral and productivity KPIs from activity logs, including screen-time and app-usage signals, and used clustering to identify high-productivity groups.",
    sourceIds: ['role-hcl'],
  },
  [INTENTS.EY]: {
    answer: "At EY, I built Power BI dashboards for Sales and HR reporting, covering revenue trends, customer acquisition, headcount, attrition, and compensation benchmarks. I automated Alteryx ETL across exactly five data sources, reducing manual data cleaning and improving reporting accuracy.",
    sourceIds: ['role-ey'],
  },
  [INTENTS.EDUCATION]: {
    answer: "I earned an M.S. in Data Science from George Washington University in May 2026, with a 3.74 GPA. I also earned a B.Tech in Computer Science and Engineering from Manipal University Jaipur, with an 8.51/10 GPA and a minor in Cybersecurity and Digital Forensics.",
    sourceIds: ['edu-gwu', 'edu-manipal'],
  },
  [INTENTS.PII_PROJECT]: {
    answer: "I fine-tuned DeBERTa v3 and built a Streamlit demo for a team PII-detection project. A saved evaluation reported 96.98% F1 and 97.32% recall across 9,571 examples; the original evaluation split has not been verified.",
    sourceIds: ['work-pii'],
  },
  [INTENTS.FORECASTING_PROJECT]: {
    answer: "For our GWU capstone, I selected, cleaned, and prepared FinMultiTime data, developed the price-only LSTM baseline, and ran additional model trials. In the team's 11-model comparison, the LSTM had the lowest MAE at 0.02939, while the price-and-news model had the lowest RMSE at 0.03160.",
    sourceIds: ['work-forecasting'],
  },
  [INTENTS.RAG_PROJECT]: {
    answer: "At Lumina, I built a legal document retrieval system using Sentence Transformers, FAISS, BERT question answering, and BART summaries. It reduced retrieval time from minutes to under five seconds.",
    sourceIds: ['work-rag', 'role-lumina'],
  },
  [INTENTS.CLIENT_WORK]: {
    answer: "Alongside my AI work, I maintain production websites for Aevantis Aerospace and Admiles Media. I handle content, hosting, and performance updates for both sites.",
    sourceIds: ['client-work'],
  },
  [INTENTS.SKILLS]: {
    answer: "My toolkit includes Python, SQL, scikit-learn, PyTorch, TensorFlow, AWS, Power BI, Tableau, and Streamlit. For agents and retrieval work, I use tools such as Copilot Studio, n8n, CrewAI, LangChain, and FAISS.",
    sourceIds: ['skills'],
  },
  [INTENTS.CONTACT]: {
    answer: "You can reach me at dhawanpranav02@gmail.com or through the contact links on this page.",
    sourceIds: ['contact'],
  },
});

export const FALLBACKS = Object.freeze({
  [INTENTS.REFLECTIVE_AI]: {
    prompt: 'Share a brief first-person reflection on applying AI responsibly in professional workflows.',
    context: 'My professional focus includes applied AI and automation for recurring work. Approved considerations include data protection, secure knowledge access, human review, and responsible deployment.',
  },
  [INTENTS.REFLECTIVE_DATA]: {
    prompt: 'Share a brief first-person reflection on how data quality supports useful machine-learning work.',
    context: 'My professional work spans data preparation, analytics, machine learning, and model evaluation. Clear data and task-appropriate evaluation matter.',
  },
  [INTENTS.REFLECTIVE_PROCESS]: {
    prompt: 'Share a brief first-person reflection on simplifying recurring workflows while keeping people involved.',
    context: 'My professional work includes maintaining business systems, improving recurring workflows, and designing tools for those processes. User adoption and human review matter.',
  },
});

export const PRIVATE_ANSWER = "I keep private ventures and personal details off this portfolio, but I can talk about my professional work.";
export const UNSUPPORTED_ANSWER = "I can answer questions about my verified professional background, work, projects, skills, and education.";
