export const API_BASE_URL = 'http://127.0.0.1:8000';

export const sampleColumns = [
  { name: 'customer_id', type: 'string', pii: true, rule: 'Hash' },
  { name: 'full_name', type: 'string', pii: true, rule: 'Fake Value' },
  { name: 'email', type: 'string', pii: true, rule: 'Fake Value' },
  { name: 'phone_number', type: 'string', pii: true, rule: 'Fake Value' },
  { name: 'date_of_birth', type: 'date', pii: true, rule: 'Date Shift' },
  { name: 'city', type: 'string', pii: false, rule: 'No Masking' },
  { name: 'account_balance', type: 'decimal', pii: false, rule: 'No Masking' },
];

export const blueprintWorkspaces = [
  {
    name: 'Claims Modernization',
    owner: 'Priya Shah',
    environment: 'DEV',
    description:
      'Workspace for claims source systems, sandbox schemas, masked data, and QA-ready pipelines.',
    domains: [
      {
        name: 'Claims',
        asset: 'Claims Core Asset',
        tables: ['patient_records', 'appointments', 'insurance_claims'],
        pipelines: ['Claims_Daily_Masking', 'Claims_QA_Subset'],
      },
      {
        name: 'Provider',
        asset: 'Provider Reference Asset',
        tables: ['doctor_reference', 'department_reference'],
        pipelines: ['Provider_Weekly_Masking'],
      },
    ],
  },
  {
    name: 'Customer 360 QA',
    owner: 'Alex Chen',
    environment: 'QA',
    description:
      'Workspace for customer profile testing, contact masking, and regression-ready datasets.',
    domains: [
      {
        name: 'Customer',
        asset: 'Customer Golden Record',
        tables: ['customer_profile', 'customer_contact', 'customer_address'],
        pipelines: ['C360_Nightly_Masking'],
      },
      {
        name: 'Preferences',
        asset: 'Marketing Preference Asset',
        tables: ['email_preferences', 'sms_preferences'],
        pipelines: ['Preference_Masking_Weekly'],
      },
    ],
  },
  {
    name: 'Salesforce Sandbox',
    owner: 'Maya Patel',
    environment: 'UAT',
    description:
      'Workspace for CRM object extraction and masked sandbox refresh validation.',
    domains: [
      {
        name: 'CRM',
        asset: 'CRM Lead Asset',
        tables: ['account', 'contact', 'lead', 'opportunity', 'case'],
        pipelines: ['SFDC_Sandbox_Refresh'],
      },
    ],
  },
];

export const blueprintConnections = [
  {
    name: 'SQL_PROD_HEALTHCARE',
    type: 'SQL Server',
    sourceType: 'DB',
    connection: 'sql-prod.company.com:1433/DDB',
    status: 'Connected',
    purpose: 'Production-like source metadata and schema discovery',
  },
  {
    name: 'DBX_TDM_MASKED',
    type: 'Databricks',
    sourceType: 'Target',
    connection: 'healthcare_catalog.patient_schema',
    status: 'Connected',
    purpose: 'Masked test data landing and execution orchestration',
  },
  {
    name: 'SQL_QA_MASKED',
    type: 'SQL Server',
    sourceType: 'Target',
    connection: 'sql-qa.company.com:1433/TDM_QA',
    status: 'Draft',
    purpose: 'QA target for project-specific sandbox outputs',
  },
  {
    name: 'SFTP_MEMBER_FEED',
    type: 'SFTP',
    sourceType: 'File',
    connection: 'sftp://feeds.company.com/inbound/member',
    status: 'Connected',
    purpose: 'Future file-based source ingestion',
  },
];

export const blueprintPipelines = [
  {
    name: 'Claims_Daily_Masking',
    workspace: 'Claims Modernization',
    source: 'SQL_PROD_HEALTHCARE',
    target: 'DBX_TDM_MASKED',
    sandbox: 'person_a_project_001_dev_schema',
    lastRun: '2026-06-12 08:30 AM',
    tables: ['patient_records', 'appointments', 'insurance_claims'],
    status: 'Ready',
  },
  {
    name: 'Patient_QA_Refresh',
    workspace: 'Claims Modernization',
    source: 'SQL_PROD_HEALTHCARE',
    target: 'SQL_QA_MASKED',
    sandbox: 'person_b_project_002_qa_schema',
    lastRun: '2026-06-11 09:15 PM',
    tables: ['patient_records', 'insurance_claims'],
    status: 'Draft',
  },
  {
    name: 'Regression_Claims_Masking',
    workspace: 'Customer 360 QA',
    source: 'SQL_PROD_HEALTHCARE',
    target: 'DBX_TDM_MASKED',
    sandbox: 'person_c_project_003_regression_schema',
    lastRun: 'Not executed yet',
    tables: ['patient_records', 'appointments', 'insurance_claims', 'customer_profile'],
    status: 'In Review',
  },
];

export const maskedAssetSamples = [
  {
    asset: 'Patient Records Masked Asset',
    workspace: 'Claims Modernization',
    sandbox: 'person_a_project_001_dev_schema',
    tables: ['patient_records', 'appointments'],
    rows: '150',
    status: 'Ready',
  },
  {
    asset: 'Claims QA Masked Asset',
    workspace: 'Claims Modernization',
    sandbox: 'person_b_project_002_qa_schema',
    tables: ['patient_records', 'insurance_claims'],
    rows: '250',
    status: 'Ready',
  },
  {
    asset: 'Regression Masked Asset',
    workspace: 'Customer 360 QA',
    sandbox: 'person_c_project_003_regression_schema',
    tables: ['patient_records', 'appointments', 'insurance_claims'],
    rows: '375',
    status: 'Draft',
  },
];
