/**
 * The skill list. One line per skill: id | name | other spellings (comma separated) | learn page.
 * A spelling that starts with "=" is matched with its capital letters, so "excel at" is not read as Excel.
 * If an exact spelling starts with the name itself (React, =React), the name is not searched in any other form. Learn pages are the slugs in content/skills.
 */
export const categories = {
  languages: 'Programming languages', data: 'Data science and analytics', ai: 'Artificial intelligence and machine learning', cloud: 'Cloud and DevOps',
  backend: 'Backend development', frontend: 'Frontend development', databases: 'Databases', security: 'Cybersecurity', business: 'Business and consulting',
  domain: 'Domain-specific knowledge', tools: 'Tools and platforms',
} as const;
export type Category = keyof typeof categories;
export type Skill = { id: string; name: string; category: Category; learn: string | null; spellings: string[] };

const source: Record<Category, string> = {
  languages: `
python | Python | python3 | python
javascript | JavaScript | js,ecmascript,es6 | javascript
typescript | TypeScript | | typescript
java | Java | =Java,=JAVA,core java |
c | C | =C,embedded c,c programming,c language | c
cpp | C++ | cpp | c
csharp | C# | c sharp,csharp | csharp
go | Go | =Golang,=Go,golang |
rust | Rust | =Rust |
php | PHP | |
ruby | Ruby | =Ruby |
kotlin | Kotlin | |
swift | Swift | =Swift |
r | R | =R,r programming,rstudio |
scala | Scala | |
dart | Dart | =Dart |
bash | Bash | shell scripting,shell script,shell scripts | linux
sql | SQL | sql queries | sql
html | HTML | html5 | html
css | CSS | css3 | css`,
  data: `
pandas | Pandas | | pandas
numpy | NumPy | | pandas
matplotlib | Matplotlib | | pandas
seaborn | Seaborn | | pandas
excel | Excel | =Excel,ms excel,microsoft excel,advanced excel | excel
power-query | Power Query | | excel
power-bi | Power BI | powerbi | power-bi
dax | DAX | =DAX | power-bi
tableau | Tableau | | power-bi
looker | Looker | looker studio |
statistics | Statistics | statistical analysis,statistical modelling,statistical modeling | statistics
hypothesis-testing | Hypothesis testing | hypothesis tests | statistics
ab-testing | A/B testing | ab testing,a/b tests,a/b test | experiments
data-cleaning | Data cleaning | data wrangling,cleaned data,data preprocessing,data pre-processing | pandas
data-visualization | Data visualization | data visualisation | data-story
data-analysis | Data analysis | data analytics,exploratory data analysis,=EDA | data-story
data-modelling | Data modelling | data modeling,star schema | data-modelling
etl | ETL | =ETL,=ELT,data pipelines,data pipeline | pipelines
airflow | Apache Airflow | airflow | pipelines
dbt | dbt | =dbt,=DBT | pipelines
spark | Apache Spark | =Spark,pyspark,apache spark | spark
kafka | Apache Kafka | kafka | spark
hadoop | Hadoop | | spark
databricks | Databricks | | databricks
forecasting | Forecasting | time series,time-series | statistics`,
  ai: `
machine-learning | Machine learning | =ML,machine-learning | machine-learning
scikit-learn | scikit-learn | sklearn,scikit learn | machine-learning
xgboost | XGBoost | | machine-learning
feature-engineering | Feature engineering | | machine-learning
deep-learning | Deep learning | | deep-learning
tensorflow | TensorFlow | | deep-learning
keras | Keras | | deep-learning
pytorch | PyTorch | | deep-learning
neural-networks | Neural networks | neural network,=CNN,=RNN,=LSTM | deep-learning
computer-vision | Computer vision | image classification,object detection | deep-learning
opencv | OpenCV | open cv | deep-learning
nlp | Natural language processing | =NLP,text classification,sentiment analysis | deep-learning
hugging-face | Hugging Face | huggingface | fine-tuning
llm | Large language models | =LLM,=LLMs,large language model | prompting
generative-ai | Generative AI | genai,gen ai | prompting
prompt-engineering | Prompt engineering | | prompting
rag | Retrieval-augmented generation | =RAG,retrieval augmented generation | rag
vector-database | Vector databases | vector database,=FAISS,pinecone,chromadb | rag
langchain | LangChain | | rag
fine-tuning | Fine-tuning | fine tuning,finetuning,=LoRA,=QLoRA | fine-tuning
ai-agents | AI agents | ai agent,agentic ai,langgraph | agents
mlops | MLOps | | mlops
mlflow | MLflow | | mlops
model-deployment | Model deployment | model serving,deployed model,deployed the model | mlops`,
  cloud: `
aws | AWS | amazon web services,aws lambda,aws s3,=EC2 | cloud-core
azure | Azure | microsoft azure | cloud-core
gcp | Google Cloud | =GCP,google cloud platform | cloud-core
docker | Docker | dockerized,dockerised,docker compose | docker
kubernetes | Kubernetes | k8s | kubernetes
terraform | Terraform | | terraform
ansible | Ansible | | terraform
cicd | CI/CD | ci cd,continuous integration,continuous deployment | cicd
github-actions | GitHub Actions | | cicd
jenkins | Jenkins | | cicd
linux | Linux | ubuntu | linux
nginx | Nginx | | deployment
prometheus | Prometheus | | monitoring
grafana | Grafana | | monitoring
serverless | Serverless | | cloud-architecture`,
  backend: `
nodejs | Node.js | nodejs,node js | nodejs
express | Express | =Express,=ExpressJS,express.js,expressjs | nodejs
nestjs | NestJS | nest.js | nodejs
django | Django | | python
flask | Flask | =Flask | python
fastapi | FastAPI | fast api | python
spring-boot | Spring Boot | springboot |
spring | Spring | =Spring Framework,spring mvc |
hibernate | Hibernate | |
dotnet | .NET | asp.net,=.NET,.net core | csharp
laravel | Laravel | |
rails | Ruby on Rails | =Rails |
rest-api | REST APIs | rest api,restful,restful api,restful apis,rest services,rest endpoints | apis
graphql | GraphQL | | apis
microservices | Microservices | micro-services,microservice | cloud-architecture
authentication | Authentication | =JWT,oauth,oauth2,login system | auth
caching | Caching | | caching
rabbitmq | RabbitMQ | | caching
system-design | System design | | cloud-architecture`,
  frontend: `
react | React | =React,reactjs,react.js | react
nextjs | Next.js | nextjs,next js | react
redux | Redux | | react
angular | Angular | =Angular,=AngularJS,angular.js |
vue | Vue.js | vuejs,=Vue |
svelte | Svelte | |
tailwind | Tailwind CSS | tailwind,tailwindcss | css
bootstrap | Bootstrap | =Bootstrap | css
sass | Sass | =SASS,=Sass,scss | css
responsive-design | Responsive design | responsive web design,responsive web,media queries | css
accessibility | Accessibility | wcag,a11y | web-quality
react-native | React Native | | react-native
flutter | Flutter | =Flutter | mobile-ui
android | Android development | android sdk,android studio,android app | mobile-ui
ios | iOS development | =iOS,swiftui | mobile-ui
threejs | Three.js | threejs |`,
  databases: `
postgresql | PostgreSQL | postgres | sql
mysql | MySQL | | sql
sql-server | SQL Server | mssql,microsoft sql server | sql
oracle | Oracle Database | oracle db,pl/sql | sql
sqlite | SQLite | | app-data
mongodb | MongoDB | mongo db,mongoose | nodejs
redis | Redis | | caching
cassandra | Cassandra | | 
dynamodb | DynamoDB | | cloud-data
elasticsearch | Elasticsearch | elastic search | 
firebase | Firebase | firestore | app-data
supabase | Supabase | | app-data
snowflake | Snowflake | =Snowflake | cloud-data
bigquery | BigQuery | big query | cloud-data
redshift | Redshift | | cloud-data
database-design | Database design | database schema,schema design | data-modelling`,
  security: `
penetration-testing | Penetration testing | pentesting,vapt,penetration test | security-testing
owasp | OWASP | owasp top 10 | web-security
burp-suite | Burp Suite | burpsuite | web-security
nmap | Nmap | | security-testing
wireshark | Wireshark | | security-monitoring
metasploit | Metasploit | | security-testing
siem | SIEM | =SIEM | security-monitoring
splunk | Splunk | | security-monitoring
incident-response | Incident response | | security-monitoring
cryptography | Cryptography | encryption | cryptography
network-security | Network security | firewalls,firewall | networking
iam | Identity and access management | =IAM | cloud-security`,
  business: `
requirements | Requirements gathering | requirement gathering,requirements analysis,requirements elicitation,business requirements,=BRD,=FRD | product-research
stakeholder-management | Stakeholder management | stakeholder communication,stakeholder engagement | stakeholders
process-modelling | Process modelling | process modeling,process mapping,=BPMN,process flows | ux-flows
user-stories | User stories | user story | prioritising
agile | Agile | agile methodology | agile
scrum | Scrum | =Scrum | agile
market-research | Market research | competitor analysis | product-research
business-analysis | Business analysis | |
project-management | Project management | |
product-management | Product management | product roadmap | product-strategy
kpi | KPI tracking | =KPI,=KPIs,=OKRs | product-metrics
gap-analysis | Gap analysis | |
crm | CRM | =CRM | crm
financial-modelling | Financial modelling | financial modeling |
uat | User acceptance testing | =UAT |`,
  domain: `
fintech | Fintech | banking,payments,lending |
healthcare | Healthcare | clinical,hospital |
ecommerce | E-commerce | ecommerce,online store |
edtech | Education technology | edtech,e-learning |
supply-chain | Supply chain | logistics,inventory management |
insurance | Insurance | |
embedded-systems | Embedded systems | embedded system,microcontroller,microcontrollers | microcontrollers
iot | Internet of Things | =IoT,=IOT | sensors
robotics | Robotics | |
game-development | Game development | |`,
  tools: `
git | Git | =Git,=GIT,git version control | git
github | GitHub | | git
gitlab | GitLab | | git
jira | Jira | | agile
confluence | Confluence | =Confluence | agile
postman | Postman | | apis
figma | Figma | | figma
selenium | Selenium | | browser-testing
playwright | Playwright | =Playwright | browser-testing
cypress | Cypress | =Cypress | browser-testing
jest | Jest | =Jest | web-quality
pytest | pytest | |
junit | JUnit | |
unit-testing | Unit testing | unit tests,unit test | testing-basics
test-automation | Test automation | automation testing,automated testing,automated tests | browser-testing
manual-testing | Manual testing | test cases,test case | testing-basics
jupyter | Jupyter | jupyter notebook |
salesforce | Salesforce | | crm
sap | SAP | =SAP |
powerpoint | PowerPoint | ms powerpoint |
visio | Visio | |
unity | Unity | =Unity,unity3d | unity
arduino | Arduino | | microcontrollers
n8n | n8n | | automation
zapier | Zapier | | automation`,
};

