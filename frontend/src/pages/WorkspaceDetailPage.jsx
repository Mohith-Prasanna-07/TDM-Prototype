import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  Briefcase, Users, Network, Play, Clock, Shield,
  ChevronRight, ArrowLeft, CheckCircle2, AlertCircle,
  Database, FileText, Activity,
} from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { blueprintWorkspaces, blueprintConnections, blueprintPipelines, maskedAssetSamples } from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import DataInventoryPage from './DataInventoryPage';
import DataClassificationPage from './DataClassificationPage';
import MaskingRulesPage from './MaskingRulesPage';
import CreatePipelinePage from './CreatePipelinePage';
import ExistingPipelinesPage from './ExistingPipelinesPage';
import MaskedAssetsPage from './MaskedAssetsPage';
import JobHistoryPage from './JobHistoryPage';

const ENV_BADGE = {
  PROD: 'bg-red-100 text-red-700',
  UAT: 'bg-yellow-100 text-yellow-700',
  QA: 'bg-blue-100 text-blue-700',
  DEV: 'bg-green-100 text-green-700',
};

const STATUS_BADGE = {
  Ready: 'bg-emerald-50 text-emerald-700',
  Draft: 'bg-slate-100 text-slate-600',
  'In Review': 'bg-yellow-50 text-yellow-700',
  Connected: 'bg-emerald-50 text-emerald-700',
  Disconnected: 'bg-red-50 text-red-700',
};

const TABS = [
  { label: 'Overview',          tab: '' },
  { label: 'Members',           tab: 'members' },
  { label: 'Connectors',        tab: 'connectors' },
  { label: 'Data Inventory',    tab: 'data-inventory' },
  { label: 'Classification',    tab: 'data-classification' },
  { label: 'Masking Rules',     tab: 'masking-rules' },
  { label: 'Create Pipeline',   tab: 'create-pipeline' },
  { label: 'Pipelines',         tab: 'pipelines' },
  { label: 'Masked Assets',     tab: 'masked-assets' },
  { label: 'Jobs',              tab: 'jobs' },
  { label: 'Job History',       tab: 'job-history' },
];

// Derive slug from name for URL matching
function wsSlug(name) {
  return name.toLowerCase().replace(/\s+/g, '-');
}

