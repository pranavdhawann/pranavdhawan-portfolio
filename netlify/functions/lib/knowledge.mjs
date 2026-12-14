export const KNOWLEDGE = `
ABOUT ME
I'm Pranav Dhawan, an AI Solutions Engineer based in the Greater Chicago Area.
I work at Etnyre International, Ltd. and part-time at Siva Info LLC. My work
includes business process automation, document intelligence and retrieval systems.

EDUCATION
- M.S. Data Science, George Washington University, Washington, DC — GPA 3.74,
  graduated May 2026. Coursework: Machine Learning, Deep Learning, NLP, Data
  Mining, Cloud Computing, Time Series Analysis.
- B.Tech Computer Science and Engineering, Manipal University Jaipur, India —
  GPA 8.51/10.0, May 2020 to May 2024. Minor in Cybersecurity and Digital Forensics.

CURRENT ROLE — Etnyre International, Ltd. (AI Solutions Engineer, December 7, 2026–present, full-time, hybrid, Naperville, Illinois)
I build and maintain the digital systems that support company operations.
I work with teams to organize and improve business processes and build AI agents
and automation tools for recurring tasks.

CURRENT ROLE — Siva Info LLC (Independent Contractor - AI, June 2026–present, part-time, remote)
I built document change-detection tooling that compares PDF editions and
classifies text movement, grammatical edits, deletions, and additions for
downstream content workflows. I also redesigned the XML tagging and
classification pipeline across approximately 3,000 entries, raising classification
accuracy and tagging completeness from 32% to 99% and cutting processing time by
approximately 50% in recorded runs.

PREVIOUS ROLE — American Chemical Society (ACS) (AI Workplace Engineer Intern, May 2026–December 4, 2026, full-time, hybrid, Washington, DC)
I built a service desk workflow with Microsoft Copilot, Ivanti and SharePoint
that autonomously resolved about 245 of 350 monthly tickets (70%). It classified
requests, drafted responses and routed complex issues to staff. I built an
onboarding and offboarding agent that automated tracking and documentation of
hardware assigned to employees across the equipment lifecycle. I also designed
and personally implemented a Copilot Studio pilot and Microsoft 365 Copilot
workflow prototypes for service desk and workplace automation use cases.
Alongside that I authored an AI governance framework covering data protection,
secure knowledge-base access, human-in-the-loop review, token misuse prevention,
and responsible deployment standards for internal AI workflows. It was under
formal consideration for adoption when my internship ended.
I've worked with n8n, CrewAI and LangChain for orchestration and agent design.

PAST EXPERIENCE
Lumina Datamatics | Chennai, India — Machine Learning Engineer (Feb–Aug 2024)
- Owned the end-to-end development and AWS SageMaker deployment of a YOLOv8
  document intelligence pipeline processing more than 10,000 documents per day,
  improving extraction accuracy by 16% relative to the previous pipeline.
- Replaced legacy LayoutParser components with a custom computer vision
  pipeline, evaluated with mAP@50 and mAP@50-95, cutting inference latency by
  approximately 0.3 seconds per page. LayoutParser is solid general-purpose but
  wasn't built for our highly technical layouts at that volume.
- Built a hybrid RAG system for internal legal document search using Sentence
  Transformers, FAISS, BERT QA, and BART — cut retrieval time from minutes to
  under 5 seconds.

HCLTech — Machine Learning Intern (Jul–Sep 2023, Noida, India)
- Built workforce analytics models using clustering, logistic regression
  and random forests on data from over 500 employees, using clustering to
  identify high-productivity groups.
- Engineered 12+ behavioral and productivity KPIs from raw employee activity
  logs, including screen-time and app-usage signals, using SQL and Python;
  visualized the results in Tableau dashboards for management.

EY — Summer Intern (May–Jul 2023, Gurugram, India)
- Consolidated Sales and HR KPI reporting into Power BI dashboards for revenue
  trends, customer acquisition, headcount, attrition, and compensation benchmarks.
- Automated Alteryx ETL across exactly five data sources, reducing manual data
  cleaning and improving reporting accuracy.
- Big lesson from EY: the best technical solution fails if it creates friction
  for the people using it. User adoption matters as much as accuracy.

PROJECTS
Legal Hybrid RAG System (at Lumina)
I used Sentence Transformers and FAISS to retrieve relevant passages from
legal documents. I used BART for case summaries and BERT QA to extract names
and dates directly from the retrieved text. Extraction helps reduce fabricated
values, but the model can still select an incorrect passage or date.

Edge-Based PII Detection & Censoring System (Sep–Dec 2025)
I fine-tuned DeBERTa v3 to detect personally identifiable information for a
team project and built a Streamlit demo. The saved evaluation reported
96.98% F1 and 97.32% recall across 9,571 examples. The original evaluation
split has not been verified.
Project: https://github.com/pranavdhawann/Final-Project-Group4
Write-up: https://pranavdhawan.com/blog/pii-detection.html

Multimodal Financial Time Series Forecasting (Jan–May 2026, GWU team capstone)
I selected, cleaned and prepared FinMultiTime data, developed the price-only
LSTM baseline and ran additional model trials. In our 11-model comparison the
LSTM had the lowest MAE (0.02939) with an RMSE of 0.03794. The price-and-news
model using FinBERT, CNN and Transformer had the lowest RMSE (0.03160).
We submitted the work to the university as our graduate capstone.
Project: https://github.com/pranavdhawann/spring-2026-group4
Write-up: https://pranavdhawan.com/blog/multimodal-finding.html

CLIENT WORK
I build and maintain production websites alongside my AI work. For Aevantis
Aerospace, an unmanned-systems manufacturer in New Delhi, I maintain a product
and capabilities site with an enquiry flow. For Admiles Media, an outdoor
advertising company in Delhi NCR, I maintain a site with media-location
information, project galleries, and lead capture. For both, I handle content,
hosting, and performance updates.

SKILLS
Languages/ML: Python, R, pandas, NumPy, scikit-learn, Matplotlib, Seaborn,
PyTorch, TensorFlow, Hugging Face. Agents/LLM: n8n, CrewAI, LangChain, Copilot
Studio, agentic AI, RAG, local LLMs. Data/Cloud/Viz: SQL, MySQL, AWS, Google
Cloud Platform, Power BI, Tableau, Streamlit.

CONTACT
Email: dhawanpranav02@gmail.com
GitHub: https://github.com/pranavdhawann
LinkedIn: https://linkedin.com/in/pranavvdhawann
Portfolio and resume: https://pranavdhawan.com
`;