export const skills: Skill[] = Object.entries(source).flatMap(([category, block]) => block.trim().split('\n').map((line) => {
  const [id, name, other = '', learn = ''] = line.split('|').map((s) => s.trim());
  const list = other.split(',').map((s) => s.trim()).filter(Boolean);
  return { id, name, category: category as Category, learn: learn || null, spellings: list.some((s) => s.toLowerCase().startsWith(`=${name.toLowerCase()}`)) ? list : [name, ...list] };
}));
const byId = new Map(skills.map((s) => [s.id, s]));
export const getSkill = (id: string) => byId.get(id);

/** Using the first skill needs the others. This makes them INFERRED, never confirmed. */
const impliedBy: Record<string, string[]> = {
  django: ['python'], flask: ['python'], fastapi: ['python'], pandas: ['python'], numpy: ['python'], 'scikit-learn': ['python', 'machine-learning'], pytorch: ['python', 'deep-learning'],
  tensorflow: ['deep-learning', 'machine-learning'], keras: ['python', 'deep-learning'], xgboost: ['machine-learning'], 'deep-learning': ['machine-learning'], 'neural-networks': ['deep-learning'],
  react: ['javascript'], nextjs: ['react', 'javascript'], redux: ['javascript'], angular: ['typescript'], vue: ['javascript'], nodejs: ['javascript'], express: ['nodejs', 'javascript'], nestjs: ['nodejs', 'typescript'],
  typescript: ['javascript'], 'react-native': ['react', 'javascript'], 'spring-boot': ['java', 'spring'], spring: ['java'], hibernate: ['java'], dotnet: ['csharp'], laravel: ['php'], rails: ['ruby'], flutter: ['dart'],
  postgresql: ['sql'], mysql: ['sql'], 'sql-server': ['sql'], oracle: ['sql'], sqlite: ['sql'], bigquery: ['sql'], snowflake: ['sql'], redshift: ['sql', 'aws'], dynamodb: ['aws'],
  kubernetes: ['docker'], 'github-actions': ['cicd', 'git'], jenkins: ['cicd'], github: ['git'], gitlab: ['git'], tailwind: ['css'], bootstrap: ['css'], sass: ['css'], dax: ['power-bi'], 'power-query': ['excel'],
  langchain: ['llm'], rag: ['llm'], 'prompt-engineering': ['llm'], scrum: ['agile'], selenium: ['test-automation'], playwright: ['test-automation'], cypress: ['test-automation'], pytest: ['unit-testing', 'python'], junit: ['unit-testing', 'java'], jest: ['unit-testing', 'javascript'], mlflow: ['mlops'],
};
export const implies = (id: string) => impliedBy[id] ?? [];

