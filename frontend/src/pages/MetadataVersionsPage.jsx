import { useEffect, useState } from 'react';
import axios from 'axios';
import { History, Briefcase, Database, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { API_BASE_URL } from '../lib/constants';

const SCHEMA_DRIFT_RULES = ['No Masking', 'Hash', 'Fake Value', 'Partial Masking', 'Date Shift'];

const driftBadgeClass = (drift) => {
  if (drift === 'BREAKING_DRIFT') return 'bg-rose-50 text-rose-700';
  if (drift === 'ADDITIVE_DRIFT') return 'bg-amber-50 text-amber-700';
  if (drift === 'NO_DRIFT') return 'bg-emerald-50 text-emerald-700';
  return 'bg-slate-100 text-slate-600';
};

const driftLabel = (drift) => {
  if (drift === 'BREAKING_DRIFT') return 'Breaking Drift';
  if (drift === 'ADDITIVE_DRIFT') return 'Additive Drift';
  if (drift === 'NO_DRIFT') return 'No Drift';
  return drift || 'Unknown';
};

export default function MetadataVersionsPage() {
  const [sandboxes, setSandboxes] = useState([]);
  const [versions, setVersions] = useState([]);
  const [sourceDatabases, setSourceDatabases] = useState([]);
  const [selectedSandboxId, setSelectedSandboxId] = useState('');
  const [sourceMetadataDatabase, setSourceMetadataDatabase] = useState('healthcare_catalog.patient_schema');
  const [selectedTablesText, setSelectedTablesText] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [validationVersionId, setValidationVersionId] = useState('');
  const [driftMode, setDriftMode] = useState('additive');
  const [validationResult, setValidationResult] = useState(null);
  const [validating, setValidating] = useState(false);
  const [successorCreating, setSuccessorCreating] = useState(false);

  // --- Live (introspection-based) schema drift -----------------------------
  const [driftDatasets, setDriftDatasets] = useState([]);
  const [driftSelectedId, setDriftSelectedId] = useState('');
  const [liveDrift, setLiveDrift] = useState(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveMessage, setLiveMessage] = useState(null);
  const [newColumnRules, setNewColumnRules] = useState({});
  const [acceptRemoved, setAcceptRemoved] = useState(false);
  const [acceptTypeChanges, setAcceptTypeChanges] = useState(false);

  const selectedSandbox = sandboxes.find((sandbox) => sandbox.sandbox_id === selectedSandboxId);

  const fetchMetadataWorkspace = async () => {
    try {
      const [sandboxResponse, versionResponse, databaseResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/sandboxes`),
        axios.get(`${API_BASE_URL}/metadata/versions`),
        axios.get(`${API_BASE_URL}/source-metadata/databricks/databases`),
      ]);

      if (sandboxResponse.data.status === 'SUCCESS') {
        setSandboxes(sandboxResponse.data.sandboxes || []);
      }
      if (versionResponse.data.status === 'SUCCESS') {
        setVersions(versionResponse.data.versions || []);
      }
      if (databaseResponse.data.status === 'SUCCESS') {
        const databases = databaseResponse.data.databases || [];
        setSourceDatabases(databases);
        if (databases.length > 0 && !databases.includes(sourceMetadataDatabase)) {
          setSourceMetadataDatabase(databases[0]);
        }
      }
    } catch (err) {
      console.error(err);
      setError('Unable to load metadata version workspace.');
    }
  };

  useEffect(() => {
    fetchMetadataWorkspace();
  }, []);

  useEffect(() => {
    const sandbox = sandboxes.find((item) => item.sandbox_id === selectedSandboxId);
    if (sandbox) {
      setSelectedTablesText((sandbox.selected_tables || []).join(', '));
    }
  }, [selectedSandboxId, sandboxes]);

  const createMetadataVersion = async () => {
    setMessage('');
    setError('');
    setValidationResult(null);

    if (!selectedSandboxId) {
      setError('Please select a sandbox/project first.');
      return;
    }

    const selectedTables = selectedTablesText
      .split(',')
      .map((table) => table.trim())
      .filter(Boolean);

    if (selectedTables.length === 0) {
      setError('Please enter at least one table for the metadata version.');
      return;
    }

    try {
      setCreating(true);
      const response = await axios.post(`${API_BASE_URL}/metadata/versions/from-sandbox`, {
        sandbox_id: selectedSandboxId,
        source_metadata_database: sourceMetadataDatabase,
        selected_tables: selectedTables,
        change_summary: 'Project-specific source metadata snapshot created from sandbox.',
      });

      if (response.data.status === 'SUCCESS') {
        setMessage(
          `Created metadata ${response.data.version.version_label} for ${response.data.version.project_id} and linked it to ${response.data.version.sandbox_schema}.`
        );
        setValidationVersionId(response.data.version.metadata_version_id);
        await fetchMetadataWorkspace();
      } else {
        setError(response.data.message || 'Failed to create metadata version.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message || 'Failed to create metadata version.');
    } finally {
      setCreating(false);
    }
  };

  const validateDrift = async () => {
    setMessage('');
    setError('');

    if (!validationVersionId) {
      setError('Please select a metadata version to validate.');
      return;
    }

    try {
      setValidating(true);
      const response = await axios.post(
        `${API_BASE_URL}/metadata/versions/${validationVersionId}/validate-drift`,
        { drift_mode: driftMode }
      );

      if (response.data.status === 'SUCCESS') {
        setValidationResult(response.data);
      } else {
        setError(response.data.message || 'Failed to validate schema drift.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message || 'Failed to validate schema drift.');
    } finally {
      setValidating(false);
    }
  };

  const createSuccessorVersion = async () => {
    if (!validationVersionId) return;

    try {
      setSuccessorCreating(true);
      const response = await axios.post(
        `${API_BASE_URL}/metadata/versions/${validationVersionId}/create-successor`,
        {
          drift_mode: driftMode,
          change_summary: 'Successor metadata version created after schema drift mitigation.',
        }
      );

      if (response.data.status === 'SUCCESS') {
        setMessage(
          `Created successor metadata ${response.data.new_version.version_label}. Previous version is preserved.`
        );
        setValidationVersionId(response.data.new_version.metadata_version_id);
        setValidationResult(null);
        await fetchMetadataWorkspace();
      } else {
        setError(response.data.message || 'Failed to create successor version.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message || 'Failed to create successor version.');
    } finally {
      setSuccessorCreating(false);
    }
  };

  const fetchDriftDatasets = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/datasets`);
      const list = response.data.datasets || [];
      setDriftDatasets(list);
      if (!driftSelectedId && list.length) setDriftSelectedId(list[0].dataset_id);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDriftDatasets();
  }, []);

  const initResolution = (result) => {
    const added = result?.diff?.added || [];
    const suggested = result?.suggested_rules || {};
    const rules = {};
    added.forEach((col) => {
      rules[col] = suggested[col] || 'No Masking';
    });
    setNewColumnRules(rules);
    setAcceptRemoved(false);
    setAcceptTypeChanges(false);
  };

  const scanDrift = async (id) => {
    const datasetId = id || driftSelectedId;
    if (!datasetId) return;
    setLiveLoading(true);
    setLiveMessage(null);
    try {
      const response = await axios.get(`${API_BASE_URL}/datasets/${datasetId}/schema-drift`);
      setLiveDrift(response.data);
      initResolution(response.data);
    } catch (err) {
      console.error(err);
      setLiveMessage({ type: 'error', text: 'Scan failed.' });
    } finally {
      setLiveLoading(false);
    }
  };

  const simulateDrift = async () => {
    if (!driftSelectedId) return;
    setLiveLoading(true);
    setLiveMessage(null);
    try {
      const response = await axios.post(`${API_BASE_URL}/datasets/${driftSelectedId}/schema-drift/simulate-change`);
      setLiveDrift(response.data);
      initResolution(response.data);
      setLiveMessage({ type: 'info', text: response.data.message });
    } catch (err) {
      console.error(err);
      setLiveMessage({ type: 'error', text: 'Simulate failed.' });
    } finally {
      setLiveLoading(false);
    }
  };

  const resolveDrift = async () => {
    if (!driftSelectedId) return;
    setLiveLoading(true);
    setLiveMessage(null);
    try {
      const response = await axios.post(`${API_BASE_URL}/datasets/${driftSelectedId}/schema-drift/resolve`, {
        new_column_rules: newColumnRules,
        accept_removed: acceptRemoved,
        accept_type_changes: acceptTypeChanges,
      });
      if (response.data.status === 'SUCCESS') {
        setLiveMessage({ type: 'success', text: response.data.message });
        await scanDrift(driftSelectedId);
        await fetchMetadataWorkspace();
      } else if (response.data.status === 'REQUIRES_INPUT') {
        setLiveMessage({ type: 'warn', text: response.data.message });
        setLiveDrift((prev) => ({ ...(prev || {}), ...response.data }));
        initResolution(response.data);
      } else {
        setLiveMessage({ type: 'error', text: response.data.message || 'Resolve failed.' });
      }
    } catch (err) {
      console.error(err);
      setLiveMessage({ type: 'error', text: 'Resolve failed.' });
    } finally {
      setLiveLoading(false);
    }
  };

  const liveDiff = liveDrift?.diff || { added: [], removed: [], type_changed: [] };
  const hasLiveDrift = Boolean(liveDrift && liveDrift.drift_type && liveDrift.drift_type !== 'NO_DRIFT');
  const liveBaselineSchema = liveDrift?.registered_schema || liveDrift?.baseline_schema || {};
  const liveActiveVersion = liveDrift?.active_metadata_version_label;

  const liveMessageStyles = {
    success: 'border-emerald-100 bg-emerald-50 text-emerald-700',
    warn: 'border-amber-100 bg-amber-50 text-amber-700',
    error: 'border-rose-100 bg-rose-50 text-rose-700',
    info: 'border-slate-200 bg-slate-50 text-slate-700',
  };

  // Preview of the next system-assigned label. Labels are globally sequential
  // (V1, V2, V3 …) and the backend is authoritative; this mirrors that logic so
  // the user sees the next number that will be assigned on create.
  const nextVersionLabel = `V${
    versions.reduce((max, version) => {
      const num = parseInt(String(version.version_label || '').replace(/[^0-9]/g, ''), 10);
      return Number.isNaN(num) ? max : Math.max(max, num);
    }, 0) + 1
  }`;

  const activeVersions = versions.filter((version) => version.status === 'ACTIVE').length;
  const totalProjects = new Set(versions.map((version) => version.project_id).filter(Boolean)).size;
  const totalColumns = versions.reduce((sum, version) => sum + (version.column_count || 0), 0);

  const statusBadgeClass = (status) => {
    if (status === 'BLOCKED') return 'bg-rose-50 text-rose-700';
    if (status === 'WARNING') return 'bg-amber-50 text-amber-700';
    if (status === 'PASSED' || status === 'READY') return 'bg-emerald-50 text-emerald-700';
    return 'bg-slate-100 text-slate-600';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Metadata Versions"
        description="Show how different projects work on different versions of the same source metadata while preserving sandbox isolation and schema drift controls."
        icon={History}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard icon={History} label="Metadata Versions" value={versions.length} helper="All saved source metadata snapshots" />
        <MetricCard icon={Briefcase} label="Projects Covered" value={totalProjects} helper="Independent project-level versions" />
        <MetricCard icon={Database} label="Columns Versioned" value={totalColumns} helper="Columns captured across versions" />
      </div>

      <Card className="rounded-3xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Project-Based Source Metadata Versioning</h2>
              <p className="mt-1 max-w-4xl text-[13px] text-slate-500">
                Each project/sandbox can hold its own source metadata version. Project #1 can run V1, Project #2 can run V2, and Project #3 can run V3, even when the selected tables overlap. Changes are scoped to the sandbox and version, not the shared source table.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-medium text-indigo-700">
              Versioned Metadata Repository
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Project Sandbox</label>
              <select
                value={selectedSandboxId}
                onChange={(event) => setSelectedSandboxId(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                <option value="">Select sandbox</option>
                {sandboxes.map((sandbox) => (
                  <option key={sandbox.sandbox_id} value={sandbox.sandbox_id}>
                    {sandbox.project_id} — {sandbox.sandbox_schema}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Source Metadata</label>
              <select
                value={sourceMetadataDatabase}
                onChange={(event) => setSourceMetadataDatabase(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                {sourceDatabases.map((database) => (
                  <option key={database} value={database}>{database}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Version Label</label>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="text-[13px] font-semibold text-slate-900">{nextVersionLabel}</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                  Auto
                </span>
              </div>
              <p className="mt-1 text-[10px] text-slate-400">Assigned automatically, in sequence across all projects.</p>
            </div>

            <div className="flex items-end">
              <Button
                onClick={createMetadataVersion}
                disabled={creating}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700"
              >
                {creating ? 'Creating...' : 'Create Metadata Version'}
              </Button>
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Tables in this metadata version</label>
            <textarea
              value={selectedTablesText}
              onChange={(event) => setSelectedTablesText(event.target.value)}
              rows={2}
              placeholder="patient_records, appointments, insurance_claims"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
            />
            {selectedSandbox && (
              <p className="mt-2 text-[11px] text-slate-500">
                Active sandbox: <span className="font-semibold text-slate-700">{selectedSandbox.sandbox_schema}</span> · Owner: {selectedSandbox.owner} · Target: {selectedSandbox.target_environment}
              </p>
            )}
          </div>

          {message && (
            <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-700">
              {message}
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-3xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Schema Drift Validation & Mitigation</h2>
              <p className="mt-1 text-[13px] text-slate-500">
                New columns are treated as non-blocking additive drift. Missing, deleted, renamed, or structurally changed existing columns require intervention.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700">
              Additive = Allow · Breaking = Block
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Metadata Version</label>
              <select
                value={validationVersionId}
                onChange={(event) => {
                  setValidationVersionId(event.target.value);
                  setValidationResult(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                <option value="">Select version</option>
                {versions.map((version) => (
                  <option key={version.metadata_version_id} value={version.metadata_version_id}>
                    {version.version_label} — {version.project_id} — {version.sandbox_schema}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Drift Simulation</label>
              <select
                value={driftMode}
                onChange={(event) => setDriftMode(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                <option value="no_drift">No Drift</option>
                <option value="additive">Additive Drift — New columns added</option>
                <option value="breaking">Breaking Drift — Missing/Renamed column</option>
              </select>
            </div>

            <div className="flex items-end gap-3">
              <Button onClick={validateDrift} disabled={validating} className="flex-1 rounded-xl">
                {validating ? 'Validating...' : 'Validate Drift'}
              </Button>
              <Button variant="outline" onClick={fetchMetadataWorkspace} className="rounded-xl">
                Refresh
              </Button>
            </div>
          </div>

          {validationResult && (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-[13px] font-semibold text-slate-900">
                      {validationResult.version_label} · {validationResult.project_id} · {validationResult.sandbox_schema}
                    </p>
                    <p className="mt-1 text-[13px] text-slate-600">{validationResult.validation.summary}</p>
                  </div>
                  <span className={`w-fit rounded-full px-3 py-1 text-[11px] font-medium ${statusBadgeClass(validationResult.validation.overall_status)}`}>
                    {validationResult.validation.overall_status}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Decision</p>
                    <p className="mt-1 text-[13px] font-semibold text-slate-900">
                      {validationResult.validation.can_run ? 'Pipeline can continue' : 'Pipeline requires intervention'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Drift Type</p>
                    <p className="mt-1 text-[13px] font-semibold text-slate-900">{validationResult.validation.drift_type}</p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Mitigation Process</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-slate-600">
                    {(validationResult.validation.mitigation || []).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                {!validationResult.validation.can_run && (
                  <div className="mt-4">
                    <Button
                      onClick={createSuccessorVersion}
                      disabled={successorCreating}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-700"
                    >
                      {successorCreating ? 'Creating Successor...' : 'Create Successor Metadata Version'}
                    </Button>
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Table</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">New Columns</th>
                      <th className="px-4 py-3">Missing/Renamed</th>
                      <th className="px-4 py-3">Type Changes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(validationResult.validation.tables || []).map((table) => (
                      <tr key={table.table_name}>
                        <td className="px-4 py-3 font-medium text-slate-900">{table.table_name}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${statusBadgeClass(table.status)}`}>
                            {table.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{table.new_columns?.join(', ') || '—'}</td>
                        <td className="px-4 py-3 text-slate-600">{table.missing_columns?.join(', ') || '—'}</td>
                        <td className="px-4 py-3 text-slate-600">{table.type_changes?.length || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-3xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-slate-700" />
                <h2 className="text-base font-semibold text-slate-900">Live Schema Drift</h2>
              </div>
              <p className="mt-1 max-w-4xl text-[13px] text-slate-500">
                Introspect a dataset&apos;s live source file and compare it against its registered schema (the sandbox&apos;s active metadata version). Resolving drift creates a successor metadata version and sets it active. Breaking drift blocks job execution until resolved.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-medium text-indigo-700">
              Value-Based Introspection
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Dataset</label>
              <select
                value={driftSelectedId}
                onChange={(event) => {
                  setDriftSelectedId(event.target.value);
                  setLiveDrift(null);
                  setLiveMessage(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                <option value="">Select a dataset…</option>
                {driftDatasets.map((dataset) => (
                  <option key={dataset.dataset_id} value={dataset.dataset_id}>
                    {dataset.filename}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-end gap-2 lg:col-span-2">
              <Button onClick={() => scanDrift()} disabled={!driftSelectedId || liveLoading} className="rounded-xl">
                {liveLoading ? 'Working…' : 'Scan for drift'}
              </Button>
              <Button variant="outline" onClick={simulateDrift} disabled={!driftSelectedId || liveLoading} className="rounded-xl">
                Simulate source change (demo)
              </Button>
              <Button variant="outline" onClick={fetchDriftDatasets} disabled={liveLoading} className="rounded-xl">
                Refresh
              </Button>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-400">
            “Simulate source change” really edits this dataset&apos;s source file (adds and drops a column) so the detector has drift to find — for demoing the loop. Resolve it below, or regenerate the dataset.
          </p>

          {liveMessage && (
            <div className={`mt-4 rounded-xl border px-4 py-3 text-[13px] ${liveMessageStyles[liveMessage.type] || liveMessageStyles.info}`}>
              {liveMessage.text}
            </div>
          )}

          {liveDrift && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-slate-900">Drift Status</p>
                  <p className="mt-1 text-[13px] text-slate-600">{liveDrift.summary}</p>
                </div>
                <span className={`w-fit rounded-full px-3 py-1 text-[11px] font-medium ${driftBadgeClass(liveDrift.drift_type)}`}>
                  {driftLabel(liveDrift.drift_type)}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {liveActiveVersion && (
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-medium text-indigo-700">
                    Registered schema: {liveActiveVersion}
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">
                  Baseline columns: {Object.keys(liveBaselineSchema).length}
                </span>
                <span className={`rounded-full px-3 py-1 text-[11px] font-medium ${liveDrift.can_run ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {liveDrift.can_run ? 'Run allowed' : 'Run blocked'}
                </span>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div className="rounded-xl bg-white p-4">
                  <p className="text-[12px] font-semibold text-emerald-700">Added ({liveDiff.added.length})</p>
                  <div className="mt-2 flex flex-col gap-1">
                    {liveDiff.added.length === 0 && <span className="text-[12px] text-slate-400">None</span>}
                    {(liveDiff.added_detail || liveDiff.added.map((c) => ({ column: c, type: '' }))).map((c) => (
                      <span key={c.column} className="text-[12px] text-slate-700">
                        {c.column} {c.type ? `(${c.type})` : ''}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <p className="text-[12px] font-semibold text-rose-700">Removed ({liveDiff.removed.length})</p>
                  <div className="mt-2 flex flex-col gap-1">
                    {liveDiff.removed.length === 0 && <span className="text-[12px] text-slate-400">None</span>}
                    {liveDiff.removed.map((c) => (
                      <span key={c} className="text-[12px] text-slate-700">{c}</span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <p className="text-[12px] font-semibold text-amber-700">Type changed ({liveDiff.type_changed.length})</p>
                  <div className="mt-2 flex flex-col gap-1">
                    {liveDiff.type_changed.length === 0 && <span className="text-[12px] text-slate-400">None</span>}
                    {liveDiff.type_changed.map((c) => (
                      <span key={c.column} className="text-[12px] text-slate-700">
                        {c.column}: {c.from} → {c.to}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {(liveDrift.blockers || []).length > 0 && (
                <div className="mt-4 rounded-xl bg-rose-50 p-3">
                  {liveDrift.blockers.map((blocker, index) => (
                    <p key={index} className="text-[12px] text-rose-700">• {blocker}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {hasLiveDrift && (
            <div className="mt-4 rounded-2xl border border-slate-200 p-4">
              <p className="text-[13px] font-semibold text-slate-900">Resolve Drift</p>
              <p className="mt-1 text-[13px] text-slate-500">
                Assign a masking rule to each new column and accept any breaking changes, then re-baseline.
              </p>

              {liveDiff.added.length > 0 && (
                <div className="mt-4">
                  <p className="text-[12px] font-medium text-slate-600">New columns — assign a rule</p>
                  <div className="mt-2 grid gap-2">
                    {liveDiff.added.map((col) => (
                      <div key={col} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                        <span className="text-[13px] text-slate-800">{col}</span>
                        <select
                          value={newColumnRules[col] || 'No Masking'}
                          onChange={(event) => setNewColumnRules((prev) => ({ ...prev, [col]: event.target.value }))}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[13px] text-slate-900 outline-none"
                        >
                          {SCHEMA_DRIFT_RULES.map((rule) => (
                            <option key={rule} value={rule}>{rule}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {liveDiff.removed.length > 0 && (
                <label className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 p-3">
                  <input
                    type="checkbox"
                    checked={acceptRemoved}
                    onChange={(event) => setAcceptRemoved(event.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[13px] text-slate-700">
                    Accept removal of: <strong>{liveDiff.removed.join(', ')}</strong>
                  </span>
                </label>
              )}

              {liveDiff.type_changed.length > 0 && (
                <label className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 p-3">
                  <input
                    type="checkbox"
                    checked={acceptTypeChanges}
                    onChange={(event) => setAcceptTypeChanges(event.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[13px] text-slate-700">
                    Accept type changes:{' '}
                    <strong>{liveDiff.type_changed.map((c) => `${c.column} (${c.from}→${c.to})`).join(', ')}</strong>
                  </span>
                </label>
              )}

              <div className="mt-5">
                <Button onClick={resolveDrift} disabled={liveLoading} className="rounded-xl bg-indigo-600 hover:bg-indigo-700">
                  {liveLoading ? 'Working…' : 'Resolve & create successor version'}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-3xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Saved Metadata Versions</h2>
              <p className="text-[13px] text-slate-500">
                Each row represents a project-specific metadata snapshot. New versions never overwrite previous versions.
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
              {activeVersions} Active
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Sandbox Schema</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Tables</th>
                  <th className="px-4 py-3">Columns</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {versions.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-6 text-center text-slate-500">
                      No metadata versions created yet.
                    </td>
                  </tr>
                ) : (
                  versions.map((version) => (
                    <tr key={version.metadata_version_id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{version.version_label}</td>
                      <td className="px-4 py-3 text-slate-700">{version.project_id}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="block max-w-[260px] break-words font-medium">{version.sandbox_schema}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{version.target_environment}</td>
                      <td className="px-4 py-3 text-slate-700">{version.table_count}</td>
                      <td className="px-4 py-3 text-slate-700">{version.column_count}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${version.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {version.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
