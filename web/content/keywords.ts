/**
 * Words the resume check looks for, per skill. "Shown name|other spelling|other spelling".
 * Start a spelling with = when capital letters matter, so "excel at" is not read as Excel.
 */
export const keywords: Record<string, string[]> = {
  html: ['HTML|HTML5'], css: ['CSS|CSS3', 'Responsive design|responsive web|media queries', 'Tailwind CSS|Tailwind', 'Bootstrap', 'Sass|SCSS'],
  javascript: ['JavaScript|ES6|ECMAScript'], typescript: ['TypeScript'], react: ['React|=React|ReactJS|React.js', 'Next.js|NextJS', 'Redux'],
  'web-quality': ['Accessibility|WCAG|a11y', 'Lighthouse', 'Jest|Vitest', 'Web performance|Core Web Vitals'],
  nodejs: ['Node.js|NodeJS', 'Express|=Express|Express.js', 'MongoDB|Mongoose'], auth: ['Authentication|login system', 'JWT|JSON Web Token', 'OAuth|OAuth2'],
  caching: ['Redis', 'Caching|cache', 'RabbitMQ|message queue'], deployment: ['Deployment|deployed', 'Vercel|Netlify', 'Nginx'],
  python: ['Python', 'Flask', 'Django', 'FastAPI'], sql: ['SQL', 'MySQL', 'PostgreSQL|Postgres'], git: ['Git', 'GitHub|GitLab'], apis: ['REST API|REST APIs|RESTful', 'API integration|APIs', 'Postman'],
  docker: ['Docker', 'Docker Compose', 'Containers|containerization|containerisation'], linux: ['Linux|Ubuntu', 'Bash|shell scripting|shell script'],
  networking: ['TCP/IP', 'DNS', 'Subnetting|subnet', 'Routing and switching|routing|CCNA', 'VPN'], terraform: ['Terraform', 'Infrastructure as Code|IaC', 'Ansible'],
  excel: ['Excel|=Excel|MS Excel|Microsoft Excel', 'Pivot tables|pivot table', 'VLOOKUP|XLOOKUP', 'Power Query'], statistics: ['Statistics|statistical', 'Hypothesis testing', 'Regression', 'Probability'],
  'power-bi': ['Power BI|PowerBI', 'DAX', 'Dashboards|dashboard', 'Tableau'], pandas: ['Pandas', 'NumPy', 'Data cleaning|data wrangling', 'Matplotlib|Seaborn'],
  'data-story': ['Data visualization|data visualisation', 'Reporting|reports', 'Insights'], experiments: ['A/B testing|AB testing|A/B tests', 'Experiment design|design of experiments'],
  maths: ['Linear algebra', 'Calculus', 'Probability'], 'machine-learning': ['Machine Learning', 'scikit-learn|sklearn', 'Classification', 'Feature engineering', 'XGBoost'],
  'deep-learning': ['Deep Learning', 'PyTorch', 'TensorFlow|Keras', 'Neural networks|neural network|CNN|RNN', 'Computer vision|OpenCV', 'NLP|natural language processing'],
  mlops: ['MLOps', 'MLflow', 'Model deployment|deployed models|model serving', 'Model monitoring'], prompting: ['Prompt engineering|prompting', 'LLM|LLMs|large language models|large language model', 'Generative AI|GenAI', 'OpenAI|OpenAI API|Gemini API|Claude API'],
  rag: ['RAG|retrieval-augmented generation|retrieval augmented generation', 'Vector database|FAISS|Pinecone|Chroma|ChromaDB', 'Embeddings', 'LangChain'], agents: ['AI agents|agentic AI|AI agent', 'LangGraph', 'MCP|Model Context Protocol', 'Tool calling|function calling'],
  evals: ['Evaluation|LLM evaluation', 'Guardrails'], automation: ['n8n', 'Zapier|Make.com', 'Workflow automation|automation', 'Webhooks|webhook'],
  'data-modelling': ['Data modelling|data modeling', 'Star schema', 'Normalization|normalisation'], pipelines: ['ETL|ELT', 'Data pipelines|data pipeline', 'Airflow|Apache Airflow', 'dbt'], spark: ['Spark|=Spark|Apache Spark|PySpark', 'Kafka|Apache Kafka', 'Hadoop'], 'cloud-data': ['Data warehouse|data warehousing', 'BigQuery', 'Snowflake', 'Amazon S3|AWS S3', 'Redshift'],
  'mobile-ui': ['Mobile UI|mobile design', 'Material Design'], 'react-native': ['React Native', 'Expo|=Expo'], 'device-features': ['Push notifications', 'Location services|GPS'], 'app-data': ['Firebase|Firestore', 'SQLite', 'Offline storage|AsyncStorage'], 'app-release': ['Google Play|Play Store|Play Console', 'App Store'],
  csharp: ['C#'], unity: ['Unity|=Unity|Unity3D', 'Unreal Engine'], 'game-maths': ['Game physics|physics engine', 'Vectors'], 'game-graphics': ['Shaders|shader', 'Blender|=Blender', 'Animation'], 'game-audio': ['Sound design|game audio'], 'game-design': ['Game design|level design', 'Gameplay'],
  c: ['C programming|Embedded C|C language|C/C++|=C', 'C++'], electronics: ['Circuit design|circuits|electronics', 'PCB design|PCB'], microcontrollers: ['Microcontrollers|microcontroller', 'Arduino', 'ESP32|ESP8266', 'STM32|ARM Cortex', 'Raspberry Pi'], sensors: ['Sensors|sensor', 'IoT|Internet of Things'], protocols: ['I2C', 'SPI|=SPI', 'UART', 'CAN bus|=CAN'], rtos: ['RTOS|FreeRTOS', 'Interrupts'],
  cicd: ['CI/CD|CI CD|continuous integration', 'GitHub Actions', 'Jenkins'], kubernetes: ['Kubernetes|K8s', 'Helm|=Helm'], monitoring: ['Monitoring', 'Prometheus', 'Grafana', 'Logging|ELK'],
  'cloud-core': ['AWS|Amazon Web Services', 'Azure', 'Google Cloud|GCP', 'EC2'], 'cloud-security': ['IAM', 'Cloud security', 'Security groups'], 'cloud-cost': ['Cost optimization|cost optimisation', 'High availability', 'Load balancing|load balancer|auto scaling'],
  'web-security': ['OWASP|OWASP Top 10', 'SQL injection|XSS|cross-site scripting', 'Burp Suite'], cryptography: ['Encryption|cryptography', 'SSL/TLS|TLS|SSL'], 'security-testing': ['Penetration testing|pentesting|VAPT', 'Nmap', 'Kali Linux|=Kali', 'Metasploit', 'Vulnerability assessment'], 'security-monitoring': ['SIEM|Splunk|Wazuh', 'Incident response', 'SOC|=SOC', 'Wireshark'],
  'testing-basics': ['Test cases|test case', 'Manual testing', 'Regression testing', 'Jira|JIRA', 'Bug reports|bug tracking|defect'], 'api-testing': ['API testing', 'Postman'], 'browser-testing': ['Selenium', 'Playwright|=Playwright|Cypress', 'Test automation|automation testing'], 'load-testing': ['JMeter|k6', 'Performance testing|load testing'],
  'user-research': ['User research|user interviews', 'Personas|persona', 'Surveys|survey'], 'ux-flows': ['User flows|user flow', 'Information architecture', 'User journey|journey map'], wireframes: ['Wireframes|wireframing|wireframe', 'Prototyping|prototype|prototypes'], 'visual-design': ['Typography', 'Visual design|UI design', 'Color theory|colour theory'], figma: ['Figma', 'Adobe XD|Photoshop|Illustrator'], 'design-systems': ['Design systems|design system'], 'usability-testing': ['Usability testing|user testing'],
  'product-research': ['Market research', 'Competitor analysis|competitive analysis', 'Customer interviews|user interviews'], 'product-strategy': ['Product strategy', 'Product roadmap|roadmap', 'Go-to-market'], prioritising: ['Prioritization|prioritisation|RICE|MoSCoW', 'User stories|user story', 'PRD|product requirements', 'Backlog'], agile: ['Agile', 'Scrum|Scrum Master', 'Sprint planning|sprints|sprint', 'Jira|JIRA', 'Kanban'], 'product-metrics': ['KPIs|KPI|OKRs', 'Product analytics|Google Analytics|Mixpanel', 'Retention|conversion rate'], stakeholders: ['Stakeholder management|stakeholders', 'Communication', 'Presentations|presentation', 'Leadership|led a team'],
  industry: ['SDLC|software development life cycle', 'Jira|JIRA', 'Documentation', 'Client communication|client-facing|client facing', 'Internship|intern'], leadership: ['Leadership|led a team|team lead', 'Mentoring|mentored', 'Team management|managed a team'], crm: ['CRM', 'Salesforce', 'HubSpot|Zoho|Zoho CRM', 'Sales pipeline|lead management'],
  'fine-tuning': ['Fine-tuning|fine tuning|finetuning', 'Hugging Face|HuggingFace', 'LoRA|=LoRA|QLoRA|PEFT', 'Quantization|quantisation'], 'model-serving': ['Model serving|model inference', 'vLLM', 'Triton|TorchServe|BentoML'], gpu: ['GPU|GPUs', 'CUDA', 'Distributed training'], databricks: ['Databricks', 'Delta Lake|Delta tables', 'Lakehouse', 'MLflow'],
  'cloud-architecture': ['Cloud architecture|solution architecture|solutions architect', 'Microservices', 'System design', 'Serverless|AWS Lambda'],
};

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]+');
const has = (text: string, spelling: string) => {
  const exact = spelling.startsWith('=');
  return new RegExp(`(?<![A-Za-z0-9+#])${escape(exact ? spelling.slice(1) : spelling)}(?![A-Za-z0-9+#])`, exact ? '' : 'i').test(text);
};
/** Splits an entry into the name to show and a test. If any spelling starts with "=", the shown name is not searched by itself. */
export function find(text: string, entry: string): { name: string; found: boolean } {
  const [name, ...rest] = entry.split('|');
  const spellings = rest.some((r) => r.startsWith('=')) ? rest : [name, ...rest];
  return { name, found: spellings.some((s) => has(text, s)) };
}