/** Similar skills that a person can move between. They are shown as related and are never counted as the same skill. */
const families: string[][] = [
  ['react', 'angular', 'vue', 'svelte'], ['django', 'flask', 'fastapi'], ['express', 'nestjs', 'fastapi', 'flask', 'django', 'spring-boot', 'laravel', 'rails', 'dotnet'],
  ['postgresql', 'mysql', 'sql-server', 'oracle', 'sqlite'], ['mongodb', 'dynamodb', 'cassandra', 'firebase'], ['snowflake', 'bigquery', 'redshift', 'databricks'],
  ['aws', 'azure', 'gcp'], ['tensorflow', 'pytorch', 'keras'], ['power-bi', 'tableau', 'looker'], ['matplotlib', 'seaborn'], ['jenkins', 'github-actions'], ['terraform', 'ansible'], ['selenium', 'playwright', 'cypress'],
  ['react-native', 'flutter', 'android', 'ios'], ['kafka', 'rabbitmq'], ['github', 'gitlab'], ['java', 'csharp', 'kotlin'], ['c', 'cpp'], ['javascript', 'typescript'], ['agile', 'scrum'], ['splunk', 'siem'], ['requirements', 'user-stories', 'business-analysis'], ['jest', 'pytest', 'junit'],
];
export const relatedTo = (id: string) => [...new Set(families.filter((f) => f.includes(id)).flat())].filter((x) => x !== id);

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]+');
const edge = (body: string, flags: string) => new RegExp(`(?<![A-Za-z0-9+#])(?:${body})(?![A-Za-z0-9+#]|\\.[a-z]|&[A-Z])`, flags);
/** Longer spellings first, so "React Native" is not read as "React". */
const table = (exact: boolean) => skills.flatMap((s) => s.spellings.filter((x) => x.startsWith('=') === exact).map((x) => ({ id: s.id, text: exact ? x.slice(1) : x }))).sort((a, b) => b.text.length - a.text.length);
const loose = table(false), strict = table(true);
const key = (t: string) => t.toLowerCase().replace(/[\s-]+/g, ' ');
const looseIds = new Map(loose.map((x) => [key(x.text), x.id])), strictIds = new Map(strict.map((x) => [x.text, x.id]));
const looseAll = edge(loose.map((x) => escape(x.text)).join('|'), 'gi'), strictAll = edge(strict.map((x) => escape(x.text)).join('|'), 'g');