function OverviewTab({ workspace }) {
  const pipelines = blueprintPipelines.filter((p) => p.workspace === workspace.name);
  const assets = maskedAssetSamples.filter((a) => a.workspace === workspace.name);
  const totalTables = workspace.domains.reduce((s, d) => s + d.tables.length, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Domains', value: workspace.domains.length, icon: Database, helper: 'Business domains' },
          { label: 'Source Tables', value: totalTables, icon: FileText, helper: 'Across all domains' },
          { label: 'Pipelines', value: pipelines.length, icon: Play, helper: 'Configured pipelines' },
          { label: 'Masked Assets', value: assets.length, icon: Shield, helper: 'Output assets' },
        ].map((m) => (
          <Card key={m.label} className="rounded-2xl">
            <CardContent className="p-5 flex items-start gap-4">
              <div className="p-2 rounded-xl bg-indigo-50">
                <m.icon size={18} className="text-indigo-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">{m.value}</p>
                <p className="text-sm font-medium text-slate-700">{m.label}</p>
                <p className="text-xs text-slate-400 mt-0.5">{m.helper}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="rounded-2xl">
        <CardContent className="p-6">
          <h3 className="text-sm font-semibold text-slate-800 mb-4">Domains & Tables</h3>
          <div className="space-y-4">
            {workspace.domains.map((domain) => (
              <div key={domain.name} className="rounded-xl border border-slate-100 p-4 bg-slate-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-slate-800 text-sm">{domain.name}</span>
                  <span className="text-xs text-slate-400">{domain.asset}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {domain.tables.map((t) => (
                    <span key={t} className="text-xs bg-white border border-slate-200 rounded-md px-2 py-1 text-slate-600 font-mono">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {domain.pipelines.map((p) => (
                    <span key={p} className="text-xs bg-indigo-50 text-indigo-700 rounded-md px-2 py-1 flex items-center gap-1">
                      <Play size={10} /> {p}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MembersTab({ workspace }) {
  const members = [
    { name: workspace.owner, email: `${workspace.owner.toLowerCase().replace(' ', '.')}@org.com`, role: 'workspace_owner', joined: '2026-01-10' },
    { name: 'Dev User', email: 'developer@tdm.com', role: 'developer', joined: '2026-02-15' },
    { name: 'Viewer One', email: 'viewer@org.com', role: 'viewer', joined: '2026-03-20' },
  ];
  const ROLE_BADGE = {
    workspace_owner: 'bg-indigo-50 text-indigo-700',
    developer: 'bg-green-50 text-green-700',
    viewer: 'bg-slate-100 text-slate-600',
  };
  return (
    <Card className="rounded-2xl">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-800">Workspace Members</h3>
          <Button variant="outline" className="rounded-xl text-xs">Invite Member</Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.email} className="bg-white">
                  <td className="px-4 py-3 font-medium text-slate-800">{m.name}</td>
                  <td className="px-4 py-3 text-slate-500">{m.email}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${ROLE_BADGE[m.role]}`}>{m.role}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{m.joined}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function ConnectorsTab() {
  return (
    <Card className="rounded-2xl">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-800">Connectors</h3>
          <Button variant="outline" className="rounded-xl text-xs">Add Connector</Button>
        </div>
        <div className="space-y-3">
          {blueprintConnections.map((conn) => (
            <div key={conn.name} className="flex items-start justify-between rounded-xl border border-slate-100 p-4 bg-slate-50">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <Network size={16} className="text-indigo-500" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{conn.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{conn.connection}</p>
                  <p className="text-xs text-slate-400 mt-1">{conn.purpose}</p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 flex-shrink-0 ml-4">
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_BADGE[conn.status] || 'bg-slate-100 text-slate-500'}`}>
                  {conn.status}
                </span>
                <span className="text-xs text-slate-400">{conn.type} · {conn.sourceType}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function PipelinesTab({ workspace }) {
  const pipelines = blueprintPipelines.filter((p) => p.workspace === workspace.name);
  return (
    <Card className="rounded-2xl">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-800">Pipelines</h3>
          <Button variant="outline" className="rounded-xl text-xs">New Pipeline</Button>
        </div>
        {pipelines.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-400">No pipelines in this workspace yet.</div>
        ) : (
          <div className="space-y-3">
            {pipelines.map((p) => (
              <div key={p.name} className="rounded-xl border border-slate-100 p-4 bg-slate-50 flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{p.name}</p>
                  <p className="text-xs text-slate-500 mt-1">Source: {p.source} → Target: {p.target}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {p.tables.map((t) => (
                      <span key={t} className="text-xs bg-white border border-slate-200 rounded px-2 py-0.5 text-slate-500 font-mono">{t}</span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2 ml-4 flex-shrink-0">
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_BADGE[p.status] || 'bg-slate-100 text-slate-500'}`}>{p.status}</span>
                  <span className="text-xs text-slate-400">Last: {p.lastRun}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function JobsTab({ workspace }) {
  const assets = maskedAssetSamples.filter((a) => a.workspace === workspace.name);
  return (
    <Card className="rounded-2xl">
      <CardContent className="p-6">
        <h3 className="text-sm font-semibold text-slate-800 mb-4">Masked Output Jobs</h3>
        {assets.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-400">No jobs have run in this workspace yet.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Asset</th>
                  <th className="px-4 py-3 font-medium">Sandbox</th>
                  <th className="px-4 py-3 font-medium">Tables</th>
                  <th className="px-4 py-3 font-medium">Rows</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((a) => (
                  <tr key={a.asset} className="bg-white">
                    <td className="px-4 py-3 font-medium text-slate-800">{a.asset}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{a.sandbox}</td>
                    <td className="px-4 py-3 text-slate-600">{a.tables.join(', ')}</td>
                    <td className="px-4 py-3 text-slate-900 font-medium">{a.rows}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_BADGE[a.status] || 'bg-slate-100 text-slate-500'}`}>{a.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MaskingRulesTab() {
  const rules = [
    { column: 'ssn', rule: 'Partial Masking', scope: 'org', locked: true, override: false },
    { column: 'email', rule: 'Fake Value', scope: 'workspace', locked: false, override: true },
    { column: 'date_of_birth', rule: 'Date Shift', scope: 'workspace', locked: false, override: true },
    { column: 'patient_id', rule: 'Hash', scope: 'org', locked: true, override: false },
    { column: 'phone_number', rule: 'Fake Value', scope: 'workspace', locked: false, override: true },
  ];
  return (
    <Card className="rounded-2xl">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-800">Effective Masking Rules</h3>
          <Button variant="outline" className="rounded-xl text-xs">Add Rule</Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Column Pattern</th>
                <th className="px-4 py-3 font-medium">Rule</th>
                <th className="px-4 py-3 font-medium">Scope</th>
                <th className="px-4 py-3 font-medium">Dev Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rules.map((r) => (
                <tr key={r.column} className="bg-white">
                  <td className="px-4 py-3 font-mono text-slate-800">{r.column}</td>
                  <td className="px-4 py-3 text-slate-700">{r.rule}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${r.scope === 'org' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
                      {r.scope}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {r.override
                      ? <span className="flex items-center gap-1 text-emerald-600 text-xs"><CheckCircle2 size={13} /> Allowed</span>
                      : <span className="flex items-center gap-1 text-red-500 text-xs"><AlertCircle size={13} /> Locked</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export default function WorkspaceDetailPage() {
  const { wsId, tab = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin } = useAuth();

  const workspace = blueprintWorkspaces.find((w) => wsSlug(w.name) === wsId);
  const basePath = isAdmin ? '/admin' : '/dev';

  // Derive active tab from URL
  const pathSuffix = location.pathname.replace(`${basePath}/workspaces/${wsId}`, '').replace(/^\//, '');
  const activeTab = TABS.find((t) => t.tab === pathSuffix) || TABS[0];

  if (!workspace) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-slate-500 text-sm">Workspace not found.</p>
        <Button variant="outline" onClick={() => navigate(`${basePath}/dashboard`)}>Back to Dashboard</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <button onClick={() => navigate(`${basePath}/dashboard`)} className="hover:text-indigo-600 flex items-center gap-1">
          <ArrowLeft size={14} /> Dashboard
        </button>
        <ChevronRight size={14} />
        <span className="text-slate-700 font-medium">{workspace.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100">
            <Briefcase size={22} className="text-indigo-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{workspace.name}</h1>
            <p className="text-sm text-slate-500 mt-1">{workspace.description}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${ENV_BADGE[workspace.environment] || 'bg-slate-100 text-slate-600'}`}>
                {workspace.environment}
              </span>
              <span className="text-xs text-slate-400">Owner: {workspace.owner}</span>
            </div>
          </div>
        </div>
        <Button className="rounded-xl">Run Pipeline</Button>
      </div>



      {/* Tab Content */}
      {activeTab.tab === '' && <OverviewTab workspace={workspace} />}
      {activeTab.tab === 'members' && <MembersTab workspace={workspace} />}
      {activeTab.tab === 'connectors' && <ConnectorsTab />}
      {activeTab.tab === 'data-inventory' && <DataInventoryPage />}
      {activeTab.tab === 'data-classification' && <DataClassificationPage />}
      {activeTab.tab === 'masking-rules' && <MaskingRulesTab />}
      {activeTab.tab === 'create-pipeline' && <CreatePipelinePage />}
      {activeTab.tab === 'pipelines' && <PipelinesTab workspace={workspace} />}
      {activeTab.tab === 'masked-assets' && <MaskedAssetsPage />}
      {activeTab.tab === 'jobs' && <JobsTab workspace={workspace} />}
      {activeTab.tab === 'job-history' && <JobHistoryPage />}
    </div>
  );
}
