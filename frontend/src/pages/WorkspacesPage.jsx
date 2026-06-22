import { useEffect, useState } from 'react';
import axios from 'axios';
import { Briefcase, Database, Layers, Shield, ChevronDown } from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { blueprintWorkspaces, maskedAssetSamples, API_BASE_URL } from '../lib/constants';

export default function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState(blueprintWorkspaces);
  const [selectedWorkspaceName, setSelectedWorkspaceName] = useState(blueprintWorkspaces[0]?.name || '');
  const [sandboxes, setSandboxes] = useState([]);
  const [loadingSandboxes, setLoadingSandboxes] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState('');
  const [workspaceError, setWorkspaceError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [showExistingWorkspaceDetails, setShowExistingWorkspaceDetails] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [newWorkspaceCreatedBy, setNewWorkspaceCreatedBy] = useState('Admin User');
  const [newWorkspaceDescription, setNewWorkspaceDescription] = useState('');
  const [newWorkspaceOwner, setNewWorkspaceOwner] = useState('');
  const [newWorkspaceEnvironment, setNewWorkspaceEnvironment] = useState('Dev');
  const [openDomainKeys, setOpenDomainKeys] = useState({});
  const [openSandboxIds, setOpenSandboxIds] = useState({});

  const selectedWorkspace =
    workspaces.find((workspace) => workspace.name === selectedWorkspaceName) || workspaces[0];

  const fetchSandboxes = async () => {
    try {
      setLoadingSandboxes(true);
      const response = await axios.get(`${API_BASE_URL}/sandboxes`);
      if (response.data.status === 'SUCCESS') {
        setSandboxes(response.data.sandboxes || []);
      }
    } catch (err) {
      console.error(err);
      setWorkspaceError('Unable to load sandbox schemas from backend.');
    } finally {
      setLoadingSandboxes(false);
    }
  };

  useEffect(() => { fetchSandboxes(); }, []);

  const resetCreateWorkspaceForm = () => {
    setNewWorkspaceName('');
    setNewWorkspaceCreatedBy('Admin User');
    setNewWorkspaceDescription('');
    setNewWorkspaceOwner('');
    setNewWorkspaceEnvironment('Dev');
  };

  const createWorkspace = () => {
    setWorkspaceMessage('');
    setWorkspaceError('');
    const workspaceName = newWorkspaceName.trim();
    if (!workspaceName) { setWorkspaceError('Please enter a workspace name.'); return; }
    if (workspaces.some((ws) => ws.name.toLowerCase() === workspaceName.toLowerCase())) {
      setWorkspaceError('A workspace with this name already exists.');
      return;
    }
    const workspace = {
      name: workspaceName,
      owner: newWorkspaceOwner.trim() || newWorkspaceCreatedBy.trim() || 'Admin User',
      createdBy: newWorkspaceCreatedBy.trim() || 'Admin User',
      date: new Date().toISOString().slice(0, 10),
      environment: newWorkspaceEnvironment,
      description: newWorkspaceDescription.trim() || 'Workspace created for source metadata, sandbox schemas, masked outputs, and pipeline execution.',
      status: 'Active',
      domains: [],
      pipelines: [],
    };
    setWorkspaces((current) => [workspace, ...current]);
    setSelectedWorkspaceName(workspace.name);
    setShowExistingWorkspaceDetails(true);
    setWorkspaceMessage(`Workspace ${workspace.name} created successfully.`);
    setIsCreateOpen(false);
    resetCreateWorkspaceForm();
  };

  const toggleDomain = (domainName) => {
    const key = `${selectedWorkspace?.name || 'workspace'}-${domainName}`;
    setOpenDomainKeys((current) => ({ ...current, [key]: !current[key] }));
  };

  const isDomainOpen = (domainName) => {
    const key = `${selectedWorkspace?.name || 'workspace'}-${domainName}`;
    return Boolean(openDomainKeys[key]);
  };

  const toggleSandbox = (sandboxId) => {
    setOpenSandboxIds((current) => ({ ...current, [sandboxId]: !current[sandboxId] }));
  };

  const expandAllSandboxes = () => {
    const updated = {};
    sandboxes.forEach((sandbox) => { updated[sandbox.sandbox_id] = true; });
    setOpenSandboxIds(updated);
  };

  const collapseAllSandboxes = () => { setOpenSandboxIds({}); };

  const totalDomains = workspaces.reduce((sum, ws) => sum + ws.domains.length, 0);
  const sourceAssets = workspaces.reduce((sum, ws) => sum + ws.domains.reduce((inner, domain) => inner + domain.tables.length, 0), 0);
  const maskedAssets = maskedAssetSamples.length;
  const totalSandboxTables = sandboxes.reduce((count, sandbox) => count + (sandbox.selected_tables?.length || 0), 0);

  const tableUsage = sandboxes.reduce((acc, sandbox) => {
    (sandbox.selected_tables || []).forEach((table) => { acc[table] = (acc[table] || 0) + 1; });
    return acc;
  }, {});
  const overlappingTables = Object.entries(tableUsage).filter(([, count]) => count > 1).map(([table]) => table);

  const environmentOptions = ['Dev', 'UAT', 'Production', 'Sandbox'];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workspace"
        description="One business container for domains, source assets, sandbox schemas, masked outputs, metadata versions, and pipelines."
        icon={Briefcase}
      />

      <div className="grid gap-3 md:grid-cols-4">
        <MetricCard icon={Briefcase} label="Workspaces" value={workspaces.length} helper={`${totalDomains} business domains`} />
        <MetricCard icon={Database} label="Source Assets" value={sourceAssets} helper="Tables across domains" />
        <MetricCard icon={Layers} label="Sandbox Schemas" value={sandboxes.length} helper={`${totalSandboxTables} registered tables`} />
        <MetricCard icon={Shield} label="Masked Assets" value={maskedAssets} helper="Sandbox-scoped outputs" />
      </div>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-4">
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Workspace Catalog</h2>
              <p className="text-xs text-slate-500">Create a new workspace or open an existing workspace to view domains and sandbox schemas.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => setShowExistingWorkspaceDetails((current) => !current)} className="rounded-xl px-3 py-2 text-xs">
                {showExistingWorkspaceDetails ? 'Hide Existing Workspace' : 'Existing Workspace'}
              </Button>
              <Button onClick={() => setIsCreateOpen(true)} className="rounded-xl px-3 py-2 text-xs">
                + Create Workspace
              </Button>
            </div>
          </div>

          {workspaceMessage && (
            <div className="mb-3 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{workspaceMessage}</div>
          )}
          {workspaceError && (
            <div className="mb-3 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">{workspaceError}</div>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Workspace Name</th>
                  <th className="px-3 py-2.5">Created By</th>
                  <th className="px-3 py-2.5">Environment</th>
                  <th className="px-3 py-2.5">Description</th>
                  <th className="px-3 py-2.5">Domains</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workspaces.map((workspace) => (
                  <tr
                    key={workspace.name}
                    onClick={() => { setSelectedWorkspaceName(workspace.name); setShowExistingWorkspaceDetails(true); }}
                    className={`cursor-pointer ${selectedWorkspace?.name === workspace.name ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                  >
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{workspace.name}</td>
                    <td className="px-3 py-2.5 text-slate-600">{workspace.createdBy || workspace.owner}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-700">{workspace.environment}</span>
                    </td>
                    <td className="max-w-[360px] px-3 py-2.5 text-slate-600">
                      <span className="line-clamp-2">{workspace.description}</span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{workspace.domains.length}</td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${workspace.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {workspace.status || 'Active'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {!showExistingWorkspaceDetails && (
        <Card className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Existing workspace details are collapsed</h3>
                <p className="text-xs text-slate-500">Select a workspace row or click Existing Workspace to view domains, source tables, sandbox schemas, overlaps, and linked pipelines.</p>
              </div>
              <Button variant="outline" onClick={() => setShowExistingWorkspaceDetails(true)} className="w-fit rounded-xl px-3 py-2 text-xs">
                Open Existing Workspace
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {selectedWorkspace && showExistingWorkspaceDetails && (
        <div className="grid min-w-0 gap-4 2xl:grid-cols-[0.95fr_1.05fr]">
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{selectedWorkspace.name}</h2>
                  <p className="text-xs text-slate-500">Domains, source tables, masked assets, and linked pipelines.</p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700">{selectedWorkspace.status || 'Active'}</span>
              </div>

              {selectedWorkspace.domains.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">No domains imported yet. Use Source Connections and Data Assets to onboard metadata into this workspace.</div>
              ) : (
                <div className="space-y-2.5">
                  {selectedWorkspace.domains.map((domain) => {
                    const open = isDomainOpen(domain.name);
                    return (
                      <div key={domain.name} className="rounded-xl border border-slate-200 bg-white">
                        <button type="button" onClick={() => toggleDomain(domain.name)} className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-slate-50">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-slate-900">{domain.name}</p>
                              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-medium text-blue-700">{domain.tables.length} tables</span>
                            </div>
                            <p className="mt-1 truncate text-xs text-slate-500">Masked asset: {domain.asset}</p>
                          </div>
                          <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
                        </button>
                        {open && (
                          <div className="border-t border-slate-100 px-3.5 py-3">
                            <div>
                              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Source Tables</p>
                              <div className="flex flex-wrap gap-2">
                                {domain.tables.map((table) => (
                                  <span key={table} className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-700">{table}</span>
                                ))}
                              </div>
                            </div>
                            <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                              <span className="font-medium text-slate-800">Pipelines:</span> {domain.pipelines.join(', ')}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4">
              <div className="mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Sandbox Schemas</h2>
                  <p className="max-w-xl text-xs leading-5 text-slate-500">Isolated user/project schemas. Expand only when table details are needed.</p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button variant="outline" onClick={fetchSandboxes} className="rounded-xl px-3 py-1.5 text-xs">Refresh</Button>
                  {sandboxes.length > 0 && (
                    <>
                      <Button variant="outline" onClick={expandAllSandboxes} className="rounded-xl px-3 py-1.5 text-xs">Expand All</Button>
                      <Button variant="outline" onClick={collapseAllSandboxes} className="rounded-xl px-3 py-1.5 text-xs">Collapse All</Button>
                    </>
                  )}
                </div>
              </div>

              {loadingSandboxes && <p className="text-xs text-slate-500">Loading sandbox schemas...</p>}

              {!loadingSandboxes && sandboxes.length === 0 && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">No sandbox schemas found. Create one from Pipeline Workspace → Sandbox & Source.</div>
              )}

              {!loadingSandboxes && sandboxes.length > 0 && (
                <div className="space-y-2.5">
                  {sandboxes.map((sandbox) => {
                    const open = Boolean(openSandboxIds[sandbox.sandbox_id]);
                    const selectedTables = sandbox.selected_tables || [];
                    const overlappingForSandbox = selectedTables.filter((table) => overlappingTables.includes(table));

                    return (
                      <div key={sandbox.sandbox_id} className="rounded-xl border border-slate-200 bg-white">
                        <button type="button" onClick={() => toggleSandbox(sandbox.sandbox_id)} className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-slate-50">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="max-w-full break-words text-xs font-semibold leading-snug text-slate-900">{sandbox.sandbox_schema}</p>
                              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700">{sandbox.isolation_status || 'ISOLATED'}</span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500">{sandbox.owner} · {sandbox.project_id} · {sandbox.target_environment}</p>
                          </div>
                          <div className="hidden shrink-0 items-center gap-2 md:flex">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">{selectedTables.length} tables</span>
                            {overlappingForSandbox.length > 0 && (
                              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-medium text-amber-700">{overlappingForSandbox.length} overlaps</span>
                            )}
                          </div>
                          <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
                        </button>
                        {open && (
                          <div className="border-t border-slate-100 px-3.5 py-3">
                            <div className="grid gap-3 text-xs md:grid-cols-3">
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Owner</p>
                                <p className="mt-1 font-medium text-slate-800">{sandbox.owner}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Project / Target</p>
                                <p className="mt-1 font-medium text-slate-800">{sandbox.project_id} · {sandbox.target_environment}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Source</p>
                                <p className="mt-1 font-medium text-slate-800">{sandbox.source_system} → {sandbox.source_database} → {sandbox.source_schema}</p>
                              </div>
                            </div>
                            <div className="mt-3">
                              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Registered Tables</p>
                              <div className="flex flex-wrap gap-2">
                                {selectedTables.length === 0 ? (
                                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">No tables registered</span>
                                ) : (
                                  selectedTables.map((table) => (
                                    <span key={table} className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${overlappingTables.includes(table) ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                                      {table}{overlappingTables.includes(table) ? ' · overlap' : ''}
                                    </span>
                                  ))
                                )}
                              </div>
                            </div>
                            {overlappingForSandbox.length > 0 && (
                              <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                                Overlap detected for {overlappingForSandbox.join(', ')}. This is allowed because changes are scoped to this sandbox schema.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/45 px-4 py-8 backdrop-blur-sm">
          <div className="w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="grid gap-5 px-6 py-6 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Workspace Name</label>
                <input value={newWorkspaceName} onChange={(e) => setNewWorkspaceName(e.target.value)} placeholder="e.g., Finance QA Workspace" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-50" />
              </div>
              <div>
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Created By</label>
                <input value={newWorkspaceCreatedBy} onChange={(e) => setNewWorkspaceCreatedBy(e.target.value)} placeholder="Admin User" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-50" />
              </div>
              <div className="md:col-span-2">
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Description</label>
                <textarea value={newWorkspaceDescription} onChange={(e) => setNewWorkspaceDescription(e.target.value)} placeholder="Purpose, environment, business domain and data scope" className="min-h-[120px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-50" />
              </div>
              <div>
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Business Owner</label>
                <input value={newWorkspaceOwner} onChange={(e) => setNewWorkspaceOwner(e.target.value)} placeholder="Owner name" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-50" />
              </div>
              <div>
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Environment</label>
                <select value={newWorkspaceEnvironment} onChange={(e) => setNewWorkspaceEnvironment(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-50">
                  {environmentOptions.map((env) => <option key={env} value={env}>{env}</option>)}
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-5">
              <Button variant="outline" onClick={() => setIsCreateOpen(false)} className="rounded-xl">Cancel</Button>
              <Button onClick={createWorkspace} className="rounded-xl">Create</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