export type Mention = { id: string; start: number; end: number };
/** Every known skill named in a piece of text, in reading order. A longer name wins over a shorter one inside it. */
export function mentions(text: string): Mention[] {
  const all: Mention[] = [];
  for (const m of text.matchAll(looseAll)) { const id = looseIds.get(key(m[0])); if (id) all.push({ id, start: m.index, end: m.index + m[0].length }); }
  for (const m of text.matchAll(strictAll)) { const id = strictIds.get(m[0]) ?? strictIds.get(m[0].replace(/[\s-]+/g, ' ')); if (id && !(id === 'go' && /^[\s-]+(?:to|live|through|above)\b/i.test(text.slice(m.index + 2)))) all.push({ id, start: m.index, end: m.index + m[0].length }); }
  all.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Mention[] = [];
  for (const m of all) if (!out.length || m.start >= out[out.length - 1].end) out.push(m);
  return out;
}

export const customId = (label: string) => `custom:${label.trim().toLowerCase().replace(/\s+/g, ' ')}`;
/** Turns any spelling into one skill id. Names we do not know become "custom:..." and are matched word for word. */
export function toSkillId(label: string): string {
  const t = label.trim();
  const direct = strictIds.get(t) ?? looseIds.get(key(t)) ?? skills.find((s) => s.name.toLowerCase() === t.toLowerCase())?.id ?? byId.get(key(t).replace(/ /g, '-'))?.id;
  return direct ?? customId(t);
}
export const skillName = (id: string) => byId.get(id)?.name ?? id.replace(/^custom:/, '');
export function findCustom(text: string, id: string): Mention[] {
  const words = id.replace(/^custom:/, '');
  return words ? [...text.matchAll(edge(escape(words), 'gi'))].map((m) => ({ id, start: m.index, end: m.index + m[0].length })) : [];
}
